# Structs Arena

Structs Arena is a collection of JavaScript data structures built around compact, index-based storage and memory management with [Balloc](https://www.npmjs.com/package/balloc).

The repository is an npm-workspaces monorepo. Each data structure is maintained and published as an independent package under the `@structs-arena` scope.

## Packages

| Package | Description |
| --- | --- |
| [`@structs-arena/avl-tree`](packages/avl-tree) | AVL tree for unsigned 32-bit integer keys. |
| [`@structs-arena/doubled-linked-list`](packages/doubled-linked-list) | Doubly linked list with cursor navigation and optional cyclic traversal. |
| [`@structs-arena/hashed-linked-list`](packages/hashed-linked-list) | Singly linked list with hash-based value lookup and cursor navigation. |
| [`@structs-arena/hashed-doubled-linked-list`](packages/hashed-doubled-linked-list) | Doubly linked list with hash-based value lookup and cursor navigation. |
| [`@structs-arena/linked-list`](packages/linked-list) | Singly linked list with cursor navigation and optional cyclic traversal. |
| [`@structs-arena/skip-list`](packages/skip-list) | Probabilistic skip list for unsigned integer keys. |
| [`@structs-arena/interpolated-skip-list`](packages/interpolated-skip-list) | Skip list for finite floating-point keys with callback-driven interpolation. |

Each package directory contains its own README with installation instructions, examples, and an API overview.

## Requirements

- Node.js 20 or newer.
- npm with workspace support.

## Installation

Install the monorepo dependencies:

```bash
npm install
```

Install an individual package from npm:

```bash
npm install @structs-arena/avl-tree
```

## Development

Run the complete unit-test suite with Vitest:

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

Run the performance scripts:

```bash
npm run perf
```

Run one workspace package's tests:

```bash
npm test --workspace=@structs-arena/avl-tree
```

## Design notes

The packages favor index-based node relationships and typed-array storage over allocating a JavaScript object for every node. Depending on the structure, node metadata is stored using Array of Structures (AoS) or Structure of Arrays (SoA) layouts. Balloc manages the underlying memory blocks.

Some structures reuse other workspace packages; those dependencies are declared in the corresponding package manifests.

## License

MIT. See [LICENSE](LICENSE).
