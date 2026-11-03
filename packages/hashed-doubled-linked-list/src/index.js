
import Balloc from "balloc";
import { decode, encode } from "cbor-x";

const UNKNOWN = 0xFFFFFFFF >>> 0;
const DISABLED = 0xFFFFFFFE >>> 0;

export class HashedDoubledLinkedList {
    #cyclic = false;
    #head = UNKNOWN;
    #tail = UNKNOWN;
    #cursor = UNKNOWN;
    #cursorIdx = 0;

    static #token = Symbol("HashedDoubledLinkedList");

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

    #recycleNode() {
        return this.idxBus.occupied(this.freeStack) > 0
            ? this.idxBus.pop(this.freeStack)
            : UNKNOWN;
    }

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

        this.dataBus[this.idxBus.get(this.values, this.#cursor)] = value;
        return true;
    }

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

    reset() {
        this.#cursor = UNKNOWN;
    }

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

    static load(data, options = { cursors: false }, memory) {
        return new HashedDoubledLinkedList(
            HashedDoubledLinkedList.#token,
            data,
            options,
            memory
        );
    }

    get current() {
        return this.#cursor === UNKNOWN
            ? undefined
            : this.dataBus[this.idxBus.get(this.values, this.#cursor)];
    }

    get tail() {
        return this.#tail === UNKNOWN
            ? undefined
            : this.dataBus[this.idxBus.get(this.values, this.#tail)];
    }

    get isCyclic() {
        return this.#cyclic;
    }

    get length() {
        return this.idxBus.occupied(this.idxNext) - this.idxBus.occupied(this.freeStack);
    }
}

export class HashedDoubledLinkedListFactory {
    constructor(memSize = 128, bucketSize = "32u", metadataSize = 64) {
        for (const [name, value] of Object.entries({ memSize, metadataSize })) {
            if (!Number.isSafeInteger(value) || value < (name === "metadataSize" ? 16 : 2) || value > 0x80000000) {
                throw new RangeError(`${name} deve ser um inteiro válido dentro da faixa permitida.`);
            }
        }

        this.memory = new Balloc(memSize, bucketSize, metadataSize);
    }

    createHashedDoubledLinkedList(cyclic = false) {
        return new HashedDoubledLinkedList(cyclic, null, null, null, this.memory);
    }

    loadHashedDoubledLinkedList(data, options = { cursors: false }) {
        return HashedDoubledLinkedList.load(data, options, this.memory);
    }
}

export class HashedDoubledLinkedListDeserializationError extends Error {
    constructor(message, options) {
        super(message, options);
        this.name = "HashedDoubledLinkedListDeserializationError";
    }
}
