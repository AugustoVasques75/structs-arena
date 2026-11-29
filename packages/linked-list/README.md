# @structs-arena/linked-list

A Balloc-backed singly linked list with cursor navigation, optional cyclic traversal, multiple cursors, and CBOR serialization.

## Installation

```bash
npm install @structs-arena/linked-list
```

## Usage

```js
import { LinkedList } from "@structs-arena/linked-list";

const list = new LinkedList();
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
- Serialization: `dump`, `LinkedList.load`.
- `LinkedListFactory` creates lists that share a Balloc instance.

## License

MIT
