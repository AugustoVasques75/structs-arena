import Balloc from "balloc";
import { decode, encode } from 'cbor-x';

const UNKNOWN = 0xFFFFFFFF >>> 0;
const DISABLED = 0xFFFFFFFE >>> 0;

export class LinkedList {
    #cyclic = false;
    #head = UNKNOWN;
    #tail = UNKNOWN;
    #cursor = UNKNOWN;
    #cursorIdx = 0;
    static #token = Symbol("SingledLinkedList");

    /**
 * Creates a new list or restores a serialized instance.

 * @overload
 * @param {symbol}
 * @param {Buffer | Uint8Array}
 * @param {{cursors?: boolean}} [options={cursors:false}] Define se os cursores registrados no pacote devem ser restaurados.
 * @param {Balloc}
 * @overload
 * @param {boolean}
 * @param {number}
 * @param {string}
 * @param {number}
 * @param {Balloc}
 * @param {*}
 * @param {*}
 * @param {*}
 * @param {*}
 * @param {*}
 * @throws {TypeError}
 * @throws {LinkedListDeserializationError}
 */
    constructor(arg1, arg2, arg3, arg4, arg5) {
        if (arg1 === LinkedList.#token) {
            try {
                const pack = decode(arg2);
                if (pack.format !== "LinkedList") throw new TypeError(`Não é possivel ler a estrutura. Esperada LinkedList, rebecida v${pack.format ?? "null"}.`);
                if (pack.version !== 1) throw new RangeError(`Versão de dump inválido. Esperada v1, rebecida v${pack.version ?? "null"}.`);

                this.#cyclic = pack.cyclic;
                this.#head = pack.head;
                this.#tail = pack.tail;

                const cursors = !pack.cursors ? false : arg3?.cursors ?? false;

                this.#cursor = cursors ? pack.cursor : UNKNOWN;
                this.#cursorIdx = cursors ? pack.cursorIdx : 0;

                this.dataBus = arg4 ?? new Balloc(0x80000000, pack.type);
                this.values = this.dataBus.load(pack.data.values);

                this.idxBus = new Balloc(0x80000000, "32u");
                this.idxNext = this.idxBus.load(pack.indexes.idxNext);
                this.freeStack = this.idxBus.load(pack.indexes.freeStack);
                this.cursorStack = cursors ? this.idxBus.load(pack.indexes.cursorStack) : this.idxBus.alloc();
                this.cursorFreeStack = cursors ? this.idxBus.load(pack.indexes.cursorFreeStack) : this.idxBus.alloc();
                if (!cursors) this.idxBus.push(this.cursorStack, UNKNOWN);
                return;
            } catch (e) {
                throw new LinkedListDeserializationError("Não foi possivel desserializar o pacote de dados. Mais detalhes em cause...", { cause: e });
            }
        } else {
            if (arg1 !== null && arg1 !== undefined && typeof arg1 !== "boolean") {
                throw new TypeError("O argumento deve ser boolean, null ou undefined.");
            }
            this.dataBus = arg5 ?? new Balloc(arg2 ?? 0x80000000, arg3 ?? "32u");
            this.idxBus = new Balloc(this.dataBus.maxSize, "32u");
            this.#cyclic = arg1 ?? false;
            this.values = this.dataBus.alloc();
            this.idxNext = this.idxBus.alloc();
            this.freeStack = this.idxBus.alloc();
            this.cursorStack = this.idxBus.alloc();
            this.cursorFreeStack = this.idxBus.alloc();
            this.idxBus.push(this.cursorStack, UNKNOWN);
        }
    }

    /**
 * Reuses a node index from the free-index stack when available.

 * @private
 * @returns {number}
 */
    #recycleNode() {
        return this.idxBus.occupied(this.freeStack) > 0 ? this.idxBus.pop(this.freeStack) : UNKNOWN;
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
            if (this.dataBus.occupied(this.values) === this.dataBus.length(this.values)) {
                this.dataBus.realloc(this.values);
                this.idxBus.realloc(this.idxNext);
            }
            idx = this.idxBus.occupied(this.idxNext);
            this.dataBus.push(this.values, value);
            this.idxBus.push(this.idxNext, UNKNOWN);
        } else {
            this.dataBus.set(this.values, idx, value);
            this.idxBus.set(this.idxNext, idx, UNKNOWN);
        }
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
        const length = this.idxBus.occupied(this.cursorStack);
        for (let i = 0; i < length; i++) {
            const cursor = this.idxBus.get(this.cursorStack, i);
            if (cursor === DISABLED) continue;
            if (cursor === idx) this.idxBus.set(this.cursorStack, i, newIdx);
        }
    }

    /**
 * A singly linked list backed by Balloc-managed memory.

 * @param {*}
 * @returns {*}
 */
    insertNext(value) {
        if (this.#cursor === UNKNOWN) {
            return this.#head === UNKNOWN ? this.insertTail(value): undefined;
        }
        const idx = this.#allocateNode(value);
        const next = this.idxBus.get(this.idxNext, this.#cursor);

        this.idxBus.set(this.idxNext, idx, next);
        this.idxBus.set(this.idxNext, this.#cursor, idx);

        if (this.#tail === this.#cursor) {
            this.#tail = idx;
        }

        return value;
    }

    /**
 * A singly linked list backed by Balloc-managed memory.

 * @param {*}
 * @returns {*}
 */
    insertTail(value) {
        const idx = this.#allocateNode(value);
        if (this.#head === UNKNOWN) {
            this.#head = this.#tail = idx;
        } else {
            this.idxBus.set(this.idxNext, this.#tail, idx);
            this.#tail = idx;
        }
        return value;
    }

    /**
 * A singly linked list backed by Balloc-managed memory.

 * @param {*}
 * @returns {*}
 */
    insertHead(value) {
        if (this.#head === UNKNOWN) {
            return this.insertTail(value);
        }
        const idx = this.#allocateNode(value);
        this.idxBus.set(this.idxNext, idx, this.#head);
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

        this.dataBus.set(this.values, this.#cursor, value);

        return true;
    }

    /**
 * A singly linked list backed by Balloc-managed memory.

 * @returns {*}
 */
    deleteNext() {
        if (this.#cursor === UNKNOWN || this.#cursor === this.#tail) {
            return undefined;
        }

        const idx = this.idxBus.get(this.idxNext, this.#cursor);
        const value = this.dataBus.get(this.values, idx);
        const next = this.idxBus.get(this.idxNext, idx);

        this.#updateCursors(idx, this.#cyclic && next === this.#tail ? this.#head : next);

        this.idxBus.set(this.idxNext, this.#cursor, next);

        // Atualiza a cauda independentemente de como o nó será liberado.
        if (this.#tail === idx) {
            this.#tail = this.#cursor;
        }

        if (idx === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
        } else {
            if (
                this.idxBus.occupied(this.freeStack) ===
                this.idxBus.length(this.freeStack)
            ) {
                this.idxBus.realloc(this.freeStack);
            }

            this.idxBus.push(this.freeStack, idx);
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
        const value = this.dataBus.get(this.values, idx);
        const next = this.idxBus.get(this.idxNext, idx);

        // Os cursores que apontavam para o nó removido passam para o sucessor.
        this.#updateCursors(idx, next);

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

        if (idx === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
        } else {
            if (
                this.idxBus.occupied(this.freeStack) ===
                this.idxBus.length(this.freeStack)
            ) {
                this.idxBus.realloc(this.freeStack);
            }

            this.idxBus.push(this.freeStack, idx);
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

    /**
 * A singly linked list backed by Balloc-managed memory.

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

        const idx = this.idxBus.get(this.idxNext, this.#cursor);
        return this.dataBus.get(this.values, idx);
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
        this.dataBus.free(this.values);
        this.idxBus.free(this.idxNext);
        this.idxBus.free(this.freeStack);
        this.idxBus.free(this.cursorStack);
        this.idxBus.free(this.cursorFreeStack);

                this.values = this.dataBus.alloc();
        this.idxNext = this.idxBus.alloc();
        this.freeStack = this.idxBus.alloc();
        this.cursorStack = this.idxBus.alloc();
        this.cursorFreeStack = this.idxBus.alloc();
        this.idxBus.push(this.cursorStack, UNKNOWN);
    }

    /**
 * Creates an independent cursor.

 * @returns {number}
 */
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

    /**
 * Disables an independent cursor and releases its identifier for reuse.

 * @param {number}
 * @returns {boolean}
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
 * Selects the cursor used by position-dependent operations.

 * @param {number}
 * @returns {boolean}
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
 * Creates an independent cursor at the same position as another cursor.

 * @param {number}
 * @returns {number | undefined}
 */
    cloneCursor(cursor) {
        const length = this.idxBus.occupied(this.cursorStack);
        if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return undefined;
        if (this.idxBus.get(this.cursorStack, cursor) === DISABLED) return undefined;

        const state = cursor === this.#cursorIdx ? this.#cursor : this.idxBus.get(this.cursorStack, cursor);
        const clone = this.createCursor();
        this.idxBus.set(this.cursorStack, clone, state);
        return clone;
    }


    /**
 * Serializes the list state into a CBOR-encoded binary buffer.

 * @param {{cursors?: boolean}} [options={cursors:false}] Define se as pilhas de cursores auxiliares devem ser incluídas na serialização.
 * @returns {Uint8Array}
 */
    dump(options = { cursors: false, }) {
        this.idxBus.set(this.cursorStack, this.#cursorIdx, this.#cursor);
        return encode({
            format: "LinkedList",
            version: 1,
            cyclic: this.#cyclic,
            type: this.dataBus.bucketSize,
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
                freeStack: this.idxBus.dump(this.freeStack),
                ...(options.cursors && {
                    cursorStack: this.idxBus.dump(this.cursorStack),
                    cursorFreeStack: this.idxBus.dump(this.cursorFreeStack)
                })
            }
        });
    }

    /**
 * Restores a list from a CBOR-encoded binary buffer.

 * @param {Buffer | Uint8Array}
 * @param {{cursors?: boolean}} [options={cursors:false}] Define se o estado de cursores exportado deve ser restaurado.
 * @param {Balloc}
 * @returns {LinkedList}
 * @throws {LinkedListDeserializationError}
 */
    static load(data, options = { cursors: false, }, memory) {
        return new LinkedList(LinkedList.#token, data, options, memory);
    }

    /**
 * Returns the value at the active cursor.

 * @returns {*}
 */
    get current() {
        return this.#cursor === UNKNOWN ? undefined : this.dataBus.get(this.values, this.#cursor);
    }

    /**
 * A singly linked list backed by Balloc-managed memory.

 * @returns {*}
 */
    get head() {
        return this.#head === UNKNOWN ? undefined : this.dataBus.get(this.values, this.#head);
    }

    /**
 * Returns the value stored at the tail node.

 * @returns {*}
 */
    get tail() {
        return this.#tail === UNKNOWN ? undefined : this.dataBus.get(this.values, this.#tail);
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
        return this.idxBus.occupied(this.idxNext) - this.idxBus.occupied(this.freeStack);
    }
}

export class LinkedListFactory {

    /**
 * Creates a new list or restores a serialized instance.

 * @param {number}
 * @param {string}
 * @param {number}
 */
    constructor(memSize = 128, bucketSize = "32u", metadataSize = 64) {
        this.memory = new Balloc(memSize, bucketSize);
    }

    /**
 * Creates a new linked list using the factory's shared memory manager.

 * @param {boolean}
 * @returns {LinkedList}
 */
    createLinkedList(cyclic = false) {
        return new LinkedList(cyclic, null, null, null, this.memory);
    }

    /**
 * Restores a linked list using the factory's shared memory manager.

 * @param {Buffer | Uint8Array}
 * @param {{cursors?: boolean}} [options={cursors:false}] Define se o estado dos cursores contidos no pacote deve ser recuperado.
 * @returns {LinkedList}
 * @throws {LinkedListDeserializationError}
 */
    loadLinkedList(data, options = { cursors: false, }) {
        return LinkedList.load(data, options, this.memory);
    }
}

/**
 * A singly linked list backed by Balloc-managed memory.
 */
export class LinkedListDeserializationError extends Error {
    /**
 * Creates a new list or restores a serialized instance.

 * @param {string}
 * @param {ErrorOptions}
 */
    constructor(message, options) {
        super(message, options);
    }
}
