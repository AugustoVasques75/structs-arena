import { SkipList } from "../src/index"

import { describe, it, expect, beforeEach } from "vitest";

class Random {
    #state;

    constructor(seed) {
        this.#state = seed >>> 0 || 1;
    }

    next() {
        let x = this.#state;
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        return this.#state = x >>> 0;
    }

    int(max) {
        return this.next() % max;
    }
}

class ReferenceModel {
    #map = new Map();

    get count() {
        return this.#map.size;
    }

    insert(key, value) {
        const exists = this.#map.has(key);
        this.#map.set(key, value);
        return !exists;
    }

    get(key) {
        return this.#map.get(key);
    }

    has(key) {
        return this.#map.has(key);
    }

    delete(key) {
        return this.#map.delete(key);
    }

    clear() {
        this.#map.clear();
    }

    entries() {
        return [...this.#map.entries()].sort((a, b) => a[0] - b[0]);
    }

    keys() {
        return this.entries().map(([key]) => key);
    }

    values() {
        return this.entries().map(([, value]) => value);
    }
}


describe("SkipList", () => {
    let list;

    beforeEach(() => {
        list = new SkipList(0.25, 12345, 4096);
    });

    describe("constructor", () => {
        it("should initialize an empty list", () => {
            expect(list.count).toBe(1);
            expect(list.height).toBe(1);
            expect([...list.entries()]).toEqual([]);
        });

        it("should reject invalid probability", () => {
            expect(() => new SkipList(-0.1)).toThrow(RangeError);
            expect(() => new SkipList(1.1)).toThrow(RangeError);
            expect(() => new SkipList(NaN)).toThrow(RangeError);
            expect(() => new SkipList(Infinity)).toThrow(RangeError);
        });

        it("should reject invalid arena size", () => {
            expect(() => new SkipList(0.25, 1, 0)).toThrow(RangeError);
            expect(() => new SkipList(0.25, 1, 7)).toThrow(RangeError);
        });
    });

    describe("insert()", () => {
        it("should insert a new key", () => {
            expect(list.insert(10, "A")).toBe(true);
            expect(list.get(10)).toBe("A");
            expect(list.has(10)).toBe(true);
        });

        it("should update an existing key", () => {
            list.insert(10, "A");

            expect(list.insert(10, "B")).toBe(false);
            expect(list.get(10)).toBe("B");
        });

        it("should support undefined as a value", () => {
            list.insert(10, undefined);

            expect(list.has(10)).toBe(true);
            expect(list.get(10)).toBeUndefined();
        });

        it("should support boundary keys", () => {
            list.insert(0, "first");
            list.insert(0xFFFFFFFD, "last");

            expect(list.get(0)).toBe("first");
            expect(list.get(0xFFFFFFFD)).toBe("last");
        });

        it("should reject invalid keys", () => {
            for (const key of [-1, 1.5, NaN, Infinity, 0xFFFFFFFE, 0xFFFFFFFF]) {
                expect(() => list.insert(key, "value")).toThrow(RangeError);
            }
        });
    });

    describe("get() and has()", () => {
        it("should find existing keys", () => {
            list.insert(10, "A");
            list.insert(20, "B");
            list.insert(30, "C");

            expect(list.get(10)).toBe("A");
            expect(list.get(20)).toBe("B");
            expect(list.get(30)).toBe("C");

            expect(list.has(10)).toBe(true);
            expect(list.has(20)).toBe(true);
            expect(list.has(30)).toBe(true);
        });

        it("should return undefined for missing keys", () => {
            list.insert(10, "A");
            list.insert(30, "C");

            expect(list.get(20)).toBeUndefined();
            expect(list.has(20)).toBe(false);
        });

        it("should work with keys outside insertion order", () => {
            for (const key of [50, 10, 40, 20, 30]) {
                list.insert(key, key);
            }

            for (let key = 10; key <= 50; key += 10) {
                expect(list.get(key)).toBe(key);
            }
        });
    });

    describe("delete()", () => {
        it("should remove an existing key", () => {
            list.insert(10, "A");

            expect(list.delete(10)).toBe(true);
            expect(list.has(10)).toBe(false);
            expect(list.get(10)).toBeUndefined();
        });

        it("should return false for missing keys", () => {
            expect(list.delete(10)).toBe(false);
        });

        it("should remove all keys", () => {
            for (let i = 0; i < 100; i++) {
                list.insert(i, i);
            }

            for (let i = 0; i < 100; i++) {
                expect(list.delete(i)).toBe(true);
            }

            expect([...list.entries()]).toEqual([]);
            expect(list.count).toBe(1);
            expect(list.height).toBe(1);
        });

        it("should preserve remaining keys after deletion", () => {
            for (let i = 0; i < 100; i++) {
                list.insert(i, i);
            }

            for (let i = 0; i < 100; i += 2) {
                list.delete(i);
            }

            for (let i = 0; i < 100; i++) {
                expect(list.has(i)).toBe(i % 2 !== 0);
            }
        });

        it("should allow reinsertion after deletion", () => {
            list.insert(10, "A");
            list.delete(10);

            expect(list.insert(10, "B")).toBe(true);
            expect(list.get(10)).toBe("B");
        });
    });

    describe("clear()", () => {
        it("should reset the list", () => {
            for (let i = 0; i < 100; i++) {
                list.insert(i, i);
            }

            list.clear();

            expect(list.count).toBe(1);
            expect(list.height).toBe(1);
            expect([...list.entries()]).toEqual([]);
        });

        it("should allow insertion after clear", () => {
            list.insert(10, "A");
            list.clear();

            list.insert(20, "B");

            expect(list.get(10)).toBeUndefined();
            expect(list.get(20)).toBe("B");
        });
    });

    describe("iteration", () => {
        beforeEach(() => {
            for (const key of [50, 10, 40, 20, 30]) {
                list.insert(key, `value-${key}`);
            }
        });

        it("should return sorted entries", () => {
            expect([...list.entries()]).toEqual([
                [10, "value-10"],
                [20, "value-20"],
                [30, "value-30"],
                [40, "value-40"],
                [50, "value-50"]
            ]);
        });

        it("should return sorted keys", () => {
            expect([...list.keys()]).toEqual([10, 20, 30, 40, 50]);
        });

        it("should return corresponding values", () => {
            expect([...list.values()]).toEqual([
                "value-10",
                "value-20",
                "value-30",
                "value-40",
                "value-50"
            ]);
        });

        it("should support Symbol.iterator", () => {
            expect([...list]).toEqual([...list.entries()]);
        });
    });

    describe("levels", () => {
        it("should maintain a single level with probability zero", () => {
            const single = new SkipList(0, 123, 4096);

            for (let i = 0; i < 100; i++) {
                single.insert(i, i);
            }

            expect(single.height).toBe(1);
        });

        it("should grow to maximum height with probability one", () => {
            const tall = new SkipList(1, 123, 256);

            tall.insert(10, "A");

            expect(tall.height).toBeGreaterThan(1);
            expect(tall.get(10)).toBe("A");
        });

        it("should collapse levels after deleting all keys", () => {
            const tall = new SkipList(1, 123, 256);

            for (let i = 0; i < 10; i++) {
                tall.insert(i, i);
            }

            expect(tall.height).toBeGreaterThan(1);

            for (let i = 0; i < 10; i++) {
                tall.delete(i);
            }

            expect(tall.height).toBe(1);
            expect(tall.count).toBe(1);
        });
    });

    describe("capacity", () => {
        it("should throw when the arena is exhausted", () => {
            const small = new SkipList(0, 123, 8);

            small.insert(10, "A");

            expect(() => small.insert(20, "B")).toThrow(RangeError);
        });
    });
});

describe("SkipList - randomized differential tests", () => {
    const seeds = [1, 42, 12345, 0xDEADBEEF, 0x9E3779B9];

    for (const seed of seeds) {
        it(`should preserve consistency with seed ${seed}`, () => {
            const random = new Random(seed);
            const list = new SkipList(0.25, seed, 65536);
            const model = new ReferenceModel();

            const operations = 10000;

            for (let i = 0; i < operations; i++) {
                const key = random.int(1000);
                const operation = random.int(100);

                if (operation < 45) {
                    const value = random.next();

                    expect(list.insert(key, value)).toBe(model.insert(key, value));
                } else if (operation < 70) {
                    expect(list.delete(key)).toBe(model.delete(key));
                } else if (operation < 85) {
                    expect(list.get(key)).toBe(model.get(key));
                } else if (operation < 95) {
                    expect(list.has(key)).toBe(model.has(key));
                } else {
                    list.clear();
                    model.clear();
                }

                expect(list.count).toBe(model.count + list.height);

                if (i % 50 === 0) {
                    expect([...list.entries()]).toEqual(model.entries());
                    expect([...list.keys()]).toEqual(model.keys());
                    expect([...list.values()]).toEqual(model.values());
                }
            }

            expect([...list.entries()]).toEqual(model.entries());
        });
    }
});
