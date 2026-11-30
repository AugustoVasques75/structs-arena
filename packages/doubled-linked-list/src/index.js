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
 * Creates a new list or restores a serialized instance.

 * @overload
 * @param {boolean}
 * @param {number}
 * @param {string}
 * @param {Balloc}
 * @param {Balloc}
 * @overload
 * @param {symbol}
 * @param {Uint8Array|Buffer}
 * @param {{cursors?: boolean}} [options={cursors:false}] Configurações de importação de estado dos cursores.
 * @param {Balloc}
 * @throws {DoubledLinkedListDeserializationError}
 */
    constructor(arg1, arg2, arg3, arg4, arg5) {
        if (arg1 === DoubledLinkedList.#token) {
            try {
                const pack = decode(arg2);
                if (pack.format !== "DoubledLinkedList") throw new TypeError(`Não é possivel ler a estrutura. Esperada LinkedList, rebecida v${pack.format ?? "null"}.`);
                if (pack.version !== 1) throw new RangeError(`Versão de dump inválido. Esperada v1, rebecida v${pack.version ?? "null"}.`);

                this.#cyclic = pack.cyclic;
                this.#head = pack.head;
                this.#tail = pack.tail;

                const cursors = !pack.cursors ? false : arg3?.cursors ?? false;

                this.#cursor = cursors ? pack.cursor : UNKNOWN;
                this.#cursorIdx = cursors ? pack.cursorIdx : 0;

                this.dataBus = arg4 ?? new Balloc();
                this.values = this.dataBus.load(pack.data.values);

                this.idxBus = new Balloc();
                this.idxNext = this.idxBus.load(pack.indexes.idxNext);
                this.idxPrevious = this.idxBus.load(pack.indexes.idxPrevious);
                this.freeStack = this.idxBus.load(pack.indexes.freeStack);
                this.cursorStack = cursors ? this.idxBus.load(pack.indexes.cursorStack) : this.idxBus.alloc();
                this.cursorFreeStack = cursors ? this.idxBus.load(pack.indexes.cursorFreeStack) : this.idxBus.alloc();
                if (!cursors) this.idxBus.push(this.cursorStack, UNKNOWN);
            } catch (e) {
                throw new DoubledLinkedListDeserializationError("Erro ao desserializar o pacote de dados. Mais informações em `cause`.", {
                    cause: e
                })
            }
        } else {
            this.dataBus = arg5 ?? (arg4 instanceof Balloc ? arg4 : null) ?? new Balloc(arg2 ?? 0x80000000, arg3 ?? "32u");
            this.idxBus = new Balloc(this.dataBus.maxSize, "32u");

            this.#cyclic = arg1 ?? false;

            const initialCapacity = Math.min(16, this.dataBus.maxSize - 1);

            this.values = this.dataBus.alloc(initialCapacity);
            this.idxPrevious = this.idxBus.alloc(initialCapacity);
            this.idxNext = this.idxBus.alloc(initialCapacity);
            this.freeStack = this.idxBus.alloc(initialCapacity);
            this.cursorStack = this.idxBus.alloc(initialCapacity);
            this.cursorFreeStack = this.idxBus.alloc(initialCapacity);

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
 * A doubly linked list backed by Balloc-managed memory.

 * @private
 * @param {*}
 * @returns {number}
 */
    /**
 * Releases a node index and makes the slot available for reuse.

 * @private
 * @param {number}
 */
    #releaseNode(idx) {
        if (idx !== this.idxBus.occupied(this.idxNext) - 1) {
            if (this.idxBus.occupied(this.freeStack) === this.idxBus.length(this.freeStack)) this.idxBus.realloc(this.freeStack);
            this.idxBus.push(this.freeStack, idx);
            return;
        }

        this.dataBus.pop(this.values);
        this.idxBus.pop(this.idxNext);
        this.idxBus.pop(this.idxPrevious);

        while (this.idxBus.occupied(this.idxNext) > 0) {
            const lastIdx = this.idxBus.occupied(this.idxNext) - 1;
            const freeCount = this.idxBus.occupied(this.freeStack);
            let freePosition = -1;

            for (let i = freeCount - 1; i >= 0; i--) {
                if (this.idxBus.get(this.freeStack, i) === lastIdx) {
                    freePosition = i;
                    break;
                }
            }

            if (freePosition === -1) break;
            if (freePosition !== freeCount - 1) this.idxBus.set(this.freeStack, freePosition, this.idxBus.get(this.freeStack, freeCount - 1));
            this.idxBus.pop(this.freeStack);
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
            this.idxBus.pop(this.idxPrevious);
        }
    }

    #allocateNode(value) {
        let idx = this.#recycleNode();

        if (idx === UNKNOWN) {
            if (this.dataBus.isFull(this.values)) {
                const oldCapacity = this.dataBus.length(this.values);
                const newCapacity = Math.min(oldCapacity * 2, this.dataBus.maxSize - 1);

                if (newCapacity <= oldCapacity) throw new RangeError("DoubledLinkedList capacity exceeded");

                this.dataBus.realloc(this.values, newCapacity);
                this.idxBus.realloc(this.idxPrevious, newCapacity);
                this.idxBus.realloc(this.idxNext, newCapacity);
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
 * Inserts a value immediately after the active cursor.

 * @param {*}
 * @returns {*|undefined}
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
 * Inserts a value immediately before the active cursor.

 * @param {*}
 * @returns {*|undefined}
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
 * A doubly linked list backed by Balloc-managed memory.

 * @param {*}
 * @returns {*}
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
 * A doubly linked list backed by Balloc-managed memory.

 * @param {*}
 * @returns {*}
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
 * Removes the node selected by the active cursor.

 * @param {boolean}
 * @returns {*|undefined}
 */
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

        this.#releaseNode(oldNode);

        return value;
    }

    /**
 * Removes the node immediately before the active cursor.

 * @param {boolean}
 * @returns {*|undefined}
 */
    deleteBefore(forward = true) {
        if (this.#cursor === UNKNOWN) return undefined;

        const oldNode = this.idxBus.get(this.idxPrevious, this.#cursor);
        if (oldNode === UNKNOWN) return undefined;
        if (oldNode === this.#head) return this.deleteHead(forward);

        const nextNode = this.#cursor;
        const previousNode = this.idxBus.get(this.idxPrevious, oldNode);
        const value = this.dataBus.get(this.values, oldNode);

        this.idxBus.set(this.idxNext, previousNode, nextNode);
        this.idxBus.set(this.idxPrevious, nextNode, previousNode);

        //if (oldNode == this.#cursor) this.#cursor = forward ? nextNode : previousNode;
        this.#updateCursors(oldNode, forward ? nextNode : previousNode);

        this.#releaseNode(oldNode);

        return value;
    }

    /**
 * Removes the node immediately after the active cursor.

 * @param {boolean}
 * @returns {*|undefined}
 */
    deleteAfter(forward = true) {
        if (this.#cursor === UNKNOWN) return undefined;

        const oldNode = this.idxBus.get(this.idxNext, this.#cursor);
        if (oldNode === UNKNOWN) return undefined;
        if (oldNode === this.#tail) return this.deleteTail(forward);

        const nextNode = this.idxBus.get(this.idxNext, oldNode);
        const previousNode = this.#cursor;
        const value = this.dataBus.get(this.values, oldNode);

        this.idxBus.set(this.idxNext, previousNode, nextNode);
        this.idxBus.set(this.idxPrevious, nextNode, previousNode);

        //if (oldNode == this.#cursor) this.#cursor = forward ? nextNode : previousNode
        this.#updateCursors(oldNode, forward ? nextNode : previousNode);

        this.#releaseNode(oldNode);

        return value;

    }


    /**
 * Removes the head node.

 * @param {boolean}
 * @returns {*|undefined}
 */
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
            this.#tail = UNKNOWN;
        } else {
            nextNode = this.idxBus.get(this.idxNext, oldNode);
            this.idxBus.set(this.idxPrevious, nextNode, UNKNOWN);
        }

        this.#head = nextNode;
        if (this.#cursor === oldNode) this.#cursor = forward ? nextNode : previousNode;
        this.#updateCursors(oldNode, forward ? nextNode : previousNode);

        this.#releaseNode(oldNode);

        return value;
    }


    /**
 * Removes the tail node.

 * @param {boolean}
 * @returns {*|undefined}
 */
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
            this.#head = UNKNOWN;
        } else {
            previousNode = this.idxBus.get(this.idxPrevious, oldNode);
            this.idxBus.set(this.idxNext, previousNode, nextNode);
        }

        this.#tail = previousNode;
        if (this.#cursor === oldNode) this.#cursor = forward ? previousNode : nextNode;
        this.#updateCursors(oldNode, forward ? previousNode : nextNode);

        this.#releaseNode(oldNode);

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
 * Moves the active cursor to the previous node.

 * @returns {boolean}
 */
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
                if (this.#cursor === this.#head) {
                    return false;
                } else {
                    this.#cursor = this.idxBus.get(this.idxPrevious, this.#cursor);
                }
            }
        }

        return true;
    }


    /**
 * Reads the value after the active cursor without moving it.

 * @returns {*|undefined}
 */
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

    /**
 * Reads the value before the active cursor without moving it.

 * @returns {*|undefined}
 */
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
        this.idxBus.free(this.idxPrevious);
        this.idxBus.free(this.freeStack);
        this.idxBus.free(this.cursorStack);
        this.idxBus.free(this.cursorFreeStack);

        const initialCapacity = Math.min(16, this.dataBus.maxSize - 1);

        this.values = this.dataBus.alloc(initialCapacity);

        this.idxNext = this.idxBus.alloc(initialCapacity);
        this.idxPrevious = this.idxBus.alloc(initialCapacity);
        this.freeStack = this.idxBus.alloc(initialCapacity);
        this.cursorStack = this.idxBus.alloc(initialCapacity);
        this.cursorFreeStack = this.idxBus.alloc(initialCapacity);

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
 * @returns {number|undefined}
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

 * @param {{cursors?: boolean}} [options={cursors:false}] Opções de exportação; se cursors for true, inclui a pilha e o estado dos cursores secundários.
 * @returns {Uint8Array}
 */
    dump(options = { cursors: false, }) {
        this.idxBus.set(this.cursorStack, this.#cursorIdx, this.#cursor);
        return encode({
            format: "DoubledLinkedList",
            version: 1,
            cyclic: this.#cyclic,
            type: this.dataBus.bucketSize ?? "32u",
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

    /**
 * Restores a list from a CBOR-encoded binary buffer.

 * @param {Uint8Array|Buffer}
 * @param {{cursors?: boolean}} [options={cursors:false}] Opções de importação dos cursores.
 * @param {Balloc}
 * @returns {DoubledLinkedList}
 * @throws {TypeError}
 */
    static load(data, options = { cursors: false, }, memory) {
        return new DoubledLinkedList(DoubledLinkedList.#token, data, options, memory);
    }


    /**
 * Returns the value at the active cursor.

 * @returns {*|undefined}
 */
    get current() {
        return this.#cursor === UNKNOWN ? undefined : this.dataBus.get(this.values, this.#cursor);
    }

    /**
 * Returns the value stored at the tail node.

 * @returns {*|undefined}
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

export class DoubledLinkedListFactory {
    /**
 * Creates a new list or restores a serialized instance.

 * @param {number}
 * @param {string}
 */
    constructor(memSize = 128, bucketSize = "32u") {
        if (!Number.isSafeInteger(memSize) || memSize < 3 || memSize > 0x80000000) {
            throw new RangeError("memSize deve ser um inteiro entre 3 e 0x80000000.");
        }

        this.memory = new Balloc(memSize, bucketSize);
    }

    /**
 * Creates a new doubly linked list using the factory's shared memory manager.

 * @param {boolean}
 * @returns {DoubledLinkedList}
 */
    createDoubledLinkedList(cyclic = false) {
        return new DoubledLinkedList(cyclic, null, null, this.memory);
    }

    /**
 * Restores a doubly linked list using the factory's shared memory manager.

 * @param {Uint8Array|Buffer}
 * @param {{cursors?: boolean}} [options={cursors:false}]
 * @returns {DoubledLinkedList}
 */
    loadDoubledLinkedList(data, options = { cursors: false }) {
        return DoubledLinkedList.load(data, options, this.memory);
    }
}

/**
 * A doubly linked list backed by Balloc-managed memory.
 */
export class DoubledLinkedListDeserializationError extends Error {
    /**
 * Creates a new list or restores a serialized instance.

 * @param {string}
 * @param {ErrorOptions}
 */
    constructor(message, options) {
        super(message, options);
        this.name = "DoubledLinkedListDeserializationError";
    }
}