# @structs-arena/hashed-doubled-linked-list

A doubly linked list with hash-based value lookup and Balloc-managed index storage. It supports bidirectional cursor navigation, optional cyclic traversal, multiple cursors, and CBOR serialization.

## Installation

```bash
npm install @structs-arena/hashed-doubled-linked-list
```

## Usage

```js
import { HashedDoubledLinkedList } from "@structs-arena/hashed-doubled-linked-list";

const list = new HashedDoubledLinkedList();
list.insertTail("first");
list.insertTail("second");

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
- Serialization: `dump`, `HashedDoubledLinkedList.load`.
- `HashedDoubledLinkedListFactory` creates lists that share a Balloc instance.

## License

MIT
