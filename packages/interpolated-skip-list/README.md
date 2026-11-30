# @structs-arena/interpolated-skip-list

A skip list for finite JavaScript `Number` keys, backed by Balloc and organized as Structure of Arrays (SoA). Values are stored in a separate dictionary.

This package is independent of `@structs-arena/skip-list`; the integer-keyed `SkipList` remains unchanged.

## Installation

```bash
npm install @structs-arena/interpolated-skip-list
```

## Basic usage

```js
import { InterpolatedSkipList } from "@structs-arena/interpolated-skip-list";

const list = new InterpolatedSkipList({
    callback(indexA, valueA, indexB, valueB, index, consolidate) {
        const ratio = (index - indexA) / (indexB - indexA);
        return consolidate(valueA + (valueB - valueA) * ratio);
    }
});

list.insertMany([[0.5, 10], [2.5, 30]]);
console.log(list.get(1.5)); // 20; interpolated and consolidated
console.log(list.get(1.5)); // 20; direct lookup
```

## Lookup contract

`get(key, callback?)` returns an existing value without invoking the callback. For a missing key, the callback receives the adjacent predecessor and successor:

```js
callback(indexA, valueA, indexB, valueB, index, consolidate)
```

The callback defines the value semantics; the data structure does not assume linear interpolation. Calling `consolidate(value)` inserts the computed value at the requested key and returns it. If either neighbor is absent, the lookup throws `RangeError`. A missing-key lookup without a callback throws `TypeError`.

## API

- `new InterpolatedSkipList(options)`: options are `callback`, `probability`, `seed`, `capacity`, and `maxLevel`.
- `insert(key, value)`, `insertMany(entries)`: insert or replace entries.
- `get(key, callback?)`: retrieve a value or invoke the interpolation callback.
- `has(key)`, `delete(key)`, `deleteMany(keys)`: membership and removal.
- `clear()`: remove all entries.
- `size`, `height`, `probability`: read-only state properties.
- `entries()`, `keys()`, `values()`, `[Symbol.iterator]()`: ordered iterators.

Keys must be finite JavaScript numbers. Negative values and fractions are supported; `NaN` and infinities are rejected. JavaScript treats `-0` and `0` as the same key.

## Storage model

- Keys: Balloc-managed `Float64Array` blocks.
- Forward links: Balloc-managed `Uint32Array` blocks with a fixed per-node level stride.
- Node heights: Balloc-managed `Uint8Array` blocks.
- Values: an `Object.create(null)` dictionary.
- Released node slots are tracked in a free stack and reused.

## License

MIT
