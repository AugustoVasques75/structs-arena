import Balloc from "balloc";
import { decode, encode } from 'cbor-x';

const UNKNOWN = 0xFFFFFFFF >>> 0;
const DISABLED = 0xFFFFFFFE >>> 0;

export class DoubledLinkedList {
    #cyclic = false;
    #head = UNKNOWN;
    #tail = UNKNOWN;
    #cursor = UNKNOWN;
    #cursorIdx = 0;
    static #token = Symbol("DoubledLinkedList");

    /**
     * Cria uma lista duplamente encadeada  armazenada em blocos de memória Balloc.
     * 
     * @overload
     * Cria os blocos necessários para armazenar os valores dos nós, 
     * os índices dos sucessores e as pilhas auxiliares.
     * Quando uma instância de Balloc é fornecida, ela é utilizada como memória
     * compartilhada para os valores dos nós, enquanto os índices são mantidos
     * em uma instância independente de Balloc.
     * 
     * @param {boolean} [cyclic=false] Define se a navegação por `next()` e `previous()` é cíclica.
     * @param {number} [memSize=128] Tamanho inicial da memória do Balloc
     *                               utilizado para armazenar os valores.
     * @param {string} [bucketSize="32u"] Configuração dos buckets do Balloc
     *                                    utilizado para armazenar os valores.
     * @param {number} [metadataSize=64] Tamanho dos metadados do Balloc
     *                                   utilizado para armazenar os valores.
     * @param {Balloc} [memory] Instância de Balloc compartilhada para armazenar
     *                          os valores. Quando omitida, uma nova instância
     *                          é criada com os parâmetros de memória.
     *
     * @overload
     * 
     * Também permite restaurar uma lista a partir de um pacote serializado
     * produzido por `dump()`. Essa forma de construção é destinada ao uso 
     * interno por `DoubledLinkedList.load()`.
     * 
     * @param {symbol} token Token privado da classe que autoriza a restauração.
     * @param {Buffer | Uint8Array} datapack Pacote serializado por `dump()`.
     * @param {{cursors?: boolean}} [options={cursors:false}] Define se os dados
     *        dos cursores presentes no pacote devem ser restaurados.
     * @param {Balloc} [memory] Instância de Balloc utilizada para armazenar os
     *                          valores restaurados. Quando omitida, uma nova
     *                          instância é criada com os parâmetros de memória
     *                          padrão.
     *
     * @throws {TypeError} Quando o pacote serializado não possui o formato
     *                     ou a versão esperados.
     */
    constructor(arg1, arg2, arg3, arg4, arg5) {
        if (arg1 === DoubledLinkedList.#token) {
            const pack = decode(arg2);
            if (pack.format !== "DoubleLinkedList" || pack.version !== 1) throw new TypeError("Formato de dump inválido.");

            this.#cyclic = pack.cyclic;
            this.#head = pack.head;
            this.#tail = pack.tail;

            const cursors = !pack.cursors ? false : arg3?.cursors ?? false;

            this.#cursor = cursors ? pack.cursor : UNKNOWN;
            this.#cursorIdx = cursors ? pack.cursorIdx : 0;

            this.dataBus = arg4 ?? new Balloc(128, pack.type, 64);
            this.values = this.dataBus.load(pack.data.values);

            this.idxBus = new Balloc(128, "32u", 64);
            this.idxNext = this.idxBus.load(pack.indexes.idxNext);
            this.idxPrevious = this.idxBus.load(pack.indexes.idxPrevious);
            this.freeStack = this.idxBus.load(pack.indexes.freeStack);
            this.cursorStack = cursors ? this.idxBus.load(pack.indexes.cursorStack) : this.idxBus.alloc();
            this.cursorFreeStack = cursors ? this.idxBus.load(pack.indexes.cursorFreeStack) : this.idxBus.alloc();
            if (!cursors) this.idxBus.push(this.cursorStack, UNKNOWN);
            return;
        } else {
            this.dataBus = arg5 ?? new Balloc(arg2 ?? 128, arg3 ?? "32u", arg4 ?? 64);;
            this.idxBus = new Balloc(this.dataBus.size, "32u", this.dataBus.headerSize);
            this.#cyclic = arg1 ?? false;
            this.values = this.dataBus.alloc();
            this.idxPrevious = this.idxBus.alloc();
            this.idxNext = this.idxBus.alloc();
            this.freeStack = this.idxBus.alloc();
            this.cursorStack = this.idxBus.alloc();
            this.cursorFreeStack = this.idxBus.alloc();
            this.idxBus.push(this.cursorStack, UNKNOWN);
        }
    }

    #recycleNode() {
        return this.idxBus.occupied(this.freeStack) > 0 ? this.idxBus.pop(this.freeStack) : UNKNOWN;
    }


    #allocateNode(value) {
        let idx = this.#recycleNode();
        if (idx === UNKNOWN) {
            if (this.dataBus.occupied(this.values) === this.dataBus.length(this.values)) {
                this.dataBus.realloc(this.values);
                this.idxBus.realloc(this.idxPrevious);
                this.idxBus.realloc(this.idxNext);
            }
            idx = this.idxBus.occupied(this.idxNext);
            this.dataBus.push(this.values, value);
            this.idxBus.push(this.idxPrevious, UNKNOWN);
            this.idxBus.push(this.idxNext, UNKNOWN);
        } else {
            this.dataBus.set(this.values, idx, value);
            this.idxBus.set(this.idxPrevious, idx, UNKNOWN);
            this.idxBus.set(this.idxNext, idx, UNKNOWN);
        }
        return idx;
    }


    #updateCursors(idx, newIdx) {
        const length = this.idxBus.occupied(this.cursorStack);
        for (let i = 0; i < length; i++) {
            const cursor = this.idxBus.get(this.cursorStack, i);
            if (cursor === DISABLED) continue;
            if (cursor === idx) this.idxBus.set(this.cursorStack, i, newIdx);
        }
    }


    insertAfter(value) {
        if (this.#cursor === UNKNOWN) return undefined;

        const newNode = this.#allocateNode(value);

        if (this.#head === UNKNOWN) {
            this.#head = this.#tail = newNode;
        } else {
            const nextNode = this.idxBus.get(this.idxNext, this.#cursor);
            this.idxBus.set(this.idxNext, this.#cursor, newNode);
            this.idxBus.set(this.idxPrevious, newNode, this.#cursor);

            if (this.#cursor === this.#tail) {
                this.#tail = newNode;
            } else {
                this.idxBus.set(this.idxNext, newNode, nextNode);
                this.idxBus.set(this.idxPrevious, nextNode, newNode);
            }
        }
        return value;
    }


    insertBefore(value) {
        if (this.#cursor === UNKNOWN) return undefined;

        const newNode = this.#allocateNode(value);

        if (this.#head === UNKNOWN) {
            this.#head = this.#tail = newNode;
        } else {
            const previousNode = this.idxBus.get(this.idxPrevious, this.#cursor);
            this.idxBus.set(this.idxPrevious, this.#cursor, newNode);
            this.idxBus.set(this.idxNext, newNode, this.#cursor);
            if (this.#cursor === this.#head) {
                this.#head = newNode;
            } else {
                this.idxBus.set(this.idxPrevious, newNode, previousNode);
                this.idxBus.set(this.idxNext, previousNode, newNode);
            }
        }
        return value;
    }


    insertHead(value) {
        const newNode = this.#allocateNode(value);
        if (this.#head === UNKNOWN) {
            this.#head = this.#tail = newNode;
        } else {
            this.idxBus.set(this.idxPrevious, this.#head, newNode);
            this.idxBus.set(this.idxNext, newNode, this.#head);
            this.#head = newNode;
        }
        return value;
    }


    insertTail(value) {
        const newNode = this.#allocateNode(value);
        if (this.#head === UNKNOWN) {
            this.#head = this.#tail = newNode;
        } else {
            this.idxBus.set(this.idxNext, this.#tail, newNode);
            this.idxBus.set(this.idxPrevious, newNode, this.#tail);
            this.#tail = newNode;
        }
        return value;
    }


    set(value) {
        if (this.#cursor === UNKNOWN) return false;

        this.dataBus.set(this.values, this.#cursor, value);

        return true;
    }


    delete(forward = true) {
        if (this.#cursor === UNKNOWN) return undefined;
        if (this.#cursor === this.#head) return this.deleteHead(forward);
        if (this.#cursor === this.#tail) return this.deleteTail(forward);

        const oldNode = this.#cursor;
        const nextNode = this.idxBus.get(this.idxNext, this.#cursor);
        const previousNode = this.idxBus.get(this.idxPrevious, this.#cursor);
        const value = this.dataBus.get(this.values, oldNode);

        this.idxBus.set(this.idxNext, previousNode, nextNode);
        this.idxBus.set(this.idxPrevious, nextNode, previousNode);

        if (forward) {
            this.#updateCursors(oldNode, nextNode);
            this.#cursor = nextNode;
        } else {
            this.#updateCursors(oldNode, previousNode);
            this.#cursor = previousNode;
        }

        if (oldNode === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
        } else {
            if (this.idxBus.occupied(this.freeStack) === this.idxBus.length(this.freeStack)) {
                this.idxBus.realloc(this.freeStack);
            }

            this.idxBus.push(this.freeStack, oldNode);
        }

        return value;
    }

    deleteBefore(forward = true) {
        if (this.#cursor === UNKNOWN) return undefined;

        const oldNode = this.idxBus.get(this.idxPrevious, this.#cursor);
        if (oldNode === this.#head) return this.deleteHead(forward);

        const nextNode = this.#cursor;
        const previousNode = this.idxBus.get(this.idxPrevious, oldNode);
        const value = this.dataBus.get(this.values, oldNode);

        this.idxBus.set(this.idxNext, previousNode, nextNode);
        this.idxBus.set(this.idxPrevious, nextNode, previousNode);

        if (oldNode == this.#cursor) this.#cursor = forward ? nextNode : previousNode;
        this.#updateCursors(oldNode, forward ? nextNode : previousNode);

        if (oldNode === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
        } else {
            if (this.idxBus.occupied(this.freeStack) === this.idxBus.length(this.freeStack)) {
                this.idxBus.realloc(this.freeStack);
            }

            this.idxBus.push(this.freeStack, oldNode);
        }

        return value;
    }

    deleteAfter(forward = true) {
        if (this.#cursor === UNKNOWN) return undefined;

        const oldNode = this.idxBus.get(this.idxNext, this.#cursor);
        if (oldNode === this.#tail) return this.deleteTail(forward);

        const nextNode = this.idxBus.get(this.idxNext, oldNode);
        const previousNode = this.#cursor;
        const value = this.dataBus.get(this.values, oldNode);

        this.idxBus.set(this.idxNext, previousNode, nextNode);
        this.idxBus.set(this.idxPrevious, nextNode, previousNode);

        if (oldNode == this.#cursor) this.#cursor = forward ? nextNode : previousNode
        this.#updateCursors(oldNode, forward ? nextNode : previousNode);

        if (oldNode === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
        } else {
            if (this.idxBus.occupied(this.freeStack) === this.idxBus.length(this.freeStack)) {
                this.idxBus.realloc(this.freeStack);
            }

            this.idxBus.push(this.freeStack, oldNode);
        }

        return value;

    }


    deleteHead(forward = true) {
        if (this.#head === UNKNOWN) {
            return undefined;
        }

        const oldNode = this.#head;
        const previousNode = UNKNOWN;
        const value = this.dataBus.get(this.values, oldNode);

        let nextNode;
        if (this.#head === this.#tail) {
            nextNode = UNKNOWN;
        } else {
            nextNode = this.idxBus.get(this.idxNext, oldNode);
            this.idxBus.set(this.idxPrevious, nextNode, previousNode);
        }

        this.#head = nextNode;
        if (this.#cursor === oldNode) this.#cursor = forward ? nextNode : previousNode;
        this.#updateCursors(oldNode, forward ? nextNode : previousNode);

        if (oldNode === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
        } else {
            if (this.idxBus.occupied(this.freeStack) === this.idxBus.length(this.freeStack)) {
                this.idxBus.realloc(this.freeStack);
            }

            this.idxBus.push(this.freeStack, oldNode);
        }

        return value;
    }


    deleteTail(forward = true) {
        if (this.#tail === UNKNOWN) {
            return undefined;
        }

        const oldNode = this.#tail;
        const nextNode = UNKNOWN;
        const value = this.dataBus.get(this.values, oldNode);

        let previousNode;
        if (this.#head === this.#tail) {
            previousNode = UNKNOWN;
        } else {
            previousNode = this.idxBus.get(this.idxPrevious, oldNode);
            this.idxBus.set(this.idxNext, previousNode, nextNode);
        }

        this.#tail = previousNode;
        if (this.#cursor === oldNode) this.#cursor = forward ? previousNode : nextNode;
        this.#updateCursors(oldNode, forward ? previousNode : nextNode);

        if (oldNode === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
        } else {
            if (this.idxBus.occupied(this.freeStack) === this.idxBus.length(this.freeStack)) {
                this.idxBus.realloc(this.freeStack);
            }

            this.idxBus.push(this.freeStack, oldNode);
        }

        return value;
    }

    next() {
        if (this.#tail === this.#head && this.#head == UNKNOWN) return false;

        if (this.#cursor === UNKNOWN) {
            this.#cursor = this.#head;
        } else {
            if (this.#cyclic) {
                if (this.#cursor === this.#tail) {
                    this.#cursor = this.#head;
                } else {
                    this.#cursor = this.idxBus.get(this.idxNext, this.#cursor);
                }
            } else {
                if (this.#cursor === this.#tail) {
                    return false;
                } else {
                    this.#cursor = this.idxBus.get(this.idxNext, this.#cursor);
                }
            }
        }

        return true;
    }

    previous() {
        if (this.#tail === this.#head && this.#head == UNKNOWN) return false;

        if (this.#cursor === UNKNOWN) {
            this.#cursor = this.#tail;
        } else {
            if (this.#cyclic) {
                if (this.#cursor === this.#head) {
                    this.#cursor = this.#tail;
                } else {
                    this.#cursor = this.idxBus.get(this.idxPrevious, this.#cursor);
                }
            } else {
                if (this.#cursor === this.#tail) {
                    return false;
                } else {
                    this.#cursor = this.idxBus.get(this.idxPrevious, this.#cursor);
                }
            }
        }

        return true;
    }


    peekAfter() {
        if (this.#head === UNKNOWN) return undefined;

        if (this.#cursor === UNKNOWN) {
            return this.dataBus.get(this.values, this.#head);
        }

        if (this.#cursor === this.#tail) {
            return this.#cyclic ? this.dataBus.get(this.values, this.#head) : undefined;
        }

        const idx = this.idxBus.get(this.idxNext, this.#cursor);
        return this.dataBus.get(this.values, idx);
    }

    peekBefore() {
        if (this.#tail === UNKNOWN) return undefined;

        if (this.#cursor === UNKNOWN) {
            return this.dataBus.get(this.values, this.#tail);
        }

        if (this.#cursor === this.#head) {
            return this.#cyclic ? this.dataBus.get(this.values, this.#tail) : undefined;
        }

        const idx = this.idxBus.get(this.idxPrevious, this.#cursor);
        return this.dataBus.get(this.values, idx);
    }

    reset() {
        this.#cursor = UNKNOWN;
    }


    clear(cyclic = this.#cyclic) {
        this.#cyclic = cyclic;
        this.#head = UNKNOWN;
        this.#tail = UNKNOWN;
        this.#cursor = UNKNOWN;
        this.#cursorIdx = 0;
        this.dataBus.free(this.values);
        this.idxBus.free(this.idxNext);
        this.idxBus.free(this.idxPrevious);
        this.idxBus.free(this.freeStack);
        this.idxBus.free(this.cursorStack);
        this.idxBus.free(this.cursorFreeStack);

        this.dataBus.gc();
        this.idxBus.gc();

        this.values = this.dataBus.alloc();
        this.idxNext = this.idxBus.alloc();
        this.idxPrevious = this.idxBus.alloc();
        this.freeStack = this.idxBus.alloc();
        this.cursorStack = this.idxBus.alloc();
        this.cursorFreeStack = this.idxBus.alloc();
        this.idxBus.push(this.cursorStack, UNKNOWN);
    }


    createCursor() {
        if (this.idxBus.occupied(this.cursorFreeStack) > 0) {
            const cursor = this.idxBus.pop(this.cursorFreeStack);
            this.idxBus.set(this.cursorStack, cursor, UNKNOWN);
            return cursor;
        }

        const cursor = this.idxBus.occupied(this.cursorStack);
        if (cursor === this.idxBus.length(this.cursorStack)) this.idxBus.realloc(this.cursorStack);
        this.idxBus.push(this.cursorStack, UNKNOWN);
        return cursor;
    }

    deleteCursor(cursor) {
        const length = this.idxBus.occupied(this.cursorStack);
        if (!Number.isInteger(cursor) || cursor <= 0 || cursor >= length) return false;
        if (this.idxBus.get(this.cursorStack, cursor) === DISABLED) return false;

        this.idxBus.set(this.cursorStack, cursor, DISABLED);

        if (this.#cursorIdx === cursor) {
            this.#cursorIdx = 0;
            this.#cursor = this.idxBus.get(this.cursorStack, 0);
        }

        if (cursor === length - 1) {
            this.idxBus.pop(this.cursorStack);
        } else {
            if (this.idxBus.occupied(this.cursorFreeStack) === this.idxBus.length(this.cursorFreeStack)) {
                this.idxBus.realloc(this.cursorFreeStack);
            }
            this.idxBus.push(this.cursorFreeStack, cursor);
        }

        return true;
    }


    setCursor(cursor) {
        const length = this.idxBus.occupied(this.cursorStack);
        if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return false;

        const state = this.idxBus.get(this.cursorStack, cursor);
        if (state === DISABLED) return false;

        this.idxBus.set(this.cursorStack, this.#cursorIdx, this.#cursor);
        this.#cursorIdx = cursor;
        this.#cursor = state;

        return true;
    }


    cloneCursor(cursor) {
        const length = this.idxBus.occupied(this.cursorStack);
        if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return undefined;
        if (this.idxBus.get(this.cursorStack, cursor) === DISABLED) return undefined;

        const state = cursor === this.#cursorIdx ? this.#cursor : this.idxBus.get(this.cursorStack, cursor);
        const clone = this.createCursor();
        this.idxBus.set(this.cursorStack, clone, state);
        return clone;
    }


    dump(options = { cursors: false, }) {
        this.idxBus.set(this.cursorStack, this.#cursorIdx, this.#cursor);
        return encode({
            format: "DoubledLinkedList",
            version: 1,
            cyclic: this.#cyclic,
            type: this.dataBus.wordType,
            head: this.#head,
            tail: this.#tail,
            cursors: options.cursors,
            cursorIdx: options.cursors ? this.#cursorIdx : 0,
            cursor: this.#cursor,
            data: {
                values: this.dataBus.dump(this.values)
            },
            indexes: {
                idxNext: this.idxBus.dump(this.idxNext),
                idxPrevious: this.idxBus.dump(this.idxPrevious),
                freeStack: this.idxBus.dump(this.freeStack),
                ...(options.cursors && {
                    cursorStack: this.idxBus.dump(this.cursorStack),
                    cursorFreeStack: this.idxBus.dump(this.cursorFreeStack)
                })
            }
        });
    }

    static load(data, options = { cursors: false, }, memory) {
        return new DoubledLinkedList(DoubledLinkedList.#token, data, options, memory);
    }


    get current() {
        return this.#cursor === UNKNOWN ? undefined : this.dataBus.get(this.values, this.#cursor);
    }

    get tail() {
        return this.#tail === UNKNOWN ? undefined : this.dataBus.get(this.values, this.#tail);
    }


    get isCyclic() {
        return this.#cyclic;
    }


    get length() {
        return this.idxBus.occupied(this.idxNext) - this.idxBus.occupied(this.freeStack);
    }
}

export class DoubledLinkedListFactory {


    constructor(memSize = 128, bucketSize = "32u", metadataSize = 64) {
        for (const [name, value] of Object.entries({ memSize, metadataSize })) {
            if (!Number.isSafeInteger(value) || value < 2 || value > 0x80000000) {
                throw new RangeError(`${name} deve ser um inteiro entre 2 e 0x80000000.`);
            }
        }
        this.memory = new Balloc(memSize, bucketSize, metadataSize);
    }


    createDoubledLinkedList(cyclic = false) {
        return new DoubledLinkedList(cyclic, null, null, null, this.memory);
    }


    loadDoubledLinkedList(data, options = { cursors: false, }) {
        return DoubledLinkedList.load(data, options, this.memory);
    }
}
