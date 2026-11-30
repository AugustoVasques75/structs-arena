# @structs-arena/doubled-linked-list

A Balloc-backed doubly linked list with forward and backward cursor navigation, optional cyclic traversal, multiple cursors, and CBOR serialization.

## Installation

```bash
npm install @structs-arena/doubled-linked-list
```

## Usage

```js
import { DoubledLinkedList } from "@structs-arena/doubled-linked-list";

const list = new DoubledLinkedList();
list.insertTail("first");
list.insertTail("second");

console.log(list.current);
list.next();
console.log(list.current);
list.previous();
console.log(list.peekAfter());
console.log(list.length); // 2
```

## API overview

- Insert: `insertAfter`, `insertBefore`, `insertHead`, `insertTail`.
- Read or replace: `current`, `set`.
- Navigate: `next`, `previous`, `peekAfter`, `peekBefore`, `reset`.
- Remove: `delete`, `deleteBefore`, `deleteAfter`, `deleteHead`, `deleteTail`.
- Cursors: `createCursor`, `deleteCursor`, `setCursor`, `cloneCursor`.
- State: `tail`, `isCyclic`, `length`.
- Serialization: `dump`, `DoubledLinkedList.load`.
- `DoubledLinkedListFactory` creates lists that share a Balloc instance.

## License

MIT
