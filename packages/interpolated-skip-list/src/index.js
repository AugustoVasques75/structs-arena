import Balloc from "balloc";

const DEFAULT_SEED = 0x9E3779B9;
const MAX_CAPACITY = 0x80000000;

/** Deterministic 32-bit Xorshift generator used to select node heights. */
class Xorshift32 {
    #state;

    /** @param {number} seed - Initial pseudo-random state. */
    constructor(seed) {
        this.#state = seed >>> 0 || 1;
    }

    /** @returns {number} The next unsigned 32-bit pseudo-random value. */
    next() {
        let x = this.#state;
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        this.#state = x >>> 0;
        return this.#state;
    }
}

/**
 * Ordered skip list for finite JavaScript numbers with optional callback-driven
 * interpolation for missing keys. Keys and links use Balloc-managed typed arrays;
 * values are stored separately in a null-prototype dictionary.
 */
export class InterpolatedSkipList {
    #memory;
    #keys;
    #heights;
    #links;
    #free;
    #values = Object.create(null);
    #callback;
    #random;
    #probability;
    #threshold;
    #maxLevel;
    #insertPath;
    #capacity;
    #nextSlot = 1;
    #size = 0;
    #level = 1;

    /**
     * Create an empty interpolated skip list.
     * @param {object} [options] - Construction options.
     * @param {Function} [options.callback] - Default callback used to resolve missing keys.
     * @param {number} [options.probability=0.25] - Probability used to promote a node to the next level.
     * @param {number} [options.seed=0x9E3779B9] - Seed for deterministic node-height generation.
     * @param {number} [options.capacity=16] - Initial node capacity.
     * @param {number} [options.maxLevel=16] - Maximum number of levels.
     * @throws {TypeError} If callback is provided and is not a function.
     * @throws {RangeError} If a numeric option is outside its supported range.
     */
    constructor({ callback, probability = 0.25, seed = DEFAULT_SEED, capacity = 16, maxLevel = 16 } = {}) {
        if (callback !== undefined && typeof callback !== "function") throw new TypeError("callback must be a function");
        if (!Number.isFinite(probability) || probability < 0 || probability > 1) throw new RangeError("probability must be between 0 and 1");
        if (!Number.isSafeInteger(seed)) throw new RangeError("seed must be a safe integer");
        if (!Number.isSafeInteger(capacity) || capacity < 2) throw new RangeError("capacity must be an integer greater than or equal to 2");
        if (!Number.isInteger(maxLevel) || maxLevel < 1 || maxLevel > 32) throw new RangeError("maxLevel must be an integer between 1 and 32");
        if (capacity * maxLevel >= MAX_CAPACITY) throw new RangeError("initial capacity exceeds Balloc limits");

        this.#callback = callback;
        this.#probability = probability;
        this.#threshold = probability * 0x100000000;
        this.#random = new Xorshift32(seed);
        this.#maxLevel = maxLevel;
        this.#insertPath = new Uint32Array(maxLevel);
        this.#capacity = capacity;
        this.#memory = new Balloc(MAX_CAPACITY);
        this.#keys = this.#memory.alloc(capacity, "64f");
        this.#heights = this.#memory.alloc(capacity, "8u");
        this.#links = this.#memory.alloc(capacity * maxLevel, "32u");
        this.#free = this.#memory.alloc(capacity, "32u");
        this.#memory.fillAll(this.#keys, 0);
        this.#memory.fillAll(this.#heights, 0);
        this.#memory.fillAll(this.#links, 0);
    }

    /** @returns {number} Number of keys currently stored. */
    get size() {
        return this.#size;
    }

    /** @returns {number} Number of active skip-list levels. */
    get height() {
        return this.#level;
    }

    /** @returns {number} Configured node-promotion probability. */
    get probability() {
        return this.#probability;
    }

    #validateKey(key) {
        if (typeof key !== "number" || !Number.isFinite(key)) throw new TypeError("key must be a finite Number");
    }

    #ensureCapacity(required) {
        while (required > this.#capacity) {
            const capacity = this.#capacity * 2;
            if (capacity * this.#maxLevel >= MAX_CAPACITY) throw new RangeError("Skip list capacity limit exceeded");
            const keys = this.#memory.pick(this.#keys);
            const heights = this.#memory.pick(this.#heights);
            const links = this.#memory.pick(this.#links);
            this.#memory.realloc(this.#keys, capacity);
            this.#memory.realloc(this.#heights, capacity);
            this.#memory.realloc(this.#links, capacity * this.#maxLevel);
            this.#memory.fillAll(this.#keys, 0);
            this.#memory.fillAll(this.#heights, 0);
            this.#memory.fillAll(this.#links, 0);
            this.#memory.put(this.#keys, keys);
            this.#memory.put(this.#heights, heights);
            this.#memory.put(this.#links, links);
            this.#capacity = capacity;
        }
    }

    #randomHeight() {
        let height = 1;
        while (height < this.#maxLevel && this.#random.next() < this.#threshold) height++;
        return height;
    }

    #findPath(key) {
        const path = new Uint32Array(this.#maxLevel);
        let candidate = 0;

        this.#memory.withView(this.#keys, this.#links, (keys, links) => {
            for (let level = this.#level - 1; level >= 0; level--) {
                let next = links[candidate * this.#maxLevel + level];
                while (next !== 0 && keys[next] < key) {
                    candidate = next;
                    next = links[candidate * this.#maxLevel + level];
                }
                path[level] = candidate;
            }
        });

        return path;
    }

    #findNode(key, path) {
        return this.#memory.get(this.#links, path[0] * this.#maxLevel);
    }

    /**
     * Insert a key/value pair or replace the value for an existing key.
     * @param {number} key - Finite numeric key.
     * @param {*} value - Value associated with the key.
     * @returns {this} This list, for chaining.
     * @throws {TypeError} If key is not a finite number.
     */
    insert(key, value) {
        this.#validateKey(key);
        const freeCount = this.#memory.occupied(this.#free);
        if (freeCount === 0) this.#ensureCapacity(this.#nextSlot + 1);

        this.#memory.withView(this.#keys, this.#heights, this.#links, (keys, heights, links) => {
            const path = this.#insertPath;
            let candidate = 0;

            for (let level = this.#level - 1; level >= 0; level--) {
                let next = links[candidate * this.#maxLevel + level];
                while (next !== 0 && keys[next] < key) {
                    candidate = next;
                    next = links[candidate * this.#maxLevel + level];
                }
                path[level] = candidate;
            }

            const existing = links[path[0] * this.#maxLevel];
            if (existing !== 0 && keys[existing] === key) {
                this.#values[String(key)] = value;
                return;
            }

            const slot = freeCount > 0 ? this.#memory.pop(this.#free) : this.#nextSlot++;
            const height = this.#randomHeight();
            if (height > this.#level) {
                for (let level = this.#level; level < height; level++) path[level] = 0;
                this.#level = height;
            }

            keys[slot] = key;
            heights[slot] = height;
            const base = slot * this.#maxLevel;

            for (let level = 0; level < height; level++) {
                const predecessorLink = path[level] * this.#maxLevel + level;
                links[base + level] = links[predecessorLink];
                links[predecessorLink] = slot;
            }

            this.#values[String(key)] = value;
            this.#size++;
        });

        return this;
    }

    /**
     * Insert or replace entries as a batch. Duplicate keys use the last value supplied.
     * @param {Iterable<[number, *]>} entries - Iterable of key/value pairs.
     * @returns {this} This list, for chaining.
     * @throws {TypeError} If entries is not iterable, an entry is malformed, or a key is invalid.
     */
    insertMany(entries) {
        if (entries == null || typeof entries[Symbol.iterator] !== "function") throw new TypeError("entries must be iterable");
        const batch = new Map();

        for (const entry of entries) {
            if (!Array.isArray(entry) || entry.length < 2) throw new TypeError("each entry must be a [key, value] pair");
            this.#validateKey(entry[0]);
            batch.set(entry[0], entry[1]);
        }

        let additions = 0;
        for (const key of batch.keys()) if (!this.has(key)) additions++;
        this.#ensureCapacity(this.#nextSlot + additions);
        const ordered = [...batch].sort((a, b) => a[0] - b[0]);

        this.#memory.withView(this.#keys, this.#heights, this.#links, (keys, heights, links) => {
            for (const [key, value] of ordered) {
                const path = new Uint32Array(this.#maxLevel);
                let candidate = 0;

                for (let level = this.#level - 1; level >= 0; level--) {
                    let next = links[candidate * this.#maxLevel + level];
                    while (next !== 0 && keys[next] < key) {
                        candidate = next;
                        next = links[candidate * this.#maxLevel + level];
                    }
                    path[level] = candidate;
                }

                const existing = links[path[0] * this.#maxLevel];
                if (existing !== 0 && keys[existing] === key) {
                    this.#values[String(key)] = value;
                    continue;
                }

                const slot = this.#memory.occupied(this.#free) > 0 ? this.#memory.pop(this.#free) : this.#nextSlot++;
                const height = this.#randomHeight();
                if (height > this.#level) {
                    for (let level = this.#level; level < height; level++) path[level] = 0;
                    this.#level = height;
                }

                keys[slot] = key;
                heights[slot] = height;
                const base = slot * this.#maxLevel;

                for (let level = 0; level < height; level++) {
                    const predecessorLink = path[level] * this.#maxLevel + level;
                    links[base + level] = links[predecessorLink];
                    links[predecessorLink] = slot;
                }

                this.#values[String(key)] = value;
                this.#size++;
            }
        });

        return this;
    }

    /**
     * Return a stored value or resolve a missing key through an interpolation callback.
     * @param {number} key - Finite numeric key.
     * @param {Function} [callback=this.#callback] - Callback receiving adjacent keys and values plus a consolidation function.
     * @returns {*} Stored or callback-produced value.
     * @throws {TypeError} If the key is invalid or no callback is available for a missing key.
     * @throws {RangeError} If a missing key has no predecessor or successor.
     */
    get(key, callback = this.#callback) {
        this.#validateKey(key);
        const path = this.#findPath(key);
        const node = this.#findNode(key, path);

        if (node !== 0 && this.#memory.get(this.#keys, node) === key) return this.#values[String(key)];
        if (this.#size < 2) throw new RangeError("Interpolation requires both predecessor and successor keys");
        if (typeof callback !== "function") throw new TypeError("A callback is required for missing keys");

        const predecessor = path[0];
        const successor = this.#memory.get(this.#links, predecessor * this.#maxLevel);
        if (predecessor === 0 || successor === 0) throw new RangeError("Interpolation requires both predecessor and successor keys");

        const indexA = this.#memory.get(this.#keys, predecessor);
        const indexB = this.#memory.get(this.#keys, successor);
        const valueA = this.#values[String(indexA)];
        const valueB = this.#values[String(indexB)];
        const consolidate = value => {
            this.insert(key, value);
            return value;
        };

        return callback(indexA, valueA, indexB, valueB, key, consolidate);
    }

    /** @param {number} key - Finite numeric key. @returns {boolean} Whether the key is stored. */
    has(key) {
        this.#validateKey(key);
        const path = this.#findPath(key);
        const node = this.#findNode(key, path);
        return node !== 0 && this.#memory.get(this.#keys, node) === key;
    }

    /** @param {number} key - Finite numeric key. @returns {boolean} Whether an entry was removed. */
    delete(key) {
        this.#validateKey(key);
        const path = this.#findPath(key);
        const node = this.#findNode(key, path);
        if (node === 0 || this.#memory.get(this.#keys, node) !== key) return false;

        const height = this.#memory.get(this.#heights, node);
        this.#memory.withView(this.#links, links => {
            const base = node * this.#maxLevel;
            for (let level = 0; level < height; level++) {
                const predecessorLink = path[level] * this.#maxLevel + level;
                links[predecessorLink] = links[base + level];
                links[base + level] = 0;
            }
        });

        this.#memory.set(this.#heights, node, 0);
        this.#memory.set(this.#keys, node, 0);
        this.#memory.push(this.#free, node) || this.#growFreeStackAndPush(node);
        delete this.#values[String(key)];
        this.#size--;

        while (this.#level > 1 && this.#memory.get(this.#links, this.#level - 1) === 0) this.#level--;
        return true;
    }

    #growFreeStackAndPush(node) {
        this.#memory.realloc(this.#free);
        this.#memory.push(this.#free, node);
    }

    /**
     * Remove the unique keys supplied by an iterable.
     * @param {Iterable<number>} keys - Keys to remove.
     * @returns {number} Number of entries removed.
     * @throws {TypeError} If keys is not iterable or contains an invalid key.
     */
    deleteMany(keys) {
        if (keys == null || typeof keys[Symbol.iterator] !== "function") throw new TypeError("keys must be iterable");
        const batch = [...new Set(keys)];
        for (const key of batch) this.#validateKey(key);
        const released = [];
        let removed = 0;

        this.#memory.withView(this.#keys, this.#heights, this.#links, (keyView, heights, links) => {
            for (const key of batch) {
                const path = new Uint32Array(this.#maxLevel);
                let candidate = 0;

                for (let level = this.#level - 1; level >= 0; level--) {
                    let next = links[candidate * this.#maxLevel + level];
                    while (next !== 0 && keyView[next] < key) {
                        candidate = next;
                        next = links[candidate * this.#maxLevel + level];
                    }
                    path[level] = candidate;
                }

                const node = links[path[0] * this.#maxLevel];
                if (node === 0 || keyView[node] !== key) continue;

                const height = heights[node];
                const base = node * this.#maxLevel;
                for (let level = 0; level < height; level++) {
                    const predecessorLink = path[level] * this.#maxLevel + level;
                    links[predecessorLink] = links[base + level];
                }
                links.fill(0, base, base + this.#maxLevel);
                heights[node] = 0;
                keyView[node] = 0;
                released.push(node);
                delete this.#values[String(key)];
                this.#size--;
                removed++;

                while (this.#level > 1 && links[this.#level - 1] === 0) this.#level--;
            }
        });

        for (const node of released) this.#memory.push(this.#free, node) || this.#growFreeStackAndPush(node);
        return removed;
    }

    /** Remove all entries and reset the list to its initial logical state. @returns {this} This list. */
    clear() {
        this.#memory.fillAll(this.#keys, 0);
        this.#memory.fillAll(this.#heights, 0);
        this.#memory.fillAll(this.#links, 0);
        this.#memory.clear(this.#free, 0);
        this.#values = Object.create(null);
        this.#nextSlot = 1;
        this.#size = 0;
        this.#level = 1;
        return this;
    }

    /** @yields {[number, *]} Stored key/value pairs in ascending key order. */
    *entries() {
        const entries = [];
        this.#memory.withView(this.#keys, this.#links, (keys, links) => {
            let node = links[0];
            while (node !== 0) {
                entries.push([keys[node], this.#values[String(keys[node])]]);
                node = links[node * this.#maxLevel];
            }
        });
        yield* entries;
    }

    /** @yields {number} Stored keys in ascending order. */
    *keys() {
        for (const [key] of this.entries()) yield key;
    }

    /** @yields {*} Values in ascending key order. */
    *values() {
        for (const [, value] of this.entries()) yield value;
    }

    /** @returns {IterableIterator<[number, *]>} An iterator over ordered key/value pairs. */
    [Symbol.iterator]() {
        return this.entries();
    }
}

export default InterpolatedSkipList;
