# InterpolatedSkipList

A skip list for finite JavaScript \`Number\` keys, backed by Balloc 2.0.1 and organized as Structure of Arrays (SoA). Values are kept in an \`Object.create(null)\` dictionary.

This package is independent of \`@structs-arena/skip-list\`. The existing integer-keyed SkipList remains unchanged.

## Installation

Within the monorepo workspace:

\`\`\`js
import InterpolatedSkipList from "@structs-arena/interpolated-skip-list";
\`\`\`

## Basic usage

\`\`\`js
import InterpolatedSkipList from "@structs-arena/interpolated-skip-list";

const list = new InterpolatedSkipList({
    callback(indexA, valueA, indexB, valueB, index, consolidate) {
        const ratio = (index - indexA) / (indexB - indexA);
        return consolidate(valueA + (valueB - valueA) * ratio);
    }
});

list.insertMany([[0.5, 10], [2.5, 30]]);

list.get(1.5); // 20; result is consolidated
list.get(1.5); // 20; direct lookup, callback is not called again
\`\`\`

## Lookup contract

\`get(index, callback?)\` behaves as follows:

1. If \`index\` exists, its stored value is returned directly. The callback is not invoked.
2. If the key is missing, the callback receives the immediately adjacent predecessor and successor:
   \`callback(indexA, valueA, indexB, valueB, index, consolidate)\`.
3. \`consolidate(value)\` inserts \`value\` at the requested key and returns that value. Calling it is optional.
4. If either neighbor is absent, lookup throws \`RangeError\`. This implementation does not perform one-sided extrapolation.
5. A callback can be supplied in the constructor or directly to \`get\`. A missing-key lookup without a callback throws \`TypeError\`.

The callback defines the value semantics. The data structure does not assume linear interpolation or any other mathematical model; it only provides the bracketing keys and values.

## API

| Member | Description |
|---|---|
| \`new InterpolatedSkipList(options)\` | Creates a list. Options: \`callback\`, \`probability\`, \`seed\`, \`capacity\`, \`maxLevel\`. |
| \`insert(key, value)\` | Inserts or replaces a finite numeric key. Returns the list. |
| \`insertMany(entries)\` | Inserts [key, value] pairs as a batch. Duplicate keys in the batch use the last supplied value. Returns the list. |
| \`get(key, callback?)\` | Reads an existing value or invokes the interpolation callback. |
| \`has(key)\` | Tests whether a key exists. |
| \`delete(key)\` | Removes a key; returns whether it existed. |
| \`deleteMany(keys)\` | Removes unique keys from an iterable and returns the number removed. |
| \`clear()\` | Removes all entries and resets the structure. Returns the list. |
| \`size\` | Number of stored entries. |
| \`height\` | Current number of active skip-list levels. |
| \`probability\` | Promotion probability. |
| \`entries()\`, \`keys()\`, \`values()\` | Ordered iterators. |
| \`[Symbol.iterator]()\` | Same as \`entries()\`. |

Keys must be finite JavaScript numbers. Negative values, fractions, and the full finite double-precision range are accepted. \`NaN\` and infinities are rejected. As with JavaScript numeric equality, \`-0\` and \`0\` represent the same key.

## Storage model

- Keys: \`Float64Array\` blocks allocated by Balloc.
- Forward links: \`Uint32Array\` blocks allocated by Balloc, with a fixed per-node level stride.
- Node heights: \`Uint8Array\` blocks allocated by Balloc.
- Values: \`Object.create(null)\`, keyed by the canonical string representation of each numeric key.
- Released node slots are tracked in a Balloc-managed free stack and reused.
- The key, height, and link blocks grow together when the node arena reaches capacity.

\`insertMany\` validates the batch before applying it, coalesces duplicate keys using last-write-wins semantics, and sorts the batch by key before insertion. \`deleteMany\` validates all keys before applying removals.

The original \`@structs-arena/skip-list\` package is preserved and is not replaced or deprecated by this package.
