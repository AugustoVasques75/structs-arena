import { describe, expect, it, vi } from "vitest";
import InterpolatedSkipList from "../src/index.js";

describe("InterpolatedSkipList", () => {
    it("stores finite double-precision keys in sorted order", () => {
        const list = new InterpolatedSkipList();
        list.insert(1.25, "a").insert(-3.5, "b").insert(0, "zero").insert(1.25 + Number.EPSILON, "c");

        expect([...list.keys()]).toEqual([-3.5, 0, 1.25, 1.25 + Number.EPSILON]);
        expect(list.get(1.25)).toBe("a");
        expect(list.get(1.25 + Number.EPSILON)).toBe("c");
        expect(list.size).toBe(4);
    });

    it("updates an existing key without increasing size", () => {
        const list = new InterpolatedSkipList();
        list.insert(4.5, "old").insert(4.5, "new");
        expect(list.get(4.5)).toBe("new");
        expect(list.size).toBe(1);
    });

    it("calls the configured callback with the immediate neighbors", () => {
        const callback = vi.fn((a, va, b, vb, x) => va + (vb - va) * ((x - a) / (b - a)));
        const list = new InterpolatedSkipList({ callback });
        list.insertMany([[0, 10], [10, 30]]);

        expect(list.get(2.5)).toBe(15);
        expect(callback).toHaveBeenCalledWith(0, 10, 10, 30, 2.5, expect.any(Function));
    });

    it("supports per-call callbacks and consolidation", () => {
        const list = new InterpolatedSkipList();
        list.insertMany([[1, "left"], [3, "right"]]);
        const result = list.get(2, (a, va, b, vb, x, consolidate) => consolidate({ between: [va, vb], at: x }));

        expect(result).toEqual({ between: ["left", "right"], at: 2 });
        expect(list.has(2)).toBe(true);
        expect(list.get(2)).toBe(result);
    });

    it("does not call the callback for an existing key", () => {
        const callback = vi.fn(() => "interpolated");
        const list = new InterpolatedSkipList({ callback });
        list.insert(2, undefined);

        expect(list.get(2)).toBeUndefined();
        expect(callback).not.toHaveBeenCalled();
    });

    it("rejects interpolation without two neighbors", () => {
        const list = new InterpolatedSkipList({ callback: () => 0 });
        list.insert(5, "only");

        expect(() => list.get(5)).not.toThrow();
        expect(() => list.get(4)).toThrow(RangeError);
        expect(() => list.get(6)).toThrow(RangeError);
        expect(() => list.get(0)).toThrow(RangeError);
    });

    it("rejects missing-key lookup when no callback is configured", () => {
        const list = new InterpolatedSkipList();
        list.insertMany([[0, 0], [2, 2]]);
        expect(() => list.get(1)).toThrow(TypeError);
    });

    it("rejects non-finite and non-number keys", () => {
        const list = new InterpolatedSkipList();
        for (const key of [NaN, Infinity, -Infinity, "1", null]) {
            expect(() => list.insert(key, 0)).toThrow(TypeError);
            expect(() => list.get(key)).toThrow(TypeError);
        }
    });

    it("treats negative zero and zero as the same key", () => {
        const list = new InterpolatedSkipList();
        list.insert(-0, "negative").insert(0, "zero");
        expect(list.size).toBe(1);
        expect(list.get(-0)).toBe("zero");
    });

    it("inserts and deletes batches", () => {
        const list = new InterpolatedSkipList();
        list.insertMany([[8, "h"], [-2, "b"], [4, "d"], [4, "updated"]]);
        expect([...list]).toEqual([[-2, "b"], [4, "updated"], [8, "h"]]);
        expect(list.deleteMany([4, -2, 4, 100])).toBe(2);
        expect([...list]).toEqual([[8, "h"]]);
        expect(list.delete(8)).toBe(true);
        expect(list.delete(8)).toBe(false);
        expect(list.size).toBe(0);
    });

    it("reuses released slots and grows its SoA blocks", () => {
        const list = new InterpolatedSkipList({ capacity: 2, maxLevel: 4, seed: 7 });
        for (let i = 0; i < 100; i++) list.insert(i + 0.125, i);
        for (let i = 0; i < 50; i++) expect(list.delete(i + 0.125)).toBe(true);
        for (let i = 100; i < 150; i++) list.insert(i + 0.125, i);
        expect(list.size).toBe(100);
        expect(list.get(149.125)).toBe(149);
        expect([...list.keys()]).toHaveLength(100);
    });

    it("clears all nodes and can be reused", () => {
        const list = new InterpolatedSkipList();
        list.insertMany([[1, "a"], [2, "b"]]);
        list.clear();
        expect(list.size).toBe(0);
        expect([...list]).toEqual([]);
        list.insertMany([[3, "c"], [4, "d"]]);
        expect(list.get(3)).toBe("c");
    });

    it("validates constructor options", () => {
        expect(() => new InterpolatedSkipList({ probability: 2 })).toThrow(RangeError);
        expect(() => new InterpolatedSkipList({ capacity: 1 })).toThrow(RangeError);
        expect(() => new InterpolatedSkipList({ maxLevel: 33 })).toThrow(RangeError);
        expect(() => new InterpolatedSkipList({ callback: 1 })).toThrow(TypeError);
    });
});
