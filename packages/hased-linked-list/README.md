# @structs-arena/hashed-linked-list

A singly linked list with hash-based value lookup and Balloc-managed index storage. It supports cursor navigation, optional cyclic traversal, multiple cursors, and CBOR serialization.

## Installation

```bash
npm install @structs-arena/hashed-linked-list
```

## Usage

```js
import { HashedLinkedList } from "@structs-arena/hashed-linked-list";

const list = new HashedLinkedList();
list.insertTail("first");
list.insertTail("second");

console.log(list.current);
list.next();
console.log(list.current);
console.log(list.length); // 2
```

## API overview

- Insert: `insertHead`, `insertTail`, `insertNext`.
- Read or replace: `current`, `set`.
- Navigate: `next`, `peek`, `reset`.
- Remove: `deleteNext`, `deleteHead`.
- Cursors: `createCursor`, `deleteCursor`, `setCursor`, `cloneCursor`.
- State: `head`, `tail`, `isCyclic`, `length`.
- Serialization: `dump`, `HashedLinkedList.load`.
- `HashedLinkedListFactory` creates lists that share a Balloc instance.

## License

MIT
