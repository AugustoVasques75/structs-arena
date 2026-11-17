import Balloc from "balloc";

const UNKNOWN = 0xFFFFFFFF >>> 0;
const INITIAL_CAPACITY = 1024;

export class AVLTree {
    #memory;
    #keys;
    #values;
    #left;
    #right;
    #height;
    #freeStack;
    #path;

    #root = UNKNOWN;
    #length = 0;
    #nextIndex = 0;
    #freeLength = 0;

    constructor(memory, capacity = INITIAL_CAPACITY) {
        this.#memory = memory;
        capacity = Math.max(2, capacity >>> 0);

        this.#keys = memory.alloc(capacity);
        this.#values = memory.alloc(capacity);
        this.#left = memory.alloc(capacity);
        this.#right = memory.alloc(capacity);
        this.#height = memory.alloc(capacity);
        this.#freeStack = memory.alloc(capacity);
        this.#path = memory.alloc(capacity);

        memory.fillAll(this.#keys, 0);
        memory.fillAll(this.#values, 0);
        memory.fillAll(this.#left, UNKNOWN);
        memory.fillAll(this.#right, UNKNOWN);
        memory.fillAll(this.#height, 0);
        memory.fillAll(this.#freeStack, 0);
        memory.fillAll(this.#path, 0);
    }

    #get(handler, index) {
        return this.#memory.get(handler, index);
    }

    #set(handler, index, value) {
        return this.#memory.set(handler, index, value >>> 0);
    }

    #ensureCapacity() {
        if (this.#nextIndex < this.#memory.length(this.#keys)) return;

        this.#memory.realloc(this.#keys);
        this.#memory.realloc(this.#values);
        this.#memory.realloc(this.#left);
        this.#memory.realloc(this.#right);
        this.#memory.realloc(this.#height);
        this.#memory.realloc(this.#freeStack);
        this.#memory.realloc(this.#path);
    }

    #heightOf(index) {
        return index === UNKNOWN ? 0 : this.#get(this.#height, index);
    }

    #updateHeight(index) {
        const leftHeight = this.#heightOf(this.#get(this.#left, index));
        const rightHeight = this.#heightOf(this.#get(this.#right, index));

        this.#set(this.#height, index, Math.max(leftHeight, rightHeight) + 1);
    }

    #balanceOf(index) {
        return this.#heightOf(this.#get(this.#left, index)) -
            this.#heightOf(this.#get(this.#right, index));
    }

    #allocateNode(key, value) {
        let index;

        if (this.#freeLength > 0) {
            index = this.#get(this.#freeStack, --this.#freeLength);
        } else {
            this.#ensureCapacity();
            index = this.#nextIndex++;
        }

        this.#set(this.#keys, index, key);
        this.#set(this.#values, index, value);
        this.#set(this.#left, index, UNKNOWN);
        this.#set(this.#right, index, UNKNOWN);
        this.#set(this.#height, index, 1);

        this.#length++;
        return index;
    }

    #releaseNode(index) {
        this.#set(this.#freeStack, this.#freeLength++, index);
        this.#length--;
    }

    #rotateRight(y) {
        const x = this.#get(this.#left, y);
        const t2 = this.#get(this.#right, x);

        this.#set(this.#right, x, y);
        this.#set(this.#left, y, t2);

        this.#updateHeight(y);
        this.#updateHeight(x);

        return x;
    }

    #rotateLeft(x) {
        const y = this.#get(this.#right, x);
        const t2 = this.#get(this.#left, y);

        this.#set(this.#left, y, x);
        this.#set(this.#right, x, t2);

        this.#updateHeight(x);
        this.#updateHeight(y);

        return y;
    }

    #rebalance(index) {
        this.#updateHeight(index);

        const balance = this.#balanceOf(index);

        if (balance > 1) {
            const left = this.#get(this.#left, index);

            if (this.#balanceOf(left) < 0) {
                this.#set(this.#left, index, this.#rotateLeft(left));
            }

            return this.#rotateRight(index);
        }

        if (balance < -1) {
            const right = this.#get(this.#right, index);

            if (this.#balanceOf(right) > 0) {
                this.#set(this.#right, index, this.#rotateRight(right));
            }

            return this.#rotateLeft(index);
        }

        return index;
    }

    #reconnect(index, balanced, pathLength) {
        if (pathLength === 0) {
            this.#root = balanced;
            return;
        }

        const ancestor = this.#get(this.#path, pathLength - 1);

        if (this.#get(this.#left, ancestor) === index) {
            this.#set(this.#left, ancestor, balanced);
        } else {
            this.#set(this.#right, ancestor, balanced);
        }
    }

    insert(key, value) {
        key >>>= 0;
        value >>>= 0;

        if (this.#root === UNKNOWN) {
            this.#root = this.#allocateNode(key, value);
            return true;
        }

        let current = this.#root;
        let pathLength = 0;

        while (current !== UNKNOWN) {
            const currentKey = this.#get(this.#keys, current);

            if (key === currentKey) {
                this.#set(this.#values, current, value);
                return false;
            }

            this.#set(this.#path, pathLength++, current);

            current = key < currentKey
                ? this.#get(this.#left, current)
                : this.#get(this.#right, current);
        }

        const parent = this.#get(this.#path, pathLength - 1);
        const node = this.#allocateNode(key, value);

        if (key < this.#get(this.#keys, parent)) {
            this.#set(this.#left, parent, node);
        } else {
            this.#set(this.#right, parent, node);
        }

        while (pathLength > 0) {
            const index = this.#get(this.#path, --pathLength);
            const balanced = this.#rebalance(index);

            this.#reconnect(index, balanced, pathLength);
        }

        return true;
    }

    has(key) {
        key >>>= 0;

        let current = this.#root;

        while (current !== UNKNOWN) {
            const currentKey = this.#get(this.#keys, current);

            if (key === currentKey) return true;

            current = key < currentKey
                ? this.#get(this.#left, current)
                : this.#get(this.#right, current);
        }

        return false;
    }

    get(key) {
        key >>>= 0;

        let current = this.#root;

        while (current !== UNKNOWN) {
            const currentKey = this.#get(this.#keys, current);

            if (key === currentKey) return this.#get(this.#values, current);

            current = key < currentKey
                ? this.#get(this.#left, current)
                : this.#get(this.#right, current);
        }

        return undefined;
    }

    delete(key) {
        key >>>= 0;

        let current = this.#root;
        let pathLength = 0;

        while (current !== UNKNOWN) {
            const currentKey = this.#get(this.#keys, current);

            if (key === currentKey) break;

            this.#set(this.#path, pathLength++, current);

            current = key < currentKey
                ? this.#get(this.#left, current)
                : this.#get(this.#right, current);
        }

        if (current === UNKNOWN) return false;

        let left = this.#get(this.#left, current);
        let right = this.#get(this.#right, current);

        if (left !== UNKNOWN && right !== UNKNOWN) {
            this.#set(this.#path, pathLength++, current);

            let successor = right;

            while (this.#get(this.#left, successor) !== UNKNOWN) {
                this.#set(this.#path, pathLength++, successor);
                successor = this.#get(this.#left, successor);
            }

            this.#set(this.#keys, current, this.#get(this.#keys, successor));
            this.#set(this.#values, current, this.#get(this.#values, successor));

            const successorRight = this.#get(this.#right, successor);
            const successorParent = this.#get(this.#path, pathLength - 1);

            if (this.#get(this.#left, successorParent) === successor) {
                this.#set(this.#left, successorParent, successorRight);
            } else {
                this.#set(this.#right, successorParent, successorRight);
            }

            this.#releaseNode(successor);
        } else {
            const replacement = left !== UNKNOWN ? left : right;

            if (pathLength === 0) {
                this.#root = replacement;
            } else {
                const parent = this.#get(this.#path, pathLength - 1);

                if (this.#get(this.#left, parent) === current) {
                    this.#set(this.#left, parent, replacement);
                } else {
                    this.#set(this.#right, parent, replacement);
                }
            }

            this.#releaseNode(current);
        }

        while (pathLength > 0) {
            const index = this.#get(this.#path, --pathLength);
            const balanced = this.#rebalance(index);

            this.#reconnect(index, balanced, pathLength);
        }

        return true;
    }



    clear() {
        this.#memory.fillAll(this.#keys, 0);
        this.#memory.fillAll(this.#values, 0);
        this.#memory.fillAll(this.#left, UNKNOWN);
        this.#memory.fillAll(this.#right, UNKNOWN);
        this.#memory.fillAll(this.#height, 0);
        this.#memory.fillAll(this.#freeStack, 0);
        this.#memory.fillAll(this.#path, 0);

        this.#root = UNKNOWN;
        this.#length = 0;
        this.#nextIndex = 0;
        this.#freeLength = 0;
    }

    dispose() {
        this.#memory.free(this.#keys);
        this.#memory.free(this.#values);
        this.#memory.free(this.#left);
        this.#memory.free(this.#right);
        this.#memory.free(this.#height);
        this.#memory.free(this.#freeStack);
        this.#memory.free(this.#path);

        this.#root = UNKNOWN;
        this.#length = 0;
        this.#nextIndex = 0;
        this.#freeLength = 0;
    }

    get length() {
        return this.#length;
    }

    get capacity() {
        return this.#memory.length(this.#keys);
    }

    get root() {
        return this.#root;
    }
}
