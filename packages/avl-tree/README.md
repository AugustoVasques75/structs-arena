# @structs-arena/avl-tree

An AVL tree for unsigned 32-bit integer keys. Node links and balance metadata are stored in typed arrays managed by Balloc; associated values are stored separately.

## Installation

```bash
npm install @structs-arena/avl-tree
```

## Usage

```js
import { AVLTree } from "@structs-arena/avl-tree";

const tree = new AVLTree();
tree.insert(10, "ten");
tree.insert(20, "twenty");
tree.insert(5, "five");

console.log(tree.get(10));        // "ten"
console.log(tree.has(20));        // true
console.log([...tree.inOrder()]); // [[5, "five"], [10, "ten"], [20, "twenty"]]

tree.delete(10);
console.log(tree.has(10)); // false
```

## API overview

- `new AVLTree(capacity?)`: create an empty tree. Initial capacity is rounded up to a power of two.
- `insert(key, value)`, `insertMany(entries)`: insert one or more key/value pairs.
- `get(key)`, `has(key)`, `hasTree(key)`: retrieve a value or test membership.
- `delete(key)`, `deleteMany(keys)`: remove entries.
- `inOrder()`, `preOrder()`, `postOrder()`: traverse the tree.
- `keys()`, `values()`, `entries()`: iterate over stored data.
- `inBetween(start, end, inclusive?)`: iterate over a key range.
- `dump()`, `AVLTree.load(data)`: serialize and restore using CBOR.
- `validate()`: check ordering, heights, balance factors, and size.

Keys must be integers in the unsigned 32-bit range.

## License

MIT
