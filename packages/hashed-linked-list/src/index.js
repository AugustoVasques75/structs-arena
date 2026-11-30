import Balloc from "balloc";
import { decode, encode } from 'cbor-x';

const UNKNOWN = 0xFFFFFFFF >>> 0;
const DISABLED = 0xFFFFFFFE >>> 0;

const _factoryToken =  Symbol("HashedSingledLinkedListFactory");
const _loadToken =  Symbol("HashedSingledLinkedListFactoryLoad");

export class HashedLinkedList {
    #cyclic = false;
    #head = UNKNOWN;
    #tail = UNKNOWN;
    #cursor = UNKNOWN;
    #cursorIdx = 0;
    static #token = Symbol("HashedSingledLinkedList");


    /**
 * Creates a new list or restores a serialized instance.

 * @overload
 * @param {boolean}
 * @overload
 * @param {symbol}
 * @param {boolean}
 * @param {Balloc}
 * @overload
 * @param {symbol}
 * @param {Buffer|Uint8Array}
 * @param {{cursors?: boolean}} [options={cursors:false}] Opções de restauração de cursores.
 * @overload
 * @param {symbol}
 * @param {Buffer|Uint8Array}
 * @param {{cursors?: boolean}} [options={cursors:false}] Opções de restauração de cursores.
 * @param {Balloc}
 * @throws {TypeError}
 * @throws {HashedLinkedListDeserializationError}
 * @throws {TypeError}
 */
    constructor(arg1, arg2, arg3, arg4) {
        if (arg1 === HashedLinkedList.#token) {
            try {
                const pack = decode(arg2);
                if (pack.format !== "HashedLinkedList") throw new TypeError(`Não é possivel ler a estrutura. Esperada HashedLinkedList, rebecida v${pack.format??"null"}.`);
                if (pack.version !== 1) throw new RangeError(`Versão de dump inválido. Esperada v1, rebecida v${pack.version??"null"}.`);


                this.#cyclic = pack.cyclic;
                this.#head = pack.head;
                this.#tail = pack.tail;

                const cursors = !pack.cursors ? false : arg3?.cursors ?? false;

                this.#cursor = cursors ? pack.cursor : UNKNOWN;
                this.#cursorIdx = cursors ? pack.cursorIdx : 0;

                this.dataBus = new Balloc(0x80000000, "32u");
                this.hashTable = pack.data.values;

                this.idxNext = this.dataBus.load(pack.indexes.idxNext);
                this.freeStack = this.dataBus.load(pack.indexes.freeStack);
                this.cursorStack = cursors ? this.dataBus.load(pack.indexes.cursorStack) : this.dataBus.alloc();
                this.cursorFreeStack = cursors ? this.dataBus.load(pack.indexes.cursorFreeStack) : this.dataBus.alloc();
                if (!cursors) this.dataBus.push(this.cursorStack, UNKNOWN);
                return;
            } catch (e) {
                 throw new HashedLinkedListDeserializationError("Não foi possivel desserializar o pacote de dados. Mais detalhes em cause...", {cause: e});
            }
        } else if (arg1 === _factoryToken) {
            this.dataBus = arg3;
            this.hashTable = Object.create(null);
            this.#cyclic = arg2 ?? false;
            this.idxNext = this.dataBus.alloc();
            this.freeStack = this.dataBus.alloc();
            this.cursorStack = this.dataBus.alloc();
            this.cursorFreeStack = this.dataBus.alloc();
            this.dataBus.push(this.cursorStack, UNKNOWN);
        } else if (arg1 === _loadToken) {
            try {
                const pack = decode(arg2);
                if (pack.format !== "HashedLinkedList") throw new TypeError(`Não é possivel ler a estrutura. Esperada HashedLinkedList, rebecida v${pack.format??"null"}.`);
                if (pack.version !== 1) throw new RangeError(`Versão de dump inválido. Esperada v1, rebecida v${pack.version??"null"}.`);

                this.#cyclic = pack.cyclic;
                this.#head = pack.head;
                this.#tail = pack.tail;

                const cursors = !pack.cursors ? false : arg3?.cursors ?? false;

                this.#cursor = cursors ? pack.cursor : UNKNOWN;
                this.#cursorIdx = cursors ? pack.cursorIdx : 0;

                this.dataBus = arg4;
                this.hashTable = pack.data.values;

                this.idxNext = this.dataBus.load(pack.indexes.idxNext);
                this.freeStack = this.dataBus.load(pack.indexes.freeStack);
                this.cursorStack = cursors ? this.dataBus.load(pack.indexes.cursorStack) : this.dataBus.alloc();
                this.cursorFreeStack = cursors ? this.dataBus.load(pack.indexes.cursorFreeStack) : this.dataBus.alloc();
                if (!cursors) this.dataBus.push(this.cursorStack, UNKNOWN);
                return;
            } catch (e) {
                 throw new HashedLinkedListDeserializationError("Não foi possivel desserializar o pacote de dados. Mais detalhes em cause...", {cause: e});
            }
        } else {
            if (arg1 !== null && arg1 !== undefined && typeof arg1 !== "boolean") {
                throw new TypeError("O argumento deve ser boolean, null ou undefined.");
            }
            this.dataBus = new Balloc(0x80000000, "32u");
            this.hashTable = Object.create(null);
            this.#cyclic = arg1 ?? false;
            this.idxNext = this.dataBus.alloc();
            this.freeStack = this.dataBus.alloc();
            this.cursorStack = this.dataBus.alloc();
            this.cursorFreeStack = this.dataBus.alloc();
            this.dataBus.push(this.cursorStack, UNKNOWN);
        }
    }

    /**
 * Reuses a node index from the free-index stack when available.

 * @private
 * @returns {number}
 */
    #recycleNode() {
        return this.dataBus.occupied(this.freeStack) > 0 ? this.dataBus.pop(this.freeStack) : UNKNOWN;
    }

    /**
 * Allocates a node or reuses a previously released slot.

 * @private
 * @param {*}
 * @returns {number}
 */
    #allocateNode(value) {
        let idx = this.#recycleNode();
        if (idx === UNKNOWN) {
            if (this.dataBus.occupied(this.idxNext) === this.dataBus.length(this.idxNext)) {
                this.dataBus.realloc(this.idxNext);
            }
            idx = this.dataBus.occupied(this.idxNext);
            this.dataBus.push(this.idxNext, UNKNOWN);
        } else {
            this.dataBus.set(this.idxNext, idx, UNKNOWN);
        }
        this.hashTable[idx] = value;
        return idx;
    }

    /**
 * Moves cursors that reference a removed node to the specified replacement node.

 * @private
 * @param {number}
 * @param {number}
 * @returns {void}
 */
    #updateCursors(idx, newIdx) {
        const length = this.dataBus.occupied(this.cursorStack);
        for (let i = 0; i < length; i++) {
            const cursor = this.dataBus.get(this.cursorStack, i);
            if (cursor === DISABLED) continue;
            if (cursor === idx) this.dataBus.set(this.cursorStack, i, newIdx);
        }
    }

    /**
 * A hash-indexed linked list backed by Balloc-managed memory.

 * @param {*}
 * @returns {*}
 */
    insertNext(value) {
        if (this.#cursor === UNKNOWN) {
            return this.#head === UNKNOWN ? this.insertTail(value): undefined;
        }
        const idx = this.#allocateNode(value);
        const next = this.dataBus.get(this.idxNext, this.#cursor);

        this.dataBus.set(this.idxNext, idx, next);
        this.dataBus.set(this.idxNext, this.#cursor, idx);

        if (this.#tail === this.#cursor) {
            this.#tail = idx;
        }

        return value;
    }

    /**
 * A hash-indexed linked list backed by Balloc-managed memory.

 * @param {*}
 * @returns {*}
 */
    insertTail(value) {
        const idx = this.#allocateNode(value);
        if (this.#head === UNKNOWN) {
            this.#head = this.#tail = idx;
        } else {
            this.dataBus.set(this.idxNext, this.#tail, idx);
            this.#tail = idx;
        }
        return value;
    }

    /**
 * A hash-indexed linked list backed by Balloc-managed memory.

 * @param {*}
 * @returns {*}
 */
    insertHead(value) {
        if (this.#head === UNKNOWN) {
            return this.insertTail(value);
        }
        const idx = this.#allocateNode(value);
        this.dataBus.set(this.idxNext, idx, this.#head);
        this.#head = idx;
        return value;
    }

    /**
 * Replaces the value at the active cursor.

 * @param {*}
 * @returns {boolean}
 */
    set(value) {
         if (this.#cursor === UNKNOWN) return false;

        this.hashTable[this.#cursor] = value;

        return true;
    }

    /**
 * A hash-indexed linked list backed by Balloc-managed memory.

 * @returns {*}
 */
    deleteNext() {
        if (this.#cursor === UNKNOWN || this.#cursor === this.#tail) {
            return undefined;
        }

        const idx = this.dataBus.get(this.idxNext, this.#cursor);
        const value = this.hashTable[idx];
        const next = this.dataBus.get(this.idxNext, idx);

        this.#updateCursors(idx, this.#cyclic && next === this.#tail ? this.#head : next);

        this.dataBus.set(this.idxNext, this.#cursor, next);
        delete this.hashTable[idx];

        // Atualiza a cauda independentemente de como o nó será liberado.
        if (this.#tail === idx) {
            this.#tail = this.#cursor;
        }

        if (idx === this.dataBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.idxNext);
        } else {
            if (this.dataBus.occupied(this.freeStack) === this.dataBus.length(this.freeStack)) {
                this.dataBus.realloc(this.freeStack);
            }

            this.dataBus.push(this.freeStack, idx);
        }

        return value;
    }

    /**
 * Removes the head node.

 * @returns {*}
 */
    deleteHead() {
        if (this.#head === UNKNOWN) {
            return undefined;
        }

        const idx = this.#head;
        const value = this.hashTable[idx];
        const next = this.dataBus.get(this.idxNext, idx);

        // Os cursores que apontavam para o nó removido passam para o sucessor.
        this.#updateCursors(idx, next);
        delete this.hashTable[idx];

        if (idx === this.#tail) {
            this.#head = UNKNOWN;
            this.#tail = UNKNOWN;
            this.#cursor = UNKNOWN;
        } else {
            this.#head = next;

            if (this.#cursor === idx) {
                this.#cursor = next;
            }
        }

        if (idx === this.dataBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.idxNext);
        } else {
            if (this.dataBus.occupied(this.freeStack) === this.dataBus.length(this.freeStack)) {
                this.dataBus.realloc(this.freeStack);
            }

            this.dataBus.push(this.freeStack, idx);
        }

        return value;
    }

    /**
 * Moves the active cursor to the next node.

 * @returns {boolean}
 */
    next() {
        if (this.#tail === this.#head && this.#head == UNKNOWN) return false;

        if (this.#cursor === UNKNOWN) {
            this.#cursor = this.#head;
        } else {
            if (this.#cyclic) {
                if (this.#cursor === this.#tail) {
                    this.#cursor = this.#head;
                } else {
                    this.#cursor = this.dataBus.get(this.idxNext, this.#cursor);
                }
            } else {
                if (this.#cursor === this.#tail) {
                    return false;
                } else {
                    this.#cursor = this.dataBus.get(this.idxNext, this.#cursor);
                }
            }
        }

        return true;
    }

    /**
 * A hash-indexed linked list backed by Balloc-managed memory.

 * @returns {*}
 */
    peek() {
        if (this.#head === UNKNOWN) return undefined;

        if (this.#cursor === UNKNOWN) {
            return this.head;
        }

        if (this.#cursor === this.#tail) {
            return this.#cyclic ? this.head : undefined;
        }

        const idx = this.dataBus.get(this.idxNext, this.#cursor);
        return this.hashTable[idx];
    }

    /**
 * Resets the active cursor to the unpositioned state.

 * @returns {void}
 */
    reset() {
        this.#cursor = UNKNOWN;
    }

    /**
 * Removes all nodes and reinitializes the list's internal storage.

 * @param {boolean}
 * @returns {void}
 */
    clear(cyclic = this.#cyclic) {
        this.#cyclic = cyclic;
        this.#head = UNKNOWN;
        this.#tail = UNKNOWN;
        this.#cursor = UNKNOWN;
        this.#cursorIdx = 0;
        this.dataBus.free(this.idxNext);
        this.dataBus.free(this.freeStack);
        this.dataBus.free(this.cursorStack);
        this.dataBus.free(this.cursorFreeStack);
        for (let member in this.hashTable) delete this.hashTable[member];


                this.idxNext = this.dataBus.alloc();
        this.freeStack = this.dataBus.alloc();
        this.cursorStack = this.dataBus.alloc();
        this.cursorFreeStack = this.dataBus.alloc();
        this.dataBus.push(this.cursorStack, UNKNOWN);
    }

    /**
 * Creates an independent cursor.

 * @returns {number}
 */
    createCursor() {
        if (this.dataBus.occupied(this.cursorFreeStack) > 0) {
            const cursor = this.dataBus.pop(this.cursorFreeStack);
            this.dataBus.set(this.cursorStack, cursor, UNKNOWN);
            return cursor;
        }

        const cursor = this.dataBus.occupied(this.cursorStack);
        if (cursor === this.dataBus.length(this.cursorStack)) this.dataBus.realloc(this.cursorStack);
        this.dataBus.push(this.cursorStack, UNKNOWN);
        return cursor;
    }

    /**
 * Disables an independent cursor and releases its identifier for reuse.

 * @param {number}
 * @returns {boolean}
 */
    deleteCursor(cursor) {
        const length = this.dataBus.occupied(this.cursorStack);
        if (!Number.isInteger(cursor) || cursor <= 0 || cursor >= length) return false;
        if (this.dataBus.get(this.cursorStack, cursor) === DISABLED) return false;

        this.dataBus.set(this.cursorStack, cursor, DISABLED);

        if (this.#cursorIdx === cursor) {
            this.#cursorIdx = 0;
            this.#cursor = this.dataBus.get(this.cursorStack, 0);
        }

        if (cursor === length - 1) {
            this.dataBus.pop(this.cursorStack);
        } else {
            if (this.dataBus.occupied(this.cursorFreeStack) === this.dataBus.length(this.cursorFreeStack)) {
                this.dataBus.realloc(this.cursorFreeStack);
            }
            this.dataBus.push(this.cursorFreeStack, cursor);
        }

        return true;
    }

    /**
 * Selects the cursor used by position-dependent operations.

 * @param {number}
 * @returns {boolean}
 */
    setCursor(cursor) {
        if (cursor === this.#cursorIdx) return true;
        const length = this.dataBus.occupied(this.cursorStack);
        if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return false;

        const state = this.dataBus.get(this.cursorStack, cursor);
        if (state === DISABLED) return false;

        this.dataBus.set(this.cursorStack, this.#cursorIdx, this.#cursor);
        this.#cursorIdx = cursor;
        this.#cursor = state;

        return true;
    }

    /**
 * Creates an independent cursor at the same position as another cursor.

 * @param {number}
 * @returns {number|undefined}
 */
    cloneCursor(cursor) {
        const length = this.dataBus.occupied(this.cursorStack);
        if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return undefined;
        if (this.dataBus.get(this.cursorStack, cursor) === DISABLED) return undefined;

        const state = cursor === this.#cursorIdx ? this.#cursor : this.dataBus.get(this.cursorStack, cursor);
        const clone = this.createCursor();
        this.dataBus.set(this.cursorStack, clone, state);
        return clone;
    }


    /**
 * Serializes the list state into a CBOR-encoded binary buffer.

 * @param {{cursors?: boolean}} [options={cursors:false}] Opções de serialização. Se `cursors` for `true`, inclui o estado das pilhas de cursores.
 * @returns {Buffer}
 */
    dump(options = { cursors: false, }) {
        return encode({
            format: "HashedLinkedList",
            version: 1,
            cyclic: this.#cyclic,
            type: this.dataBus.bucketSize,
            head: this.#head,
            tail: this.#tail,
            cursors: options.cursors,
            cursorIdx: options.cursors ? this.#cursorIdx : 0,
            cursor: this.#cursor,
            data: {
                values: this.hashTable
            },
            indexes: {
                idxNext: this.dataBus.dump(this.idxNext),
                freeStack: this.dataBus.dump(this.freeStack),
                ...(options.cursors && {
                    cursorStack: this.dataBus.dump(this.cursorStack),
                    cursorFreeStack: this.dataBus.dump(this.cursorFreeStack)
                })
            }
        });
    }

    /**
 * Restores a list from a CBOR-encoded binary buffer.

 * @overload
 * @param {Buffer|Uint8Array}
 * @param {{cursors?: boolean}} [options={cursors:false}] Opções de restauração dos cursores.
 * @returns {HashedLinkedList}
 * @overload
 * @param {symbol}
 * @param {Buffer|Uint8Array}
 * @param {{cursors?: boolean}} [options={cursors:false}] Opções de restauração dos cursores.
 * @param {Balloc}
 * @returns {HashedLinkedList}
 * @throws {TypeError|HashedLinkedListDeserializationError}
 */
    static load(arg1, arg2, arg3, arg4) {
        if (arg1 === _loadToken) {
            return new HashedLinkedList(arg1, arg2, arg3 ?? { cursors: false }, arg4);
        }

        return new HashedLinkedList(HashedLinkedList.#token, arg1, arg2 ?? { cursors: false });
    }

    /**
 * Returns the value at the active cursor.

 * @returns {*}
 */
    get current() {
        return this.#cursor === UNKNOWN ? undefined : this.hashTable[this.#cursor];
    }

    /**
 * A hash-indexed linked list backed by Balloc-managed memory.

 * @returns {*}
 */
    get head() {
        return this.#head === UNKNOWN ? undefined : this.hashTable[this.#head];
    }

    /**
 * Returns the value stored at the tail node.

 * @returns {*}
 */
    get tail() {
        return this.#tail === UNKNOWN ? undefined : this.hashTable[this.#tail];
    }

    /**
 * Indicates whether the list uses cyclic navigation.

 * @returns {boolean}
 */
    get isCyclic() {
        return this.#cyclic;
    }

    /**
 * Returns the number of active nodes in the list.

 * @returns {number}
 */
    get length() {
        return this.dataBus.occupied(this.idxNext) - this.dataBus.occupied(this.freeStack);
    }
}

export class HashedLinkedListFactory {

    /**
 * Creates a new list or restores a serialized instance.

 * @param {number}
 * @param {number}
 */
    constructor(memSize = 128, metadataSize = 64) {
        this.memory = new Balloc(memSize, "32u");
    }

    /**
 * Creates a new hash-indexed linked list using the factory's shared memory manager.

 * @param {boolean}
 * @returns {HashedLinkedList}
 */
    createHashedLinkedList(cyclic = false) {
        return new HashedLinkedList(_factoryToken, cyclic, this.memory);
    }

    /**
 * Restores a hash-indexed linked list using the factory's shared memory manager.

 * @param {Buffer|Uint8Array}
 * @param {{cursors?: boolean}} [options={cursors:false}] Configurações de restauração de cursores.
 * @returns {HashedLinkedList}
 * @throws {TypeError}
 */
    loadHashedLinkedList(data, options = { cursors: false, }) {
        return HashedLinkedList.load(_loadToken, data, options, this.memory);
    }
}

/**
 * A hash-indexed linked list backed by Balloc-managed memory.
 */
export class HashedLinkedListDeserializationError  extends Error {

  /**
 * Creates a new list or restores a serialized instance.

 * @param {string}
 * @param {ErrorOptions}
 */
  constructor(message, options) {
    super(message, options);
  }
}
