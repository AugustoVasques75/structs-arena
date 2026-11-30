
import { describe, it, expect } from "vitest";
import { SkipList, SkipListDeserializationError } from "../src/index.js";



const UNKNOWN = 0xFFFFFFFF >>> 0;
const IS_HEAD = 0xFFFFFFFE >>> 0;

const KEY = 0;
const NEXT = 1;
const BOTTOM = 2;
const HEIGHT = 3;
const STRIDE = 4;
const HEAD = 0;

function create(probability = 0.25, seed = 12345, size = 4096) {
    const list = new SkipList(probability, seed, size);
    return list;
}

// Instrumentation structural independent da implementation.
// Since #arena is private, inspection uses the available public API
// only if the implementation exposes the data. Otherwise,
// functional tests remain applicable.

function inspect(list) {
    const memory = list.__memory;
    const arena = list.__arena;

    if (!memory || !arena) {
        throw new Error("The arena is not exposed for inspection.");
    }

    return memory.withView(arena, view => {
        const nodes = [];
        const heads = [];
        const visited = new Set();

        let cursor = HEAD;

        while (cursor !== UNKNOWN) {
            if (visited.has(cursor)) {
                throw new Error(`NEXT cycle detected at offset ${cursor}`);
            }

            visited.add(cursor);

            const node = {
                offset: cursor,
                key: view[cursor + KEY],
                next: view[cursor + NEXT],
                bottom: view[cursor + BOTTOM],
                height: view[cursor + HEIGHT]
            };

            nodes.push(node);

            if (node.key === IS_HEAD) heads.push(node);

            cursor = node.next;
        }

        return { nodes, heads, view };
    });
}

function assertSorted(nodes) {
    const keys = nodes
        .filter(node => node.key !== IS_HEAD)
        .map(node => node.key);

    expect(keys).toEqual([...keys].sort((a, b) => a - b));
    expect(new Set(keys).size).toBe(keys.length);
}

describe("SkipList — structural integrity", () => {

    describe("Allocation", () => {
        it("initializes o HEAD root", () => {
            const list = create();

            expect(list.count).toBe(1);
            expect(list.height).toBe(1);
        });

        it("maintains the slot count after insertion", () => {
            const list = create();

            list.insert(10, "A");

            expect(list.count).toBe(2);
        });

        it("does not increase the count when updating an existing key", () => {
            const list = create();

            list.insert(10, "A");
            const count = list.count;

            list.insert(10, "B");

            expect(list.count).toBe(count);
        });
    });

    describe("Levels and HEADs", () => {
        it("keeps the initial height at zero", () => {
            const list = create(0);

            list.insert(10, "A");

            expect(list.height).toBe(1);
        });

        it("keeps the maximum height bounded by node height", () => {
            const list = create(1);

            for (let i = 0; i < 100; i++) {
                list.insert(i, i);
            }

            expect(list.height).toBeGreaterThanOrEqual(1);
            expect(list.height).toBeLessThan(102);
        });

        it("produces deterministic heights with the same seed", () => {
            const a = create(0.5, 12345);
            const b = create(0.5, 12345);

            for (let i = 0; i < 100; i++) {
                a.insert(i, i);
                b.insert(i, i);
            }

            expect(a.height).toBe(b.height);
            expect(a.count).toBe(b.count);
        });
    });

    describe("Insertion structural", () => {
        it("preserves ordering for ascending insertions", () => {
            const list = create(0);

            for (let i = 0; i < 100; i++) {
                list.insert(i, i);
            }

            expect([...list.keys()]).toEqual(
                Array.from({ length: 100 }, (_, i) => i)
            );
        });

        it("preserves ordering for descending insertions", () => {
            const list = create(0);

            for (let i = 99; i >= 0; i--) {
                list.insert(i, i);
            }

            expect([...list.keys()]).toEqual(
                Array.from({ length: 100 }, (_, i) => i)
            );
        });

        it("preserves ordering for interleaved insertions", () => {
            const list = create(0);

            for (const key of [50, 10, 90, 30, 70, 20, 80, 40, 60]) {
                list.insert(key, key);
            }

            expect([...list.keys()]).toEqual(
                [10, 20, 30, 40, 50, 60, 70, 80, 90]
            );
        });

        it("does not create duplicate keys", () => {
            const list = create(0);

            list.insert(10, "A");
            list.insert(10, "B");
            list.insert(10, "C");

            expect([...list.keys()]).toEqual([10]);
            expect(list.count).toBe(2);
            expect(list.get(10)).toBe("C");
        });
    });

    describe("Removal structural", () => {
        it("releases the slot of a removed node", () => {
            const list = create(0);

            list.insert(10, "A");
            const count = list.count;

            list.delete(10);

            expect(list.count).toBeLessThanOrEqual(count);
            expect(list.has(10)).toBe(false);
        });

        it("removes nodes at consecutive positions", () => {
            const list = create(0);

            for (let i = 0; i < 10; i++) list.insert(i, i);
            for (let i = 0; i < 10; i++) list.delete(i);

            expect([...list]).toEqual([]);
        });

        it("allows removed slots to be reused", () => {
            const list = create(0);

            for (let i = 0; i < 20; i++) list.insert(i, i);
            for (let i = 0; i < 20; i++) list.delete(i);

            const count = list.count;

            for (let i = 100; i < 120; i++) list.insert(i, i);

            expect(list.count).toBeLessThanOrEqual(count + 20);
            expect([...list.keys()]).toEqual(
                Array.from({ length: 20 }, (_, i) => i + 100)
            );
        });
    });

    describe("Purge", () => {
        it("removes empty HEADs", () => {
            const list = create(0);

            for (let i = 0; i < 20; i++) list.insert(i, i);
            for (let i = 0; i < 20; i++) list.delete(i);

            list.purge();

            expect(list.height).toBe(1);
        });

        it("does not modify a list containing elements", () => {
            const list = create(0);

            for (let i = 0; i < 20; i++) list.insert(i, i);

            const before = [...list];

            list.purge();

            expect([...list]).toEqual(before);
        });
    });

    describe("Cleanup", () => {
        it("restores a structure initial", () => {
            const list = create(0);

            for (let i = 0; i < 20; i++) list.insert(i, i);

            list.clear();

            expect(list.count).toBe(1);
            expect(list.height).toBe(1);
            expect([...list]).toEqual([]);
        });

        it("allows reuse after clear", () => {
            const list = create(0);

            list.insert(10, "A");
            list.clear();
            list.insert(20, "B");

            expect([...list]).toEqual([[20, "B"]]);
        });
    });

    describe("SkipList iterators", () => {
        let list;

        beforeEach(() => {
            list = new SkipList();
        });

        const populate = () => {
            for (let i = 0; i < 100; i++) {
                list.insert(i, `value-${i}`);
            }
        };

        it("entries() should return ordered key-value pairs", () => {
            populate();

            expect([...list.entries()]).toEqual(
                Array.from({ length: 100 }, (_, i) => [i, `value-${i}`])
            );
        });

        it("keys() should return ordered keys", () => {
            populate();

            expect([...list.keys()]).toEqual(
                Array.from({ length: 100 }, (_, i) => i)
            );
        });

        it("values() should return values in key order", () => {
            populate();

            expect([...list.values()]).toEqual(
                Array.from({ length: 100 }, (_, i) => `value-${i}`)
            );
        });

        it("[Symbol.iterator]() should behave like entries()", () => {
            populate();

            expect([...list]).toEqual([...list.entries()]);
        });

        it("should return empty iterators when the list is empty", () => {
            expect([...list.entries()]).toEqual([]);
            expect([...list.keys()]).toEqual([]);
            expect([...list.values()]).toEqual([]);
            expect([...list]).toEqual([]);
        });

        it("should preserve ordering after deletions", () => {
            populate();

            for (let i = 0; i < 100; i += 2) {
                list.delete(i);
            }

            expect([...list.keys()]).toEqual(
                Array.from({ length: 50 }, (_, i) => i * 2 + 1)
            );
        });

        it("should preserve key-value associations after deletions", () => {
            populate();

            for (let i = 0; i < 100; i += 3) {
                list.delete(i);
            }

            const expected = Array.from({ length: 100 }, (_, i) => i)
                .filter(i => i % 3 !== 0)
                .map(i => [i, `value-${i}`]);

            expect([...list.entries()]).toEqual(expected);
        });

        it("should support multiple independent iterators", () => {
            populate();

            const a = list.entries();
            const b = list.entries();

            expect(a.next().value).toEqual([0, "value-0"]);
            expect(a.next().value).toEqual([1, "value-1"]);

            expect(b.next().value).toEqual([0, "value-0"]);
        });
    });
});

describe("SkipList.dump()", () => {
    it("returns a binary package", () => {
        const list = new SkipList();

        const data = list.dump();

        expect(data).toBeInstanceOf(Uint8Array);
        expect(data.byteLength).toBeGreaterThan(0);
    });

    it("allows an empty list to be serialized", () => {
        const list = new SkipList();

        expect(() => list.dump()).not.toThrow();
    });

    it("allows a populated list to be serialized", () => {
        const list = new SkipList();

        list.insert(10, "ten");
        list.insert(20, "twenty");
        list.insert(30, "thirty");

        expect(() => list.dump()).not.toThrow();
    });

    it("allows the list to be serialized after removals", () => {
        const list = new SkipList();

        list.insert(10, "ten");
        list.insert(20, "twenty");
        list.insert(30, "thirty");
        list.delete(20);

        expect(() => list.dump()).not.toThrow();
    });
});

describe("SkipList.load()", () => {
    it("restores a list empty", () => {
        const original = new SkipList();
        const restored = SkipList.load(original.dump());

        expect(restored).toBeInstanceOf(SkipList);
        expect([...restored]).toEqual([]);
        expect(restored.height).toBe(original.height);
        expect(restored.probability).toBe(original.probability);
    });

    it("restores as keys e os values", () => {
        const original = new SkipList();

        original.insert(30, "thirty");
        original.insert(10, "ten");
        original.insert(20, "twenty");

        const restored = SkipList.load(original.dump());

        expect([...restored]).toEqual([
            [10, "ten"],
            [20, "twenty"],
            [30, "thirty"]
        ]);
    });

    it("preserves a order ascending das keys", () => {
        const original = new SkipList();

        original.insert(50, "fifty");
        original.insert(10, "ten");
        original.insert(40, "forty");
        original.insert(20, "twenty");
        original.insert(30, "thirty");

        const restored = SkipList.load(original.dump());

        expect([...restored.keys()]).toEqual([10, 20, 30, 40, 50]);
    });

    it("preserves get() e has()", () => {
        const original = new SkipList();

        original.insert(10, "ten");
        original.insert(20, "twenty");

        const restored = SkipList.load(original.dump());

        expect(restored.has(10)).toBe(true);
        expect(restored.has(20)).toBe(true);
        expect(restored.has(30)).toBe(false);

        expect(restored.get(10)).toBe("ten");
        expect(restored.get(20)).toBe("twenty");
        expect(restored.get(30)).toBeUndefined();
    });

    it("preserves values associated with overwritten keys", () => {
        const original = new SkipList();

        original.insert(10, "value initial");
        original.insert(10, "value atualizado");

        const restored = SkipList.load(original.dump());

        expect([...restored]).toEqual([[10, "value atualizado"]]);
    });

    it("preserves the valid key boundaries", () => {
        const original = new SkipList();

        original.insert(0, "zero");
        original.insert(0xFFFFFFFD, "maximum");

        const restored = SkipList.load(original.dump());

        expect(restored.get(0)).toBe("zero");
        expect(restored.get(0xFFFFFFFD)).toBe("maximum");
        expect([...restored.keys()]).toEqual([0, 0xFFFFFFFD]);
    });

    it("preserves the state after removals", () => {
        const original = new SkipList();

        original.insert(10, "ten");
        original.insert(20, "twenty");
        original.insert(30, "thirty");
        original.insert(40, "forty");
        original.delete(20);
        original.delete(40);

        const restored = SkipList.load(original.dump());

        expect([...restored]).toEqual([...original]);
        expect(restored.has(20)).toBe(false);
        expect(restored.has(40)).toBe(false);
    });

    it("allows continued use of a restored structure", () => {
        const original = new SkipList();

        original.insert(10, "ten");
        original.insert(30, "thirty");

        const restored = SkipList.load(original.dump());

        restored.insert(20, "twenty");
        restored.delete(10);

        expect([...restored]).toEqual([
            [20, "twenty"],
            [30, "thirty"]
        ]);
    });

    it("preserves a probability configuration", () => {
        const original = new SkipList(0.75);

        original.insert(10, "ten");

        const restored = SkipList.load(original.dump());

        expect(restored.probability).toBe(0.75);
    });

    it("preserves the structure's height", () => {
        const original = new SkipList(1);

        original.insert(10, "ten");
        original.insert(20, "twenty");
        original.insert(30, "thirty");

        const restored = SkipList.load(original.dump());

        expect(restored.height).toBe(original.height);
    });

    it("preserves the generator's deterministic behavior", () => {
        const original = new SkipList(0.5, 12345);

        original.insert(10, "ten");
        original.insert(20, "twenty");
        original.insert(30, "thirty");

        const restored = SkipList.load(original.dump());

        original.insert(40, "forty");
        restored.insert(40, "forty");

        original.insert(50, "fifty");
        restored.insert(50, "fifty");

        expect([...restored]).toEqual([...original]);
        expect(restored.height).toBe(original.height);
    });

    it("allows independent restorations to be created", () => {
        const original = new SkipList();

        original.insert(10, "ten");
        original.insert(20, "twenty");

        const data = original.dump();
        const first = SkipList.load(data);
        const second = SkipList.load(data);

        first.insert(30, "thirty");
        second.delete(10);

        expect([...original]).toEqual([
            [10, "ten"],
            [20, "twenty"]
        ]);

        expect([...first]).toEqual([
            [10, "ten"],
            [20, "twenty"],
            [30, "thirty"]
        ]);

        expect([...second]).toEqual([
            [20, "twenty"]
        ]);
    });

    it("throws SkipListDeserializationError for invalid data", () => {
        expect(() => SkipList.load(new Uint8Array())).toThrow(SkipListDeserializationError);
    });

    it("preserves the original cause of the deserialization error", () => {
        let error;

        try {
            SkipList.load(new Uint8Array());
        } catch (e) {
            error = e;
        }

        expect(error).toBeInstanceOf(SkipListDeserializationError);
        expect(error.cause).toBeInstanceOf(Error);
    });

    it("throws SkipListDeserializationError for incompatible input", () => {
        expect(() => SkipList.load(null)).toThrow(SkipListDeserializationError);
        expect(() => SkipList.load(undefined)).toThrow(SkipListDeserializationError);
        expect(() => SkipList.load("data invalid")).toThrow(SkipListDeserializationError);
    });
});

