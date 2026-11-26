import Balloc from "balloc";
import { AVLTree } from '../src/index.js';


describe("AVLTree initialization", () => {
    it("exposes the complete allocated storage through Balloc views", () => {
        const tree = new AVLTree(16);

        const lengths = tree.withViews((keys, left, right, balance, height) => [
            keys.length,
            left.length,
            right.length,
            balance.length,
            height.length
        ]);

        expect(lengths).toEqual([16, 16, 16, 4, 16]);
    });

    it("maintains valid structure after the first insertion", () => {
        const tree = new AVLTree(16);

        expect(tree.insert(42)).toBe(true);
        expect(tree.validate()).toMatchObject({
            valid: true,
            size: 1,
            height: 1
        });
    });

    it("rejects keys incompatible with Uint32 storage", () => {
        const tree = new AVLTree();

        expect(() => tree.insert(10.5)).toThrow(RangeError);
        expect(() => tree.insert(10.9)).toThrow(RangeError);
    });

});

describe("AVLTree balancing", () => {
    it.each([
        [[30, 20, 10], 20],
        [[10, 20, 30], 20],
        [[30, 10, 20], 20],
        [[10, 30, 20], 20]
    ])("balances insertion sequence %j", (values, root) => {
        const tree = new AVLTree();

        for (const value of values) tree.insert(value);

        expect(tree.validate()).toMatchObject({
            valid: true,
            size: 3,
            height: 2
        });

        expect(tree.withViews(keys => keys[tree.root])).toBe(root);
    });
});

describe("AVLTree insertion", () => {
    it("rejects duplicate keys without changing the tree", () => {
        const tree = new AVLTree();

        expect(tree.insert(10)).toBe(true);
        expect(tree.insert(10)).toBe(false);
        expect(tree.size).toBe(1);
        expect(tree.has(10)).toBe(true);
        expect(tree.validate().valid).toBe(true);
    });

    it("maintains balance after ascending and descending insertions", () => {
        for (const values of [
            Array.from({ length: 1000 }, (_, i) => i),
            Array.from({ length: 1000 }, (_, i) => 999 - i)
        ]) {
            const tree = new AVLTree();

            for (const value of values) tree.insert(value);

            expect(tree.validate()).toMatchObject({
                valid: true,
                size: 1000
            });
        }
    });
});

describe("AVLTree deletion", () => {
    it("removes a leaf", () => {
        const tree = new AVLTree();

        for (const value of [20, 10, 30]) tree.insert(value);

        expect(tree.delete(10)).toBe(true);
        expect(tree.has(10)).toBe(false);
        expect(tree.validate()).toMatchObject({ valid: true, size: 2 });
    });

    it("removes a node with one child", () => {
        const tree = new AVLTree();

        for (const value of [20, 10, 5]) tree.insert(value);

        expect(tree.delete(10)).toBe(true);
        expect(tree.has(10)).toBe(false);
        expect(tree.has(5)).toBe(true);
        expect(tree.validate()).toMatchObject({ valid: true, size: 2 });
    });

    it("removes a node with two children", () => {
        const tree = new AVLTree();

        for (const value of [20, 10, 30, 25, 40]) tree.insert(value);

        expect(tree.delete(30)).toBe(true);
        expect(tree.has(30)).toBe(false);
        expect(tree.has(25)).toBe(true);
        expect(tree.validate()).toMatchObject({ valid: true, size: 4 });
    });

    it("returns false when deleting a missing key", () => {
        const tree = new AVLTree();

        tree.insert(10);

        expect(tree.delete(20)).toBe(false);
        expect(tree.size).toBe(1);
        expect(tree.validate().valid).toBe(true);
    });
});

describe("AVLTree differential testing", () => {
    it("matches Set across randomized operations", () => {
        const tree = new AVLTree();
        const reference = new Set();
        let seed = 0x12345678;

        const random = () => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed;
        };

        for (let i = 0; i < 20_000; i++) {
            const key = random() % 1000;

            if (random() & 1) {
                expect(tree.insert(key)).toBe(!reference.has(key));
                reference.add(key);
            } else {
                expect(tree.delete(key)).toBe(reference.delete(key));
            }

            expect(tree.size).toBe(reference.size);

            for (const value of [key, random() % 1000]) {
                expect(tree.has(value)).toBe(reference.has(value));
            }

            expect(tree.validate().valid).toBe(true);
        }
    });
});