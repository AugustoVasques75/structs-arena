import Balloc from "balloc";


const UNKNOWN = 0xFFFFFFFF >>> 0;

const LEFT = 1 >>> 0;
const RIGHT = 0 >>> 0;


export class AVLTree {
    constructor() {
        this.memory32 = new Balloc(1024, "32u");
        this.memory8 = new Balloc(1024, "8u");

        this.keys = this.memory32.alloc(16);
        this.values = this.memory32.alloc(16);
        this.left = this.memory32.alloc(16);
        this.right = this.memory32.alloc(16);
        this.balance = this.memory8.alloc(16);
        this.height = this.memory8.alloc(16);

        this.recycle = this.memory32.alloc(16);
        this.stack = this.memory32.alloc(64);

        this.memory32.fill(this.keys, UNKNOWN, 0);
        this.memory32.fill(this.values, UNKNOWN, 0);
        this.memory32.fill(this.left, UNKNOWN, 0);
        this.memory32.fill(this.right, UNKNOWN, 0);

        this.memory8.fill(this.balance, 0, 0);
        this.memory8.fill(this.height, 0, 0);

        this.memory32.fill(this.recycle, UNKNOWN, 0);

        this.root = UNKNOWN;
        this.pointer = UNKNOWN;
        this.size = 0;
    }

    getBalance(balance, index) {
        const byteIndex = index >>> 2;
        const shift = (index & 3) << 1;
        return ((balance[byteIndex] >>> shift) & 3) - 1;
    }

    setBalance(balance, index, value) {
        const byteIndex = index >>> 2;
        const shift = (index & 3) << 1;
        const mask = 3 << shift;
        balance[byteIndex] = (balance[byteIndex] & ~mask) | ((value + 1) << shift);
    }

    balanceFactor(index, left, right, height) {
        if (index === UNKNOWN) return 0;
        const leftHeight = left[index] === UNKNOWN ? 0 : height[left[index]];
        const rightHeight = right[index] === UNKNOWN ? 0 : height[right[index]];
        return rightHeight - leftHeight;
    }

    growAreana() {
        if (this.pointer === UNKNOWN) return;
        if (this.pointer + 1 > this.memory32.size(this.keys)) {
            this.memory32.realloc(this.keys);
            this.memory32.realloc(this.values);
            this.memory32.realloc(this.left);
            this.memory32.realloc(this.right);
            this.balance = this.memory8.realloc();
            this.height = this.memory8.realloc();

            this.memory32.realloc(this.recycle);

            this.memory32.fill(this.keys, UNKNOWN, 0);
            this.memory32.fill(this.values, UNKNOWN, 0);
            this.memory32.fill(this.left, UNKNOWN, 0);
            this.memory32.fill(this.right, UNKNOWN, 0);

            this.memory8.fill(this.balance, 0, 0);
            this.memory8.fill(this.height, 0, 0);

        }
    }

    insert(key, value) {
        this.growAreana();
        this.memory32.withView(this.keys, this.values, this.left, this.right, this.recycle, (keys, values, left, right, recycle) => {
            this.memory8.withView(this.balance, this.height, (balance, height) => {

                if (this.root === UNKNOWN && this.pointer === UNKNOWN) {
                    this.pointer = 0;
                    keys[this.pointer] = key;
                    values[this.pointer] = value;
                    left[this.pointer] = UNKNOWN;
                    right[this.pointer] = UNKNOWN;
                    height[this.pointer] = 0;
                    this.setBalance(balance, this.pointer, 0);
                    this.root = this.pointer;
                    this.size++;
                    return
                } else if (this.root === UNKNOWN && this.pointer === UNKNOWN) throw new Error("Invalid BST root");
                let cursor = this.root;
                let newNode;
                while (true) {
                    if (keys[cursor] === UNKNOWN) {
                        if (this.memory32.length(this.recycle) > 0) {
                            newNode = this.memory32.pop(recycle);
                        } else {
                            newNode = this.pointer++;
                        }
                        keys[newNode] = key;
                        values[newNode] = value;
                        left[newNode] = UNKNOWN;
                        right[newNode] = UNKNOWN;
                        height[newNode] = 0;
                        this.setBalance(balance, newNode, 0);
                        const encoded = this.memory32.peek(this.stack);
                        if (this.decodeDirection(encoded) === LEFT) {
                            left[this.decodeParent(encoded)] = newNode;
                        } else {
                            right[dthis.decodeParent(encoded)] = newNode;
                        }
                        cursor = newNode;
                        this.size++;
                        break;
                    }
                    if (key === keys[cursor]) {
                        values[cursor] = value;
                        this.memory32.clear(this.stack, UNKNOWN);
                        return;
                    }
                    if (key < keys[cursor]) {
                        this.memory32.push(this.stack, this.encodeLeft(cursor));
                        cursor = left[cursor];
                        continue;
                    }
                    if (key > keys[cursor]) {
                        this.memory32.push(this.stack, this.encodeRight(cursor));
                        cursor = right[cursor];
                        continue;
                    }
                }



            })
        })
    }

    encodeLeft(parent) {
        return (parent & 0x7FFFFFFF) | 0x80000000;
    }

    encodeRight(parent) {
        return parent & 0x7FFFFFFF;
    }

    decodeParent(entry) {
        return entry & 0x7FFFFFFF;
    }

    decodeDirection(entry) {
        return entry >>> 31;
    }





    growArena(arena, oldLength, newLength) {
        arena.memory.realloc(arena.handler);
        if (newLength > oldLength) {
            arena.memory.fill(arena.handler, 0, oldLength, newLength);
        }
    }

    ensureCapacity() {
        if (this.nextIndex < this.capacity || this.freeHead !== 0) return;

        const oldCapacity = this.capacity;
        const newCapacity = oldCapacity * 2;

        this.growArena(this.keys, oldCapacity, newCapacity);
        this.growArena(this.left, oldCapacity, newCapacity);
        this.growArena(this.right, oldCapacity, newCapacity);
        this.growArena(this.balance, Math.ceil(oldCapacity / 4), Math.ceil(newCapacity / 4));
        this.growArena(this.height, oldCapacity, newCapacity);

        this.capacity = newCapacity;
    }

    withViews(callback) {
        this.memory64.withView(this.keys, keys => {
            this.memory32.withView(this.left, this.right, (left, right) => {
                this.memory8.withView(this.balance, this.height, (balance, height) => {
                    return callback(keys, left, right, balance, height);
                });
            });
        });
    }



    balanceFactor(index, left, right, height) {
        if (index === UNKNOW) return 0;
        const leftHeight = left[index] === UNKNOW ? 0 : height[left[index]];
        const rightHeight = right[index] === UNKNOW ? 0 : height[right[index]];
        return rightHeight - leftHeight;
    }

    update(index, left, right, balance, height) {
        const leftHeight = left[index] === 0 ? 0 : height[left[index]];
        const rightHeight = right[index] === 0 ? 0 : height[right[index]];
        const nodeHeight = 1 + Math.max(leftHeight, rightHeight);
        const factor = rightHeight - leftHeight;

        height[index] = nodeHeight;

        if (factor >= -1 && factor <= 1) {
            this.setBalance(balance, index, factor);
        }

        return nodeHeight;
    }

    rotateLeft(index, left, right, balance, height) {
        const pivot = right[index];
        right[index] = left[pivot];
        left[pivot] = index;

        this.update(index, left, right, balance, height);
        this.update(pivot, left, right, balance, height);

        return pivot;
    }

    rotateRight(index, left, right, balance, height) {
        const pivot = left[index];
        left[index] = right[pivot];
        right[pivot] = index;

        this.update(index, left, right, balance, height);
        this.update(pivot, left, right, balance, height);

        return pivot;
    }

    rebalance(index, left, right, balance, height) {
        if (index === 0) return 0;

        this.update(index, left, right, balance, height);
        const factor = this.balanceFactor(index, left, right, height);

        if (factor > 1) {
            if (this.balanceFactor(right[index], left, right, height) < 0) {
                right[index] = this.rotateRight(right[index], left, right, balance, height);
            }
            return this.rotateLeft(index, left, right, balance, height);
        }

        if (factor < -1) {
            if (this.balanceFactor(left[index], left, right, height) > 0) {
                left[index] = this.rotateLeft(left[index], left, right, balance, height);
            }
            return this.rotateRight(index, left, right, balance, height);
        }

        return index;
    }

    allocateNode(key, keys, left, right, balance, height) {
        const index = this.freeHead !== 0 ? this.freeHead : this.nextIndex++;

        if (this.freeHead !== 0) {
            this.freeHead = left[index];
        }

        keys[index] = key;
        left[index] = 0;
        right[index] = 0;
        height[index] = 1;
        this.setBalance(balance, index, 0);
        this.size++;

        return index;
    }

    releaseNode(index, left, right, balance, height) {
        left[index] = this.freeHead;
        right[index] = 0;
        height[index] = 0;
        this.setBalance(balance, index, 0);
        this.freeHead = index;
    }

    insertNode(root, key, keys, left, right, balance, height) {
        if (root === 0) {
            return this.allocateNode(key, keys, left, right, balance, height);
        }

        if (key < keys[root]) {
            left[root] = this.insertNode(left[root], key, keys, left, right, balance, height);
        } else if (key > keys[root]) {
            right[root] = this.insertNode(right[root], key, keys, left, right, balance, height);
        } else {
            return root;
        }

        return this.rebalance(root, left, right, balance, height);
    }

    removeMinimum(root, keys, left, right, balance, height) {
        if (left[root] === 0) {
            const nextRoot = right[root];
            this.releaseNode(root, left, right, balance, height);
            return [nextRoot, root];
        }

        const [nextLeft, minimum] = this.removeMinimum(left[root], keys, left, right, balance, height);
        left[root] = nextLeft;

        return [this.rebalance(root, left, right, balance, height), minimum];
    }

    removeNode(root, key, keys, left, right, balance, height) {
        if (root === 0) return [0, false];

        if (key < keys[root]) {
            const [nextLeft, removed] = this.removeNode(left[root], key, keys, left, right, balance, height);
            if (!removed) return [root, false];
            left[root] = nextLeft;
        } else if (key > keys[root]) {
            const [nextRight, removed] = this.removeNode(right[root], key, keys, left, right, balance, height);
            if (!removed) return [root, false];
            right[root] = nextRight;
        } else {
            this.size--;

            if (left[root] === 0 || right[root] === 0) {
                const child = left[root] || right[root];
                this.releaseNode(root, left, right, balance, height);
                return [child, true];
            }

            const [nextRight, successor] = this.removeMinimum(right[root], keys, left, right, balance, height);
            keys[root] = keys[successor];
            right[root] = nextRight;

            return [this.rebalance(root, left, right, balance, height), true];
        }

        return [this.rebalance(root, left, right, balance, height), true];
    }

    insert(key) {
        if (typeof key !== "number" || !Number.isFinite(key)) {
            throw new TypeError("key must be a finite number");
        }

        this.ensureCapacity();

        return this.withViews((keys, left, right, balance, height) => {
            const oldSize = this.size;
            this.root = this.insertNode(this.root, key, keys, left, right, balance, height);
            return this.size !== oldSize;
        });
    }

    has(key) {
        return this.withViews((keys, left, right) => {
            let index = this.root;

            while (index !== 0) {
                if (key === keys[index]) return true;
                index = key < keys[index] ? left[index] : right[index];
            }

            return false;
        });
    }

    get(key) {
        return this.withViews((keys, left, right) => {
            let index = this.root;

            while (index !== 0) {
                if (key === keys[index]) return keys[index];
                index = key < keys[index] ? left[index] : right[index];
            }

            return undefined;
        });
    }

    delete(key) {
        return this.withViews((keys, left, right, balance, height) => {
            const [root, removed] = this.removeNode(this.root, key, keys, left, right, balance, height);
            this.root = root;
            return removed;
        });
    }

    validate() {
        return this.withViews((keys, left, right, balance, height) => {
            const visited = new Set();

            const visit = (index, min, max) => {
                if (index === 0) return { height: 0, count: 0 };

                if (visited.has(index)) {
                    throw new Error(`Cycle or duplicate node reference at index ${index}`);
                }
                visited.add(index);

                const key = keys[index];

                if (!(key > min && key < max)) {
                    throw new Error(`BST ordering violation at node ${index}`);
                }

                const l = visit(left[index], min, key);
                const r = visit(right[index], key, max);
                const expectedHeight = 1 + Math.max(l.height, r.height);
                const expectedBalance = r.height - l.height;

                if (Math.abs(expectedBalance) > 1) {
                    throw new Error(`AVL balance violation at node ${index}`);
                }

                if (height[index] !== expectedHeight) {
                    throw new Error(`Height mismatch at node ${index}`);
                }

                if (this.getBalance(balance, index) !== expectedBalance) {
                    throw new Error(`Packed balance mismatch at node ${index}`);
                }

                return { height: expectedHeight, count: l.count + r.count + 1 };
            };

            const result = visit(this.root, -Infinity, Infinity);

            if (result.count !== this.size) {
                throw new Error(`Size mismatch: expected ${this.size}, found ${result.count}`);
            }

            return {
                valid: true,
                size: result.count,
                height: result.height,
                capacity: this.capacity
            };
        });
    }
}
