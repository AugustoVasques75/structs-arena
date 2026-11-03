import Balloc from "balloc";
import { decode, encode } from "cbor-x";

const UNKNOWN = 0xFFFFFFFF >>> 0;
const DISABLED = 0xFFFFFFFE >>> 0;

/**
 * Implementação de uma lista duplamente ligada indexada e otimizada em memória.
 */
export class HashedDoubledLinkedList {
    #cyclic = false;
    #head = UNKNOWN;
    #tail = UNKNOWN;
    #cursor = UNKNOWN;
    #cursorIdx = 0;

    static #token = Symbol("HashedDoubledLinkedList");

    /**
     * Cria uma nova instância de HashedDoubledLinkedList.
     * @param {boolean|symbol} [arg1=false] - Indica se a lista é cíclica ou o token interno de desserialização.
     * @param {number|Uint8Array} [arg2=128] - Tamanho inicial da memória ou dados binários desserializados.
     * @param {string|Object} [arg3="32u"] - Tipo de bucket ou opções de configuração.
     * @param {number|Balloc} [arg4=64] - Tamanho dos metadados ou gerenciador de memória Balloc.
     * @param {Balloc} [arg5] - Instância opcional do gerenciador de memória Balloc.
     */
    constructor(arg1, arg2, arg3, arg4, arg5) {
        if (arg1 === HashedDoubledLinkedList.#token) {
            try {
                const pack = decode(arg2);

                if (pack?.format !== "HashedDoubledLinkedList") {
                    throw new TypeError(`Não é possível ler a estrutura. Esperada HashedDoubledLinkedList, recebida ${pack?.format ?? "null"}.`);
                }

                if (pack.version !== 1) {
                    throw new RangeError(`Versão de dump inválida. Esperada v1, recebida v${pack.version ?? "null"}.`);
                }

                const cursors = pack.cursors === true && arg3?.cursors === true;

                this.#cyclic = pack.cyclic;
                this.#head = pack.head;
                this.#tail = pack.tail;
                this.#cursor = UNKNOWN;
                this.#cursorIdx = 0;

                this.dataBus = pack.data.data;
                this.idxBus = arg4 ?? new Balloc(128, pack.type ?? "32u", 64);

                this.values = this.idxBus.load(pack.data.values);
                this.idxNext = this.idxBus.load(pack.indexes.idxNext);
                this.idxPrevious = this.idxBus.load(pack.indexes.idxPrevious);
                this.freeStack = this.idxBus.load(pack.indexes.freeStack);

                if (cursors) {
                    this.cursorStack = this.idxBus.load(pack.indexes.cursorStack);
                    this.cursorFreeStack = this.idxBus.load(pack.indexes.cursorFreeStack);

                    const length = this.idxBus.occupied(this.cursorStack);

                    if (!Number.isInteger(pack.cursorIdx) || pack.cursorIdx < 0 || pack.cursorIdx >= length) {
                        throw new RangeError("Índice do cursor principal inválido.");
                    }

                    this.#cursorIdx = pack.cursorIdx;
                    this.#cursor = this.idxBus.get(this.cursorStack, this.#cursorIdx);
                } else {
                    this.cursorStack = this.idxBus.alloc();
                    this.cursorFreeStack = this.idxBus.alloc();
                    this.idxBus.push(this.cursorStack, UNKNOWN);
                }
            } catch (e) {
                throw new HashedDoubledLinkedListDeserializationError(
                    "Erro ao desserializar o pacote de dados. Mais informações em `cause`.",
                    { cause: e }
                );
            }
        } else {
            this.dataBus = Object.create(null);
            this.idxBus = arg5 ?? new Balloc(arg2 ?? 128, arg3 ?? "32u", arg4 ?? 64);
            this.#cyclic = arg1 ?? false;

            this.values = this.idxBus.alloc();
            this.idxPrevious = this.idxBus.alloc();
            this.idxNext = this.idxBus.alloc();
            this.freeStack = this.idxBus.alloc();
            this.cursorStack = this.idxBus.alloc();
            this.cursorFreeStack = this.idxBus.alloc();

            this.idxBus.push(this.cursorStack, UNKNOWN);
        }
    }

    /**
     * Recicla um nó disponível na pilha de nós livres, se houver.
     * @private
     * @returns {number} O índice do nó reutilizado ou UNKNOWN.
     */
    #recycleNode() {
        return this.idxBus.occupied(this.freeStack) > 0
            ? this.idxBus.pop(this.freeStack)
            : UNKNOWN;
    }

    /**
     * Aloca um novo nó para armazenar um valor.
     * @private
     * @param {*} value - O valor a ser armazenado.
     * @returns {number} O índice alocado para o nó.
     */
    #allocateNode(value) {
        let idx = this.#recycleNode();

        if (idx === UNKNOWN) {
            if (this.idxBus.occupied(this.values) === this.idxBus.length(this.values)) {
                this.idxBus.realloc(this.values);
                this.idxBus.realloc(this.idxPrevious);
                this.idxBus.realloc(this.idxNext);
            }

            idx = this.idxBus.occupied(this.idxNext);

            this.idxBus.push(this.values, idx);
            this.idxBus.push(this.idxPrevious, UNKNOWN);
            this.idxBus.push(this.idxNext, UNKNOWN);
        } else {
            // values armazena o índice de acesso ao dataBus, não o valor.
            this.idxBus.set(this.values, idx, idx);
            this.idxBus.set(this.idxPrevious, idx, UNKNOWN);
            this.idxBus.set(this.idxNext, idx, UNKNOWN);
        }

        this.dataBus[idx] = value;
        return idx;
    }

    /**
     * Libera um nó existente para reutilização futura.
     * @private
     * @param {number} idx - O índice do nó a ser liberado.
     */
    #releaseNode(idx) {
        const last = this.idxBus.occupied(this.idxNext) - 1;

        if (idx === last) {
            this.idxBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
            this.idxBus.pop(this.idxPrevious);
            return;
        }

        if (this.idxBus.occupied(this.freeStack) === this.idxBus.length(this.freeStack)) {
            this.idxBus.realloc(this.freeStack);
        }

        this.idxBus.push(this.freeStack, idx);
    }

    /**
     * Atualiza os cursores que apontam para um determinado índice.
     * @private
     * @param {number} idx - O índice antigo.
     * @param {number} newIdx - O novo índice de destino.
     */
    #updateCursors(idx, newIdx) {
        const length = this.idxBus.occupied(this.cursorStack);

        for (let i = 0; i < length; i++) {
            const cursor = this.idxBus.get(this.cursorStack, i);

            if (cursor === DISABLED) continue;
            if (cursor === idx) this.idxBus.set(this.cursorStack, i, newIdx);
        }
    }

    /**
     * Insere um valor logo após a posição atual do cursor.
     * @param {*} value - O valor a ser inserido.
     * @returns {*} O valor inserido ou undefined se o cursor for inválido.
     */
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

    /**
     * Insere um valor logo antes da posição atual do cursor.
     * @param {*} value - O valor a ser inserido.
     * @returns {*} O valor inserido ou undefined se o cursor for inválido.
     */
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

    /**
     * Insere um valor no início da lista (head).
     * @param {*} value - O valor a ser inserido.
     * @returns {*} O valor inserido.
     */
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

    /**
     * Insere um valor no final da lista (tail).
     * @param {*} value - O valor a ser inserido.
     * @returns {*} O valor inserido.
     */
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

    /**
     * Atualiza o valor armazenado na posição atual do cursor.
     * @param {*} value - O novo valor.
     * @returns {boolean} True se atualizado com sucesso, false caso contrário.
     */
    set(value) {
        if (this.#cursor === UNKNOWN) return false;

        this.dataBus[this.idxBus.get(this.values, this.#cursor)] = value;
        return true;
    }

    /**
     * Remove o nó atual apontado pelo cursor.
     * @param {boolean} [forward=true] - Direção do próximo apontamento do cursor após a exclusão.
     * @returns {*} O valor removido ou undefined.
     */
    delete(forward = true) {
        if (this.#cursor === UNKNOWN) return undefined;
        if (this.#cursor === this.#head) return this.deleteHead(forward);
        if (this.#cursor === this.#tail) return this.deleteTail(forward);

        const oldNode = this.#cursor;
        const nextNode = this.idxBus.get(this.idxNext, oldNode);
        const previousNode = this.idxBus.get(this.idxPrevious, oldNode);
        const value = this.dataBus[this.idxBus.get(this.values, oldNode)];

        delete this.dataBus[this.idxBus.get(this.values, oldNode)];

        this.idxBus.set(this.idxNext, previousNode, nextNode);
        this.idxBus.set(this.idxPrevious, nextNode, previousNode);

        const target = forward ? nextNode : previousNode;

        this.#updateCursors(oldNode, target);
        this.#cursor = target;

        this.#releaseNode(oldNode);

        return value;
    }

    /**
     * Remove o nó anterior ao cursor atual.
     * @param {boolean} [forward=true] - Direção do cursor após a exclusão.
     * @returns {*} O valor removido ou undefined.
     */
    deleteBefore(forward = true) {
        if (this.#cursor === UNKNOWN) return undefined;

        const oldNode = this.idxBus.get(this.idxPrevious, this.#cursor);

        if (oldNode === UNKNOWN) return undefined;
        if (oldNode === this.#head) return this.deleteHead(forward);

        const nextNode = this.#cursor;
        const previousNode = this.idxBus.get(this.idxPrevious, oldNode);
        const value = this.dataBus[this.idxBus.get(this.values, oldNode)];

        delete this.dataBus[this.idxBus.get(this.values, oldNode)];

        this.idxBus.set(this.idxNext, previousNode, nextNode);
        this.idxBus.set(this.idxPrevious, nextNode, previousNode);

        this.#updateCursors(oldNode, forward ? nextNode : previousNode);
        this.#releaseNode(oldNode);

        return value;
    }

    /**
     * Remove o nó posterior ao cursor atual.
     * @param {boolean} [forward=true] - Direção do cursor após a exclusão.
     * @returns {*} O valor removido ou undefined.
     */
    deleteAfter(forward = true) {
        if (this.#cursor === UNKNOWN) return undefined;

        const oldNode = this.idxBus.get(this.idxNext, this.#cursor);

        if (oldNode === UNKNOWN) return undefined;
        if (oldNode === this.#tail) return this.deleteTail(forward);

        const nextNode = this.idxBus.get(this.idxNext, oldNode);
        const previousNode = this.#cursor;
        const value = this.dataBus[this.idxBus.get(this.values, oldNode)];

        delete this.dataBus[this.idxBus.get(this.values, oldNode)];

        this.idxBus.set(this.idxNext, previousNode, nextNode);
        this.idxBus.set(this.idxPrevious, nextNode, previousNode);

        this.#updateCursors(oldNode, forward ? nextNode : previousNode);
        this.#releaseNode(oldNode);

        return value;
    }

    /**
     * Remove o primeiro nó da lista (head).
     * @param {boolean} [forward=true] - Direção do cursor após a exclusão.
     * @returns {*} O valor removido ou undefined.
     */
    deleteHead(forward = true) {
        if (this.#head === UNKNOWN) return undefined;

        const oldNode = this.#head;
        const value = this.dataBus[this.idxBus.get(this.values, oldNode)];

        delete this.dataBus[this.idxBus.get(this.values, oldNode)];

        let nextNode;

        if (this.#head === this.#tail) {
            nextNode = UNKNOWN;
            this.#tail = UNKNOWN;
        } else {
            nextNode = this.idxBus.get(this.idxNext, oldNode);
            this.idxBus.set(this.idxPrevious, nextNode, UNKNOWN);
        }

        this.#head = nextNode;

        if (this.#cursor === oldNode) {
            this.#cursor = forward ? nextNode : UNKNOWN;
        }

        this.#updateCursors(oldNode, forward ? nextNode : UNKNOWN);
        this.#releaseNode(oldNode);

        return value;
    }

    /**
     * Remove o último nó da lista (tail).
     * @param {boolean} [forward=true] - Direção do cursor após a exclusão.
     * @returns {*} O valor removido ou undefined.
     */
    deleteTail(forward = true) {
        if (this.#tail === UNKNOWN) return undefined;

        const oldNode = this.#tail;
        const value = this.dataBus[this.idxBus.get(this.values, oldNode)];

        delete this.dataBus[this.idxBus.get(this.values, oldNode)];

        let previousNode;

        if (this.#head === this.#tail) {
            previousNode = UNKNOWN;
            this.#head = UNKNOWN;
        } else {
            previousNode = this.idxBus.get(this.idxPrevious, oldNode);
            this.idxBus.set(this.idxNext, previousNode, UNKNOWN);
        }

        this.#tail = previousNode;

        if (this.#cursor === oldNode) {
            this.#cursor = forward ? previousNode : UNKNOWN;
        }

        this.#updateCursors(oldNode, forward ? previousNode : UNKNOWN);
        this.#releaseNode(oldNode);

        return value;
    }

    /**
     * Move o cursor para o próximo nó.
     * @returns {boolean} True se moveu com sucesso, false caso contrário.
     */
    next() {
        if (this.#head === UNKNOWN) return false;

        if (this.#cursor === UNKNOWN) {
            this.#cursor = this.#head;
        } else if (this.#cyclic) {
            this.#cursor = this.#cursor === this.#tail
                ? this.#head
                : this.idxBus.get(this.idxNext, this.#cursor);
        } else {
            if (this.#cursor === this.#tail) return false;
            this.#cursor = this.idxBus.get(this.idxNext, this.#cursor);
        }

        return true;
    }

    /**
     * Move o cursor para o nó anterior.
     * @returns {boolean} True se moveu com sucesso, false caso contrário.
     */
    previous() {
        if (this.#tail === UNKNOWN) return false;

        if (this.#cursor === UNKNOWN) {
            this.#cursor = this.#tail;
        } else if (this.#cyclic) {
            this.#cursor = this.#cursor === this.#head
                ? this.#tail
                : this.idxBus.get(this.idxPrevious, this.#cursor);
        } else {
            if (this.#cursor === this.#head) return false;
            this.#cursor = this.idxBus.get(this.idxPrevious, this.#cursor);
        }

        return true;
    }

    /**
     * Retorna o valor do nó posterior ao cursor sem movê-lo.
     * @returns {*} O valor encontrado ou undefined.
     */
    peekAfter() {
        if (this.#head === UNKNOWN) return undefined;

        if (this.#cursor === UNKNOWN) {
            return this.dataBus[this.idxBus.get(this.values, this.#head)];
        }

        if (this.#cursor === this.#tail) {
            return this.#cyclic
                ? this.dataBus[this.idxBus.get(this.values, this.#head)]
                : undefined;
        }

        const idx = this.idxBus.get(this.idxNext, this.#cursor);
        return this.dataBus[this.idxBus.get(this.values, idx)];
    }

    /**
     * Retorna o valor do nó anterior ao cursor sem movê-lo.
     * @returns {*} O valor encontrado ou undefined.
     */
    peekBefore() {
        if (this.#tail === UNKNOWN) return undefined;

        if (this.#cursor === UNKNOWN) {
            return this.dataBus[this.idxBus.get(this.values, this.#tail)];
        }

        if (this.#cursor === this.#head) {
            return this.#cyclic
                ? this.dataBus[this.idxBus.get(this.values, this.#tail)]
                : undefined;
        }

        const idx = this.idxBus.get(this.idxPrevious, this.#cursor);
        return this.dataBus[this.idxBus.get(this.values, idx)];
    }

    /**
     * Reseta a posição do cursor para o estado desconhecido (UNKNOWN).
     */
    reset() {
        this.#cursor = UNKNOWN;
    }

    /**
     * Limpa todos os dados e reinicia a lista.
     * @param {boolean} [cyclic=this.#cyclic] - Define se a lista limpa continuará sendo cíclica.
     */
    clear(cyclic = this.#cyclic) {
        this.#cyclic = cyclic;
        this.#head = UNKNOWN;
        this.#tail = UNKNOWN;
        this.#cursor = UNKNOWN;
        this.#cursorIdx = 0;

        this.idxBus.free(this.values);
        this.idxBus.free(this.idxNext);
        this.idxBus.free(this.idxPrevious);
        this.idxBus.free(this.freeStack);
        this.idxBus.free(this.cursorStack);
        this.idxBus.free(this.cursorFreeStack);

        this.dataBus = Object.create(null);
        this.idxBus.gc();

        this.values = this.idxBus.alloc();
        this.idxNext = this.idxBus.alloc();
        this.idxPrevious = this.idxBus.alloc();
        this.freeStack = this.idxBus.alloc();
        this.cursorStack = this.idxBus.alloc();
        this.cursorFreeStack = this.idxBus.alloc();

        this.idxBus.push(this.cursorStack, UNKNOWN);
    }

    /**
     * Cria e retorna um novo cursor independente.
     * @returns {number} O identificador do cursor criado.
     */
    createCursor() {
        if (this.idxBus.occupied(this.cursorFreeStack) > 0) {
            const cursor = this.idxBus.pop(this.cursorFreeStack);
            this.idxBus.set(this.cursorStack, cursor, UNKNOWN);
            return cursor;
        }

        const cursor = this.idxBus.occupied(this.cursorStack);

        if (cursor === this.idxBus.length(this.cursorStack)) {
            this.idxBus.realloc(this.cursorStack);
        }

        this.idxBus.push(this.cursorStack, UNKNOWN);
        return cursor;
    }

    /**
     * Exclui um cursor existente pelo seu identificador.
     * @param {number} cursor - O identificador do cursor.
     * @returns {boolean} True se excluído com sucesso, false caso contrário.
     */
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

    /**
     * Define o cursor ativo atual.
     * @param {number} cursor - O identificador do cursor.
     * @returns {boolean} True se alterado com sucesso, false caso contrário.
     */
    setCursor(cursor) {
        if (cursor === this.#cursorIdx) return true;

        const length = this.idxBus.occupied(this.cursorStack);

        if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return false;

        const state = this.idxBus.get(this.cursorStack, cursor);
        if (state === DISABLED) return false;

        this.idxBus.set(this.cursorStack, this.#cursorIdx, this.#cursor);

        this.#cursorIdx = cursor;
        this.#cursor = state;

        return true;
    }

    /**
     * Clona um cursor existente.
     * @param {number} cursor - O identificador do cursor a ser clonado.
     * @returns {number|undefined} O identificador do novo cursor clonado ou undefined.
     */
    cloneCursor(cursor) {
        const length = this.idxBus.occupied(this.cursorStack);

        if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return undefined;
        if (this.idxBus.get(this.cursorStack, cursor) === DISABLED) return undefined;

        const state = cursor === this.#cursorIdx
            ? this.#cursor
            : this.idxBus.get(this.cursorStack, cursor);

        const clone = this.createCursor();
        this.idxBus.set(this.cursorStack, clone, state);

        return clone;
    }

    /**
     * Serializa o estado atual da lista em um buffer binário (Uint8Array).
     * @param {Object} [options={ cursors: false }] - Opções de serialização.
     * @param {boolean} [options.cursors] - Se deve incluir os estados dos cursores.
     * @returns {Uint8Array} Os dados serializados.
     */
    dump(options = { cursors: false }) {
        this.idxBus.set(this.cursorStack, this.#cursorIdx, this.#cursor);

        return encode({
            format: "HashedDoubledLinkedList",
            version: 1,
            cyclic: this.#cyclic,
            type: this.dataBus.wordType,
            head: this.#head,
            tail: this.#tail,
            cursors: options.cursors,
            cursorIdx: options.cursors ? this.#cursorIdx : 0,
            cursor: this.#cursor,
            data: {
                values: this.idxBus.dump(this.values),
                data: this.dataBus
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

    /**
     * Restaura uma instância de HashedDoubledLinkedList a partir de dados serializados.
     * @static
     * @param {Uint8Array} data - Dados binários serializados.
     * @param {Object} [options={ cursors: false }] - Opções de carregamento.
     * @param {Balloc} memory - Instância de memória Balloc.
     * @returns {HashedDoubledLinkedList} A instância recriada.
     */
    static load(data, options = { cursors: false }, memory) {
        return new HashedDoubledLinkedList(
            HashedDoubledLinkedList.#token,
            data,
            options,
            memory
        );
    }

    /**
     * Retorna o valor do nó atual do cursor.
     * @returns {*} O valor atual ou undefined.
     */
    get current() {
        return this.#cursor === UNKNOWN
            ? undefined
            : this.dataBus[this.idxBus.get(this.values, this.#cursor)];
    }

    /**
     * Retorna o valor do último nó da lista (tail).
     * @returns {*} O valor do tail ou undefined.
     */
    get tail() {
        return this.#tail === UNKNOWN
            ? undefined
            : this.dataBus[this.idxBus.get(this.values, this.#tail)];
    }

    /**
     * Retorna se a lista é cíclica.
     * @returns {boolean} True se for cíclica, false caso contrário.
     */
    get isCyclic() {
        return this.#cyclic;
    }

    /**
     * Retorna o tamanho atual (número de elementos válidos) da lista.
     * @returns {number} A quantidade de elementos.
     */
    get length() {
        return this.idxBus.occupied(this.idxNext) - this.idxBus.occupied(this.freeStack);
    }
}

/**
 * Fábrica para gerenciar a criação e carregamento de listas HashedDoubledLinkedList compartilhando o mesmo espaço de memória.
 */
export class HashedDoubledLinkedListFactory {
    /**
     * Cria uma nova instância da fábrica.
     * @param {number} [memSize=128] - Tamanho inicial da memória.
     * @param {string} [bucketSize="32u"] - Tamanho do bucket.
     * @param {number} [metadataSize=64] - Tamanho dos metadados.
     */
    constructor(memSize = 128, bucketSize = "32u", metadataSize = 64) {
        for (const [name, value] of Object.entries({ memSize, metadataSize })) {
            if (!Number.isSafeInteger(value) || value < (name === "metadataSize" ? 16 : 2) || value > 0x80000000) {
                throw new RangeError(`${name} deve ser um inteiro válido dentro da faixa permitida.`);
            }
        }

        this.memory = new Balloc(memSize, bucketSize, metadataSize);
    }

    /**
     * Cria uma nova lista HashedDoubledLinkedList utilizando o gerenciador de memória da fábrica.
     * @param {boolean} [cyclic=false] - Indica se a lista é cíclica.
     * @returns {HashedDoubledLinkedList} A lista criada.
     */
    createHashedDoubledLinkedList(cyclic = false) {
        return new HashedDoubledLinkedList(cyclic, null, null, null, this.memory);
    }

    /**
     * Carrega uma lista HashedDoubledLinkedList a partir de dados serializados usando a memória da fábrica.
     * @param {Uint8Array} data - Dados serializados.
     * @param {Object} [options={ cursors: false }] - Opções de carregamento.
     * @returns {HashedDoubledLinkedList} A lista carregada.
     */
    loadHashedDoubledLinkedList(data, options = { cursors: false }) {
        return HashedDoubledLinkedList.load(data, options, this.memory);
    }
}

/**
 * Erro lançado quando ocorre uma falha na desserialização de HashedDoubledLinkedList.
 */
export class HashedDoubledLinkedListDeserializationError extends Error {
    /**
     * Cria uma nova instância de HashedDoubledLinkedListDeserializationError.
     * @param {string} message - Mensagem de erro.
     * @param {ErrorOptions} [options] - Opções do erro.
     */
    constructor(message, options) {
        super(message, options);
        this.name = "HashedDoubledLinkedListDeserializationError";
    }
}