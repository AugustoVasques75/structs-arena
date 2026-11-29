# @structs-arena/skip-list

A probabilistic skip list for unsigned integer keys. Node records are stored in a Balloc-managed contiguous arena; associated values are stored separately.

## Installation

```bash
npm install @structs-arena/skip-list
```

## Usage

```js
import { SkipList } from "@structs-arena/skip-list";

const list = new SkipList();
list.insert(10, "ten");
list.insert(20, "twenty");

console.log(list.get(10)); // "ten"
console.log(list.has(20)); // true

list.delete(10);
console.log(list.has(10)); // false
```

## API overview

- `new SkipList(probability?, seed?, size?)`: create a skip list.
- `insert(key, value)`, `get(key)`, `has(key)`, `delete(key)`: update and query entries.
- `clear()`, `purge()`: clear entries or reclaim unused structure.
- `entries()`, `keys()`, `values()`: iterate in key order.
- `count`, `height`, `probability`: inspect structure state.
- `dump()`, `SkipList.load(data)`: serialize and restore the structure.

## License

MIT
