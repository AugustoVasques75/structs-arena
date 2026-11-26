
import Balloc from "balloc";
import { encode, decode } from "cbor-x";

const INITIAL_CAPACITY = 16;

export class AVLTree {
    static #token = Symbol("AVLTree");

    constructor(capacity = INITIAL_CAPACITY, data) {
        this._insertHeightChanged = false;
        this._deleteRemoved = false;
        this._deleteHeightChanged = false;
        this._minimumIndex = 0;

        if (capacity === AVLTree.#token) {
            try {
                const pack = decode(data);

                if (pack.format !== "AVLTree") {
                    throw new TypeError(`Não é possivel ler a estrutura. Esperada AVLTree, recebida v${pack.format ?? "null"}.`);
                }

                if (pack.version !== 1) {
                    throw new RangeError(`Versão de dump inválido. Esperada v1, recebida v${pack.version ?? "null"}.`);
                }

                this.root = pack.root;
                this.nextIndex = pack.nextIndex;
                this.freeHead = pack.freeHead;
                this.size = pack.size;
                this.capacity = pack.capacity;

                this.memory32 = new Balloc(1024, "32u");
                this.memory8 = new Balloc(1024, "8u");

                this.keys = this.memory32.load(pack.data.keys);
                this.left = this.memory32.load(pack.data.left);
                this.right = this.memory32.load(pack.data.right);
                this.balance = this.memory8.load(pack.data.balance);
                this.height = this.memory8.load(pack.data.height);

                this.value = pack.data.value;

            } catch (e) {
                throw new AVLTreeDeserializationError(
                    "Não foi possível desserializar o pacote de dados. Mais detalhes em cause...",
                    { cause: e }
                );
            }

        } else {
            if (!Number.isSafeInteger(capacity) || capacity < 2 || capacity > 0x40000000) {
                throw new RangeError("capacity must be an integer in [2, 0x40000000]");
            }

            this.capacity = 2 ** Math.ceil(Math.log2(capacity));

            this.memory32 = new Balloc(1024, "32u");
            this.memory8 = new Balloc(1024, "8u");

            this.keys = this.memory32.alloc(this.capacity);
            this.left = this.memory32.alloc(this.capacity);
            this.right = this.memory32.alloc(this.capacity);
            this.balance = this.memory8.alloc(this.capacity);
            this.height = this.memory8.alloc(this.capacity);

            this.value = Object.create(null);

            this.memory32.fill(this.keys, 0, 0, this.capacity);
            this.memory32.fill(this.left, 0, 0, this.capacity);
            this.memory32.fill(this.right, 0, 0, this.capacity);
            this.memory8.fill(this.balance, 0x55, 0, Math.ceil(this.capacity / 4));
            this.memory8.fill(this.height, 0, 0, this.capacity);

            this.root = 0;
            this.nextIndex = 1;
            this.freeHead = 0;
            this.size = 0;
            this.arrangement = 0;
        }
    }

    dump() {
        return encode({
            format: "AVLTree",
            version: 1,
            root: this.root,
            nextIndex: this.nextIndex,
            freeHead: this.freeHead,
            size: this.size,
            capacity: this.capacity,
            data: {
                keys: this.memory32.dump(this.keys),
                left: this.memory32.dump(this.left),
                right: this.memory32.dump(this.right),
                balance: this.memory8.dump(this.balance),
                height: this.memory8.dump(this.height),
                value: this.value
            }
        });
    }

    static load(data) {
        return new AVLTree(AVLTree.#token, data);
    }

    growArena32(arena, oldLength, newLength) {
        this.memory32.realloc(arena);
        this.memory32.fill(arena, 0, oldLength, newLength);
    }

    growArena8(arena, oldLength, newLength) {
        this.memory8.realloc(arena);
        this.memory8.fill(arena, 0, oldLength, newLength);
    }

    ensureCapacity() {
        if (this.nextIndex < this.capacity || this.freeHead !== 0) return;

        const oldCapacity = this.capacity;
        const newCapacity = oldCapacity * 2;

        this.growArena32(this.keys, oldCapacity, newCapacity);
        this.growArena32(this.left, oldCapacity, newCapacity);
        this.growArena32(this.right, oldCapacity, newCapacity);

        this.growArena8(
            this.balance,
            Math.ceil(oldCapacity / 4),
            Math.ceil(newCapacity / 4)
        );

        this.growArena8(this.height, oldCapacity, newCapacity);

        this.capacity = newCapacity;
    }

    withViews(callback) {
        return this.memory32.withView(
            this.keys,
            this.left,
            this.right,
            (keys, left, right) => {
                return this.memory8.withView(
                    this.balance,
                    this.height,
                    (balance, height) => callback(keys, left, right, balance, height)
                );
            }
        );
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
        if (index === 0) return 0;

        const leftHeight = left[index] === 0 ? 0 : height[left[index]];
        const rightHeight = right[index] === 0 ? 0 : height[right[index]];

        return rightHeight - leftHeight;
    }

    update(index, left, right, balance, height) {
        const leftHeight = left[index] === 0 ? 0 : height[left[index]];
        const rightHeight = right[index] === 0 ? 0 : height[right[index]];
        const factor = rightHeight - leftHeight;

        height[index] = 1 + Math.max(leftHeight, rightHeight);

        if (factor >= -1 && factor <= 1) {
            this.setBalance(balance, index, factor);
        }

        return factor;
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

        const factor = this.update(index, left, right, balance, height);

        if (factor > 1) {
            if (this.balanceFactor(right[index], left, right, height) < 0) {
                right[index] = this.rotateRight(
                    right[index],
                    left,
                    right,
                    balance,
                    height
                );
            }

            return this.rotateLeft(index, left, right, balance, height);
        }

        if (factor < -1) {
            if (this.balanceFactor(left[index], left, right, height) > 0) {
                left[index] = this.rotateLeft(
                    left[index],
                    left,
                    right,
                    balance,
                    height
                );
            }

            return this.rotateRight(index, left, right, balance, height);
        }

        return index;
    }

    allocateNode(key, value, keys, left, right, balance, height) {
        const index = this.freeHead !== 0 ? this.freeHead : this.nextIndex++;

        if (this.freeHead !== 0) {
            this.freeHead = left[index];
        }

        keys[index] = key;
        left[index] = 0;
        right[index] = 0;
        height[index] = 1;

        this.setBalance(balance, index, 0);

        this.value[key] = value;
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

    insertNode(root, key, value, keys, left, right, balance, height) {
        if (root === 0) {
            this._insertHeightChanged = true;

            return this.allocateNode(
                key,
                value,
                keys,
                left,
                right,
                balance,
                height
            );
        }

        const oldHeight = height[root];

        if (key < keys[root]) {
            left[root] = this.insertNode(
                left[root],
                key,
                value,
                keys,
                left,
                right,
                balance,
                height
            );
        } else if (key > keys[root]) {
            right[root] = this.insertNode(
                right[root],
                key,
                value,
                keys,
                left,
                right,
                balance,
                height
            );
        } else {
            this._insertHeightChanged = false;
            return root;
        }

        if (!this._insertHeightChanged) return root;

        const newRoot = this.rebalance(root, left, right, balance, height);

        this._insertHeightChanged = height[newRoot] !== oldHeight;

        return newRoot;
    }

    removeMinimum(root, keys, left, right, balance, height) {
        const oldHeight = height[root];

        if (left[root] === 0) {
            const nextRoot = right[root];

            this._minimumIndex = root;

            this.releaseNode(root, left, right, balance, height);

            this._deleteHeightChanged = height[nextRoot] !== oldHeight;

            return nextRoot;
        }

        const nextLeft = this.removeMinimum(
            left[root],
            keys,
            left,
            right,
            balance,
            height
        );

        left[root] = nextLeft;

        if (!this._deleteHeightChanged) return root;

        const newRoot = this.rebalance(root, left, right, balance, height);

        this._deleteHeightChanged = height[newRoot] !== oldHeight;

        return newRoot;
    }

    removeNode(root, key, keys, left, right, balance, height) {
        if (root === 0) {
            this._deleteRemoved = false;
            this._deleteHeightChanged = false;

            return 0;
        }

        const oldHeight = height[root];

        if (key < keys[root]) {
            const nextLeft = this.removeNode(
                left[root],
                key,
                keys,
                left,
                right,
                balance,
                height
            );

            if (!this._deleteRemoved) return root;

            left[root] = nextLeft;

        } else if (key > keys[root]) {
            const nextRight = this.removeNode(
                right[root],
                key,
                keys,
                left,
                right,
                balance,
                height
            );

            if (!this._deleteRemoved) return root;

            right[root] = nextRight;

        } else {
            this.size--;
            delete this.value[key];

            this._deleteRemoved = true;

            if (left[root] === 0 || right[root] === 0) {
                const child = left[root] || right[root];

                this.releaseNode(root, left, right, balance, height);

                this._deleteHeightChanged = height[child] !== oldHeight;

                return child;
            }

            right[root] = this.removeMinimum(
                right[root],
                keys,
                left,
                right,
                balance,
                height
            );

            keys[root] = keys[this._minimumIndex];

            if (!this._deleteHeightChanged) return root;
        }

        if (!this._deleteHeightChanged) return root;

        const newRoot = this.rebalance(root, left, right, balance, height);

        this._deleteHeightChanged = height[newRoot] !== oldHeight;

        return newRoot;
    }

    insert(key, value) {
        if (!Number.isInteger(key) || key < 0 || key > 0xFFFFFFFF) {
            throw new RangeError("key must be an unsigned 32-bit integer");
        }

        this.ensureCapacity();

        return this.withViews((keys, left, right, balance, height) => {
            const oldSize = this.size;

            this.root = this.insertNode(
                this.root,
                key,
                value,
                keys,
                left,
                right,
                balance,
                height
            );

            const inserted = this.size !== oldSize;

            if (inserted) this.arrangement++;

            return inserted;
        });
    }

    has(key) {
        return Object.hasOwn(this.value, key);
    }

    get(key) {
        return this.value[key];
    }

    delete(key) {
        return this.withViews((keys, left, right, balance, height) => {
            this.root = this.removeNode(
                this.root,
                key,
                keys,
                left,
                right,
                balance,
                height
            );

            if (this._deleteRemoved) this.arrangement++;

            return this._deleteRemoved;
        });
    }


    *inOrder() {
        const version = this.arrangement;
        const stack = [];
        let current = this.root;

        while (current !== 0 || stack.length !== 0) {
            const entry = this.withViews((keys, left, right) => {
                if (version !== this.arrangement) {
                    throw new Error("AVLTree modified during iteration");
                }

                while (current !== 0) {
                    stack.push(current);
                    current = left[current];
                }

                const index = stack.pop();

                current = right[index];

                const key = keys[index];

                return [key, this.value[key]];
            });

            yield entry;
        }
    }

    *preOrder() {
        const version = this.arrangement;
        const stack = this.root === 0 ? [] : [this.root];

        while (stack.length !== 0) {
            const entry = this.withViews((keys, left, right) => {
                if (version !== this.arrangement) {
                    throw new Error("AVLTree modified during iteration");
                }

                const index = stack.pop();

                if (right[index] !== 0) stack.push(right[index]);
                if (left[index] !== 0) stack.push(left[index]);

                const key = keys[index];

                return [key, this.value[key]];
            });

            yield entry;
        }
    }

    *postOrder() {
        const version = this.arrangement;
        const stack = [];
        let current = this.root;
        let lastVisited = 0;

        while (current !== 0 || stack.length !== 0) {
            const entry = this.withViews((keys, left, right) => {
                if (version !== this.arrangement) {
                    throw new Error("AVLTree modified during iteration");
                }

                while (current !== 0) {
                    stack.push(current);
                    current = left[current];
                }

                const index = stack[stack.length - 1];

                if (right[index] !== 0 && right[index] !== lastVisited) {
                    current = right[index];
                    return null;
                }

                stack.pop();
                lastVisited = index;

                const key = keys[index];

                return [key, this.value[key]];
            });

            if (entry !== null) yield entry;
        }
    }

    *keys() {
        for (const [key] of this.inOrder()) yield key;
    }

    *values() {
        for (const [, value] of this.inOrder()) yield value;
    }

    *entries() {
        yield* this.inOrder();
    }

    *[Symbol.iterator]() {
        yield* this.inOrder();
    }


    *inBetween(start, end, inclusive = true) {
        if (!Number.isInteger(start) || start < 0 || start > 0xFFFFFFFF) {
            throw new RangeError("start must be an unsigned 32-bit integer");
        }

        if (!Number.isInteger(end) || end < 0 || end > 0xFFFFFFFF) {
            throw new RangeError("end must be an unsigned 32-bit integer");
        }

        if (typeof inclusive !== "boolean") {
            throw new TypeError("inclusive must be a boolean");
        }

        if (start > end) return;

        const version = this.arrangement;
        const stack = [];
        let current = this.root;

        while (current !== 0 || stack.length !== 0) {
            const entry = this.withViews((keys, left, right) => {
                if (version !== this.arrangement) {
                    throw new Error("AVLTree modified during iteration");
                }

                while (current !== 0) {
                    const key = keys[current];

                    if (key < start || (!inclusive && key === start)) {
                        current = right[current];
                    } else {
                        stack.push(current);
                        current = left[current];
                    }
                }

                if (stack.length === 0) return null;

                const index = stack.pop();
                const key = keys[index];

                if (key > end || (!inclusive && key === end)) {
                    return null;
                }

                current = right[index];

                return [key, this.value[key]];
            });

            if (entry === null) return;

            yield entry;
        }
    }

    validate() {
        return this.withViews((keys, left, right, balance, height) => {
            const visited = new Set();

            const visit = (index, min, max) => {
                if (index === 0) {
                    return { height: 0, count: 0 };
                }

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

                return {
                    height: expectedHeight,
                    count: l.count + r.count + 1
                };
            };

            const result = visit(this.root, -Infinity, Infinity);

            if (result.count !== this.size) {
                throw new Error(`Size mismatch: expected ${this.size}, found ${result.count}`);
            }

            return {
                valid: true,
                size: result.count,
                height: result.height,
                capacity: this.capacity,
                head: this.memory32.get(this.keys, this.root)
            };
        });
    }
}

export class AVLTreeDeserializationError extends Error {
    /**
     * Inicializa uma nova exceção de desserialização da AVLTree.
     *
     * @param {string} message Mensagem descritiva da falha.
     * @param {ErrorOptions} [options] Opções adicionais da exceção,
     * incluindo a causa original em cause.
     */
    constructor(message, options) {
        super(message, options);
    }
}
