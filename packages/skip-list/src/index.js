import Balloc from "balloc";
import { encode, decode } from "cbor-x";


const UNKNOWN = 0xFFFFFFFF >>> 0;
const IS_HEAD = 0xFFFFFFFE >>> 0;


/**
 * An indexed skip list backed by a contiguous Balloc-managed arena.
 */
const KEY = 0 >>> 0;
const NEXT = 1 >>> 0;
const BOTTOM = 2 >>> 0;
const LANE = 3 >>> 0;

/**
 * An indexed skip list backed by a contiguous Balloc-managed arena.
 */
const STRIDE = 4;

/**
 * An indexed skip list backed by a contiguous Balloc-managed arena.
 */
const HEAD = 0;

/**
 * An indexed skip list backed by a contiguous Balloc-managed arena.

 * @private
 */
class Xorshift32 {
    state;

    /**
 * Creates a new list or restores a serialized instance.

 * @param {number}
 */
    constructor(seed = 0x9E3779B9) {
        this.state = seed >>> 0 || 1;
    }

    /**
 * Moves the active cursor to the next node.

 * @returns {number}
 */
    next() {
        let x = this.state;
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        return this.state = x >>> 0;
    }
}

/**
 * An indexed skip list backed by a contiguous Balloc-managed arena.

 * @example
 */
export class SkipList {
    #memory;
    #arena;
    #recycle;
    #values;

    #random;
    #probability;
    #threshold;

    #count = 0;       // Number of occupied slots in the arena.
    #lane0 = 0;      // HEAD offset for level 0.
    #size = 0;

    static #token = Symbol("SkipList");

    /**
 * Creates a new list or restores a serialized instance.

 * @param {number}
 * @param {number}
 * @param {number}
 * @throws {RangeError}
 * @throws {SkipListDeserializationError}
 */
    constructor(probability = 0.25, seed = 0x9E3779B9, size = 1024) {
        if (probability === SkipList.#token) {
            try {
                const pack = decode(seed);
                if (pack.format !== "SkipList") throw new TypeError(`Não é possivel ler a estrutura. Esperada SkipList, rebecida v${pack.format ?? "null"}.`);
                if (pack.version !== 2) throw new RangeError(`Invalid dump version. Expected v2, received v${pack.version ?? "null"}.`);
                this.#size = pack.size;
                this.#memory = new Balloc(0x80000000, "32u");
                this.#probability = pack.probability;
                this.#threshold = this.#probability * 0x100000000;
                this.#random = new Xorshift32(0x9E3779B9);
                this.#random.state = pack.state;
                this.#arena = this.#memory.load(pack.data.arena);
                this.#recycle = this.#memory.load(pack.data.recycle);
                this.#values = pack.data.values;
                this.#count = pack.count;
                this.#lane0 = pack.lane0;
            } catch (e) {
                throw new SkipListDeserializationError("Unable to deserialize the data package. See cause for details.", { cause: e });
            }
        } else {

            if (!Number.isFinite(probability) || probability < 0 || probability > 1) {
                throw new RangeError("Invalid key");
            }

            this.#size = size;
            this.#memory = new Balloc(0x80000000, "32u");
            this.#probability = probability;
            this.#threshold = probability * 0x100000000;
            this.#random = new Xorshift32(seed);

            this.#arena = this.#memory.alloc(size * 4);
            this.#memory.fillAll(this.#arena, 0);

            this.#recycle = this.#memory.alloc();

            this.#memory.withView(this.#arena, view => {
                view.set([
                    IS_HEAD,            //KEY
                    UNKNOWN,            //NEXT
                    UNKNOWN,            //BOTTOM
                    0                   //LANE
                ], HEAD);               // HEAD of the highest level (level 0).
            });
            this.#count = 1;             //1 slot ocupado pelo head
            this.#values = Object.create(null);
        }
    }

    /**
 * An indexed skip list backed by a contiguous Balloc-managed arena.

 * @returns {number}
 */
    get count() {
        return this.#count - this.#memory.occupied(this.#recycle);
    }

    /**
 * An indexed skip list backed by a contiguous Balloc-managed arena.

 * @returns {number}
 */
    get height() {
        return this.#memory.get(this.#arena, HEAD + LANE) + 1;
    }

    /**
 * An indexed skip list backed by a contiguous Balloc-managed arena.

 * @returns {number}
 */
    get probability() {
        return this.#probability;
    }

    /**
 * An indexed skip list backed by a contiguous Balloc-managed arena.

 * @private
 * @returns {number}
 */
    #randomHeight() {
        let height = 1;
        while (height <= this.height && this.#random.next() < this.#threshold) height++;
        return height;
    }

    /**
 * An indexed skip list backed by a contiguous Balloc-managed arena.

 * @private
 * @param {number}
 * @throws {Error}
 */
    #recyclePush(offset) {
        if (this.#memory.push(this.#recycle, offset)) return;

        this.#memory.realloc(this.#recycle);

        if (!this.#memory.push(this.#recycle, offset)) {
            throw new Error("Recycle buffer insertion failed after realloc");
        }
    }

    /**
 * Serializes the list state into a CBOR-encoded binary buffer.

 * @returns {Uint8Array}
 */
    dump() {
        return encode({
            format: "SkipList",
            version: 2,
            size: this.#size,
            count: this.#count,
            probability: this.#probability,
            state: this.#random.state,
            lane0: this.#lane0,
            data: {
                arena: this.#memory.dump(this.#arena),
                recycle: this.#memory.dump(this.#recycle),
                values: this.#values,
            }
        });
    }

    /**
 * Restores a list from a CBOR-encoded binary buffer.

 * @param {Buffer | Uint8Array}
 * @returns {SkipList}
 * @throws {SkipListDeserializationError}
 */
    static load(data) {
        return new SkipList(SkipList.#token, data);
    }

    /**
 * Inserts a value into the list.

 * @param {number}
 * @param {*}
 * @throws {RangeError}
 * @throws {Error}
 * @returns {void}
 */
    insert(key, value) {
        if (!Number.isInteger(key) || key < 0 || key >= IS_HEAD) {
            throw new RangeError("Invalid key");
        }

        const nodeheight = this.#randomHeight();
        const height = this.height;
        const headGrowth = Math.max(0, nodeheight - height);
        const growth = (headGrowth + nodeheight) * STRIDE;
        const required = this.#count * STRIDE + growth;
        const capacity = this.#memory.length(this.#arena);

        if (required > capacity) {
            this.#memory.realloc(this.#arena);
            this.#memory.fill(this.#arena, 0, capacity);
        }

        this.#memory.withView(this.#arena, view => {
            let cursor = HEAD;
            let next = UNKNOWN;
            let bottom = UNKNOWN;
            let lane = UNKNOWN;
            let offset = UNKNOWN;
            let upper = UNKNOWN;

            while (nodeheight > this.height) {
                next = view[cursor + NEXT];
                bottom = view[cursor + BOTTOM];
                lane = view[cursor + LANE];
                offset = STRIDE * this.#count;

                if (this.#memory.occupied(this.#recycle) > 0) {
                    offset = this.#memory.pop(this.#recycle);
                } else {
                    this.#count++;
                }

                view.copyWithin(offset, HEAD, HEAD + STRIDE);
                view.set([IS_HEAD, UNKNOWN, offset, lane + 1], 0);

                if (lane === 0) this.#lane0 = offset;
            }

            while (true) {
                next = view[cursor + NEXT];
                bottom = view[cursor + BOTTOM];
                lane = view[cursor + LANE];
                offset = STRIDE * this.#count;

                if (next !== UNKNOWN && view[next + KEY] < key) {
                    cursor = next;
                    continue;
                }

                if (nodeheight <= lane) {
                    cursor = bottom;
                    continue;
                }

                if (next !== UNKNOWN && view[next + KEY] === key) break;

                if (this.#memory.occupied(this.#recycle) > 0) {
                    offset = this.#memory.pop(this.#recycle);
                } else {
                    this.#count++;
                }

                if (offset + STRIDE > view.length) {
                    throw new Error(`Offset out of bounds: key=${key}, offset=${offset}, viewLength=${view.length}, count=${this.#count}`);
                }

                view[offset + KEY] = key;
                view[offset + NEXT] = view[cursor + NEXT];
                view[cursor + NEXT] = offset;
                view[offset + BOTTOM] = UNKNOWN;
                view[offset + LANE] = lane;

                if (upper !== UNKNOWN) {
                    const upperKey = view[upper + KEY];

                    if (upper + STRIDE > view.length || upperKey !== key) {
                        throw new Error(`Invalid upper: key=${key}, upper=${upper}, upperKey=${upperKey}, lane=${lane}, viewLength=${view.length}, count=${this.#count}`);
                    }

                    view[upper + BOTTOM] = offset;
                }

                upper = offset;

                if (lane === 0) break;

                cursor = bottom;
            }
        });

        this.#values[key] = value;
    }

    /**
 * An indexed skip list backed by a contiguous Balloc-managed arena.

 * @returns {void}
 * @throws {Error}
 */
    purge() {
        if (this.#memory.get(this.#arena, HEAD + NEXT) !== UNKNOWN) return;
        if (this.#memory.get(this.#arena, HEAD + LANE) === 0) return;

        this.#memory.withView(this.#arena, view => {
            let next = UNKNOWN;
            let bottom = UNKNOWN;
            let lane = UNKNOWN;
            let offset = UNKNOWN;

            while (true) {
                next = view[HEAD + NEXT];
                bottom = view[HEAD + BOTTOM];
                lane = view[HEAD + LANE];

                if (next !== UNKNOWN || lane === 0) return;
                if (bottom === UNKNOWN) throw new Error("Invalid HEAD chain");

                offset = STRIDE * (this.#count - 1);

                if (bottom === offset) {
                    this.#count--;
                } else {
                    this.#recyclePush(bottom);
                }

                view.copyWithin(HEAD, bottom, bottom + STRIDE);

                if (lane === 1) this.#lane0 = HEAD;
            }
        });
    }

    /**
 * Removes the node selected by the active cursor.

 * @param {number}
 * @throws {RangeError}
 * @returns {void}
 */
    delete(key) {
        if (!Number.isInteger(key) || key < 0 || key >= IS_HEAD) {
            throw new RangeError("Invalid key");
        }

        this.#memory.withView(this.#arena, view => {
            let cursor = HEAD;
            let k = UNKNOWN;
            let next = UNKNOWN;
            let bottom = UNKNOWN;
            let offset = UNKNOWN;             // Offset of the last node in the arena.
            while (true) {
                k = view[cursor + KEY];
                next = view[cursor + NEXT];
                bottom = view[cursor + BOTTOM];
                offset = STRIDE * (this.#count - 1);

                if (offset === HEAD) break;
                if (cursor === UNKNOWN) break;
                if (next === UNKNOWN || view[next + KEY] > key) {
                    cursor = bottom;
                    continue;
                }
                if (view[next + KEY] === key) {
                    view[cursor + NEXT] = view[next + NEXT];

                    if (offset === next) {
                        this.#count--;
                    } else {
                        this.#recyclePush(next);
                    }

                    cursor = bottom;
                    continue;
                }
                cursor = next;
            }

        });
        delete this.#values[key];
        this.purge();
        if (this.count === 1) {
            this.#count = 1;
            this.#memory.free(this.#recycle);
            this.#recycle = this.#memory.alloc();
        }
    }

    /**
 * Returns the value associated with the specified key.

 * @param {number}
 * @throws {RangeError}
 * @returns {*}
 */
    get(key) {
        if (!Number.isInteger(key) || key < 0 || key >= IS_HEAD) {
            throw new RangeError("Invalid key");
        }

        return this.#memory.withView(this.#arena, view => {
            let cursor = HEAD;
            let k = UNKNOWN;
            let next = UNKNOWN;
            let bottom = UNKNOWN;
            while (true) {
                k = view[cursor + KEY];
                next = view[cursor + NEXT];
                bottom = view[cursor + BOTTOM];

                if (k === key) return this.#values[key];
                if (cursor === UNKNOWN) return undefined;

                if (k === IS_HEAD) {
                    cursor = next === UNKNOWN ? bottom : next;
                    continue;
                }
                if (next === UNKNOWN || view[next + KEY] > key) {
                    cursor = bottom;
                    continue;
                }
                cursor = next;
            }
        });
    }

    /**
 * Checks whether the specified key exists.

 * @param {number}
 * @throws {RangeError}
 * @returns {boolean}
 */
    has(key) {
        if (!Number.isInteger(key) || key < 0 || key >= IS_HEAD) {
            throw new RangeError("Invalid key");
        }

        return this.#memory.withView(this.#arena, view => {
            let cursor = HEAD;
            let k = UNKNOWN;
            let next = UNKNOWN;
            let bottom = UNKNOWN;
            while (true) {
                k = view[cursor + KEY];
                next = view[cursor + NEXT];
                bottom = view[cursor + BOTTOM];

                if (k === key) return true;
                if (cursor === UNKNOWN) return false;

                if (k === IS_HEAD) {
                    cursor = next === UNKNOWN ? bottom : next;
                    continue;
                }
                if (next === UNKNOWN || view[next + KEY] > key) {
                    cursor = bottom;
                    continue;
                }
                cursor = next;
            }
        });
    }

    /**
 * Removes all nodes and reinitializes the list's internal storage.

 * @returns {void}
 */
    clear() {
        this.#memory.free(this.#arena);
        this.#memory.free(this.#recycle);
        this.#arena = this.#memory.alloc(this.#size * 4);
        this.#memory.fillAll(this.#arena, 0);
        this.#recycle = this.#memory.alloc();

        this.#memory.withView(this.#arena, view => {
            view.set([
                IS_HEAD,            //KEY
                UNKNOWN,            //NEXT
                UNKNOWN,            //BOTTOM
                0                   //HEIGHT
            ], HEAD);               // HEAD of the highest level (level 0).
        });
        this.#count = 1;             //1 slot ocupado pelo head
        this.#lane0 = 0;            // HEAD offset for level 0.
        this.#values = Object.create(null);
    }

    /**
 * An indexed skip list backed by a contiguous Balloc-managed arena.

 * @yields {[number, *]}
 */
    *entries() {
        let cursor = this.#lane0;
        let k = UNKNOWN;

        while (true) {
            cursor = this.#memory.get(this.#arena, cursor + NEXT);
            if (cursor === UNKNOWN) break;
            k = this.#memory.get(this.#arena, cursor + KEY);
            yield [k, this.#values[k]];

        }
    }

    /**
 * An indexed skip list backed by a contiguous Balloc-managed arena.

 * @yields {number}
 */
    *keys() {
        for (const [key] of this.entries()) yield key;
    }

    /**
 * An indexed skip list backed by a contiguous Balloc-managed arena.

 * @yields {*}
 */
    *values() {
        for (const [, value] of this.entries()) yield value;
    }

    /**
 * An indexed skip list backed by a contiguous Balloc-managed arena.

 * @returns {Iterator<[number, *]>}
 */
    [Symbol.iterator]() {
        return this.entries();
    }

}

/**
 * An indexed skip list backed by a contiguous Balloc-managed arena.
 */
export class SkipListDeserializationError extends Error {
    /**
 * Creates a new list or restores a serialized instance.

 * @param {string}
 * @param {ErrorOptions}
 */
    constructor(message, options) {
        super(message, options);
    }
}