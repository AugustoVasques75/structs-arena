import Balloc from "balloc";

const UNKNOWN = 0xFFFFFFFF >>> 0;

export class SkipList {
    #probality;
    #count = 0;
    #maxHeight = 1;

    #dataBus;
    #keys;
    #values;
    #recycle;
    #levels;


    #updateMaxHeight() {
        this.#maxHeight = Math.max(1, Math.ceil(Math.log(Math.max(1, this.#count)) / Math.log(1 / this.#probality)));
    }

    #createNode(key, value, updates) {
        let level = 1;
        while (Xorshift32.next() / 0x100000000 < this.#probality) level++;
        level = Math.min(level, this.#maxHeight);

        let idx;

        if (this.#dataBus.occupied(this.#recycle) > 0) {
            idx = this.#dataBus.pop(this.#recycle);
        } else {
            idx = this.#dataBus.occupied(this.#values);

            if (idx >= this.#dataBus.length(this.#values)) {
                this.#dataBus.realloc(this.#values);
                this.#dataBus.realloc(this.#keys);
            }

            this.#dataBus.push(this.#values, UNKNOWN);
            this.#dataBus.push(this.#keys, UNKNOWN);
        }

        this.#dataBus.set(this.#keys, idx, key);
        this.#dataBus.set(this.#values, idx, value);

        while (level > this.#levels.length) {
            const lane = {
                next: this.#dataBus.alloc(),
                bottom: this.#dataBus.alloc(),
                idx: this.#dataBus.alloc(),
                recycle: this.#dataBus.alloc()
            };

            this.#levels.push(lane);

            this.#dataBus.push(lane.next, UNKNOWN);
            this.#dataBus.push(lane.bottom, 0);
            this.#dataBus.push(lane.idx, UNKNOWN);

            if (this.#dataBus.occupied(updates) >= this.#dataBus.length(updates)) {
                this.#dataBus.realloc(updates);
            }

            this.#dataBus.push(updates, 0);
        }

        let bottom = idx;

        for (let i = 0; i < level; i++) {
            const lane = this.#levels[i];
            const update = this.#dataBus.get(updates, i);
            const successor = this.#dataBus.get(lane.next, update);
            let newNode;

            if (this.#dataBus.occupied(lane.recycle) > 0) {
                newNode = this.#dataBus.pop(lane.recycle);
                this.#dataBus.set(lane.next, newNode, successor);
                this.#dataBus.set(lane.next, update, newNode);
                this.#dataBus.set(lane.bottom, newNode, bottom);
                this.#dataBus.set(lane.idx, newNode, idx);
            } else {
                newNode = this.#dataBus.occupied(lane.next);

                if (newNode >= this.#dataBus.length(lane.next)) {
                    this.#dataBus.realloc(lane.next);
                    this.#dataBus.realloc(lane.bottom);
                    this.#dataBus.realloc(lane.idx);
                }

                this.#dataBus.push(lane.next, successor);
                this.#dataBus.push(lane.bottom, bottom);
                this.#dataBus.push(lane.idx, idx);
                this.#dataBus.set(lane.next, update, newNode);
            }

            bottom = newNode;
        }
    }

    constructor(probality = 0.5) {
        if (!(probality > 0 && probality < 1)) {
            throw new RangeError("probality must be between 0 and 1");
        }

        this.#probality = probality;
        this.#dataBus = new Balloc(16, "32u");

        this.#keys = this.#dataBus.alloc();
        this.#values = this.#dataBus.alloc();
        this.#recycle = this.#dataBus.alloc();

        this.#levels = [{
            next: this.#dataBus.alloc(),
            bottom: this.#dataBus.alloc(),
            idx: this.#dataBus.alloc(),
            recycle: this.#dataBus.alloc()
        }];

        this.#dataBus.push(this.#levels[0].next, UNKNOWN);
        this.#dataBus.push(this.#levels[0].bottom, UNKNOWN);
        this.#dataBus.push(this.#levels[0].idx, UNKNOWN);
    }

    insert(key, value) {
        const updates = this.#dataBus.alloc(Math.max(this.#levels.length, 2));

        for (let i = 0; i < this.#levels.length; i++) {
            this.#dataBus.push(updates, 0);
        }

        let current = 0;

        for (let height = this.#levels.length - 1; height >= 0; height--) {
            while (true) {
                const next = this.#dataBus.get(this.#levels[height].next, current);
                if (next === UNKNOWN) break;

                const idx = this.#dataBus.get(this.#levels[height].idx, next);
                const k = this.#dataBus.get(this.#keys, idx);

                if (k === key) {
                    this.#dataBus.set(this.#values, idx, value);
                    this.#dataBus.free(updates);
                    return;
                }

                if (k >= key) break;
                current = next;
            }

            this.#dataBus.set(updates, height, current);

            if (height > 0) {
                current = this.#dataBus.get(this.#levels[height].bottom, current);
            }
        }

        this.#count++;
        this.#updateMaxHeight();

        this.#createNode(key, value, updates);
        this.#dataBus.free(updates);
    }

    get(key) {
        let current = 0;

        for (let height = this.#levels.length - 1; height >= 0; height--) {
            while (true) {
                const next = this.#dataBus.get(this.#levels[height].next, current);
                if (next === UNKNOWN) break;

                const idx = this.#dataBus.get(this.#levels[height].idx, next);
                const k = this.#dataBus.get(this.#keys, idx);

                if (k === key) return this.#dataBus.get(this.#values, idx);
                if (k > key) break;

                current = next;
            }

            if (height > 0) {
                current = this.#dataBus.get(this.#levels[height].bottom, current);
            }
        }
    }

    delete(key) {
        const updates = this.#dataBus.alloc(Math.max(this.#levels.length, 2));

        for (let i = 0; i < this.#levels.length; i++) {
            this.#dataBus.push(updates, 0);
        }

        let current = 0;
        let target = UNKNOWN;

        for (let height = this.#levels.length - 1; height >= 0; height--) {
            while (true) {
                const next = this.#dataBus.get(this.#levels[height].next, current);
                if (next === UNKNOWN) break;

                const idx = this.#dataBus.get(this.#levels[height].idx, next);
                const k = this.#dataBus.get(this.#keys, idx);

                if (k === key) {
                    target = idx;
                    break;
                }

                if (k > key) break;
                current = next;
            }

            this.#dataBus.set(updates, height, current);

            if (height > 0) {
                current = this.#dataBus.get(this.#levels[height].bottom, current);
            }
        }

        if (target === UNKNOWN) {
            this.#dataBus.free(updates);
            return false;
        }

        for (let height = 0; height < this.#levels.length; height++) {
            const lane = this.#levels[height];
            const predecessor = this.#dataBus.get(updates, height);
            const next = this.#dataBus.get(lane.next, predecessor);

            if (next === UNKNOWN || this.#dataBus.get(lane.idx, next) !== target) break;

            const successor = this.#dataBus.get(lane.next, next);
            this.#dataBus.set(lane.next, predecessor, successor);

            this.#dataBus.push(lane.recycle, next);
        }

        this.#dataBus.push(this.#recycle, target);
        this.#dataBus.set(this.#keys, target, UNKNOWN);
        this.#dataBus.set(this.#values, target, UNKNOWN);

        this.#count--;

        this.#dataBus.free(updates);
        return true;
    }

    has(key) {
        for (let height = this.#levels.length - 1; height >= 0; height--) {
            let current = 0;

            while (true) {
                const next = this.#dataBus.get(this.#levels[height].next, current);
                if (next === UNKNOWN) break;

                const idx = this.#dataBus.get(this.#levels[height].idx, next);
                const k = this.#dataBus.get(this.#keys, idx);

                if (k === key) return true;
                if (k < key) {
                    current = next;
                    continue;
                }
                break;
            }
        }

        return false;
    }

    *keys() {
        let current = this.#dataBus.get(this.#levels[0].next, 0);

        while (current !== UNKNOWN) {
            const idx = this.#dataBus.get(this.#levels[0].idx, current);
            yield this.#dataBus.get(this.#keys, idx);
            current = this.#dataBus.get(this.#levels[0].next, current);
        }
    }

    *values() {
        let current = this.#dataBus.get(this.#levels[0].next, 0);

        while (current !== UNKNOWN) {
            const idx = this.#dataBus.get(this.#levels[0].idx, current);
            yield this.#dataBus.get(this.#values, idx);
            current = this.#dataBus.get(this.#levels[0].next, current);
        }
    }

    *entries() {
        let current = this.#dataBus.get(this.#levels[0].next, 0);

        while (current !== UNKNOWN) {
            const idx = this.#dataBus.get(this.#levels[0].idx, current);
            yield [
                this.#dataBus.get(this.#keys, idx),
                this.#dataBus.get(this.#values, idx)
            ];
            current = this.#dataBus.get(this.#levels[0].next, current);
        }
    }

    [Symbol.iterator]() {
        return this.entries();
    }

    get size() {
        return this.#count;
    }
}

export class SkipListDeserializationError extends Error {
    constructor(message, options) {
        super(message, options);
        this.name = "SkipListDeserializationError";
    }
}

class Xorshift32 {
    static state;

    static {
        this.state = (Date.now() >>> 0) || 1;
    }

    static next() {
        let x = this.state;
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        this.state = x >>> 0;
        return this.state;
    }
}
