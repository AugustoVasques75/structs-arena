import Balloc from "balloc";


const UNKNOWN = 0xFFFFFFFF >>> 0;
const IS_HEAD = 0xFFFFFFFE >>> 0;


/**
 * Layout dos nós:
 * 
 *   ____________________________
 *  | KEY | NEXT | BOTTOM | LANE |
 *   ‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾
 */
const KEY = 0 >>> 0;
const NEXT = 1 >>> 0;
const BOTTOM = 2 >>> 0;
const LANE = 3 >>> 0;

const STRIDE = 4;    //Tamanho de cada nó.

const HEAD = 0;    //O primeiro bloco(0) sempre será o HEAD do nível mais elevado.

class Xorshift32 {
    #state;

    constructor(seed = 0x9E3779B9) {
        this.#state = seed >>> 0 || 1;
    }

    next() {
        let x = this.#state;
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        return this.#state = x >>> 0;
    }
}

export class SkipList {
    #memory;
    #arena;
    #recycle;
    #values;

    #random;
    #probability;
    #threshold;

    #count = 0;       //Número de slots ocupados na arena.
    #lane0 = 0;      //Offset do HEAD do nível 0.
    #size = 0;


    constructor(probability = 0.25, seed = 0x9E3779B9, size = 1024) {
        if (!Number.isFinite(probability) || probability < 0 || probability > 1) {
            throw new RangeError("Invalid key");
        }

        this.#size = size;
        this.#memory = new Balloc(size, "32u");
        this.#probability = probability;
        this.#threshold = probability * 0x100000000;
        this.#random = new Xorshift32(seed);

        this.#arena = this.#memory.alloc(size);
        this.#memory.fillAll(this.#arena, 0);

        this.#recycle = this.#memory.alloc();

        this.#memory.withView(this.#arena, view => {
            view.set([
                IS_HEAD,            //KEY
                UNKNOWN,            //NEXT
                UNKNOWN,            //BOTTOM
                0                   //LANE
            ], HEAD);               //head do nível mais elevado(0)
        });
        this.#count = 1;             //1 slot ocupado pelo head
        this.#values = Object.create(null);

    }

    get count() {
        return this.#count;
    }

    get height() {
        return this.#memory.get(this.#arena, HEAD + LANE) + 1;
    }

    get probability() {
        return this.#probability;
    }



    #randomHeight() {
        let height = 1;

        while (height <= this.height && this.#random.next() < this.#threshold) {
            height++;
        }

        return height;
    }

    insert(key, value) {
        if (!Number.isInteger(key) || key < 0 || key >= IS_HEAD) {
            throw new RangeError("Invalid key");
        }

        const nodeheight = this.#randomHeight();
        const growth = (Math.floor(nodeheight - this.height) + nodeheight) * STRIDE;

        if (this.#count * STRIDE + growth > this.#memory.length(this.#arena)) {
            this.#memory.realloc(this.#arena);
            this.#memory.fill(this.#arena, 0, this.#count * STRIDE, null);
        }

        this.#memory.withView(this.#arena, view => {
            let cursor = HEAD;
            let k = UNKNOWN;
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
                    offset = this.#memory.pop(offset);                    
                } else {
                    this.#count++;
                }
                view.copyWithin(offset, HEAD, HEAD + STRIDE);
                view.set([IS_HEAD, UNKNOWN, offset, lane + 1], 0);
                if (lane === 0) this.#lane0 = offset;
            }

            while (true) {
                k = view[cursor + KEY];
                next = view[cursor + NEXT];
                bottom = view[cursor + BOTTOM];
                lane = view[cursor + LANE];
                offset = STRIDE * this.#count;

                if (next !== UNKNOWN && view[next + KEY] < key) {
                    cursor = next;
                    continue;
                }

                if (nodeheight <  lane) {
                    cursor = bottom;
                    continue;
                }

                if (view[next + KEY] === key) {
                    break;
                }

                if (this.#memory.occupied(this.#recycle) > 0) {
                    offset = this.#memory.pop(offset);                    
                } else {
                    this.#count++;
                }

                if (upper !== UNKNOWN) {
                    view[upper + BOTTOM] = offset;
                }

                view[offset + KEY] = key;
                view[offset + NEXT] = view[cursor + NEXT];
                view[cursor + NEXT] = offset;
                view[offset + BOTTOM] = UNKNOWN;
                view[offset + LANE] = view[cursor + LANE];

                upper = offset;

                if (lane === 0) break;

                cursor = bottom;
            }
        });

        this.#values[key] = value;
    }

    purge() {
        if (this.#memory.get(this.#arena, HEAD + NEXT) !== UNKNOWN) return;
        if (this.#memory.get(this.#arena, HEAD + LANE) === 0) return;
        this.#memory.withView(this.#arena, view => {
            let cursor = HEAD;
            let next = UNKNOWN;
            let bottom = UNKNOWN;
            let lane = UNKNOWN;
            let offset = UNKNOWN;             //Offset do último nó na arena.
            while (true) {
                next = view[cursor + NEXT];
                bottom = view[cursor + BOTTOM];
                lane = view[cursor + LANE];
                offset = STRIDE * (this.#count - 1);
                if (next !== UNKNOWN) return;
                if (lane === 0) return;
                if (offset === bottom) {
                    this.#count--;
                } else {
                    this.#memory.push(offset);
                }
                view.copyWithin(HEAD, offset, offset + STRIDE);
                if (lane === 0) this.#lane0 = HEAD;
            }
        });
    }

    delete(key) {
        if (!Number.isInteger(key) || key < 0 || key >= IS_HEAD) {
            throw new RangeError("Invalid key");
        }

        this.#memory.withView(this.#arena, view => {
            let cursor = HEAD;
            let k = UNKNOWN;
            let next = UNKNOWN;
            let bottom = UNKNOWN;
            let offset = UNKNOWN;             //Offset do último nó na arena.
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
                    if (offset === cursor) {
                        this.#count--;
                    } else {
                        this.#memory.push(offset);
                    }
                    cursor = bottom;
                    continue;
                }
                cursor = next;
            }

        });
        delete this.#values[key];
        this.purge();
    }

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

    clear() {
        this.#memory.free(this.#arena);
        this.#memory.free(this.#recycle);
        this.#memory.gc();
        this.#arena = this.#memory.alloc(this.#size);
        this.#memory.fillAll(this.#arena, 0);
        this.#recycle = this.#memory.alloc();

        this.#memory.withView(this.#arena, view => {
            view.set([
                IS_HEAD,            //KEY
                UNKNOWN,            //NEXT
                UNKNOWN,            //BOTTOM
                0                   //HEIGHT
            ], HEAD);               //head do nível mais elevado(0)
        });
        this.#count = 1;             //1 slot ocupado pelo head
        this.#lane0 = 0;            //Offset do HEAD do nível 0.
        this.#values = Object.create(null);
    }

    *entries() {
        let cursor = this.#lane0;
        let k = UNKNOWN;

        while (true) {
            cursor = this.#memory.get(this.#arena, cursor + NEXT);
            if (cursor === UNKNOWN) break;
            k = this.#memory.get(this.#arena, cursor + KEY)
            yield [k, this.#values[k]];

        }
    }

    *keys() {
        for (const [key] of this.entries()) yield key;
    }

    *values() {
        for (const [, value] of this.entries()) yield value;
    }

    [Symbol.iterator]() {
        return this.entries();
    }



}