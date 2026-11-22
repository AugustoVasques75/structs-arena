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