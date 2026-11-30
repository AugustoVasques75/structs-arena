import InterpolatedSkipList from "../src/index.js";

const iterations = Math.max(2, Number.parseInt(process.env.PERF_ITERATIONS ?? "1000000", 10) || 1_000_000);
const list = new InterpolatedSkipList({
    callback(indexA, valueA, indexB, valueB, index) {
        return valueA + (valueB - valueA) * ((index - indexA) / (indexB - indexA));
    }
});

function measure(label, operations, callback) {
    const start = performance.now();
    const result = callback();
    const duration = performance.now() - start;
    const opsPerSec = operations / (duration / 1000);
    console.log(`[${label}] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${(opsPerSec / 1_000_000).toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);
    return result;
}

console.log(`InterpolatedSkipList: benchmark with ${iterations.toLocaleString()} elements\n`);

measure("Insertion - insert(key, value)", iterations, () => {
    for (let i = 0; i < iterations; i++) list.insert(i * 2 + 0.25, i * 3);
});

console.log(`${list.size.toLocaleString()} stored elements\n`);

measure("Existing-key lookup - get(key)", iterations, () => {
    let checksum = 0;
    for (let i = 0; i < iterations; i++) checksum += list.get(i * 2 + 0.25);
    if (checksum !== (iterations - 1) * iterations * 1.5) throw new Error("Invalid checksum for existing-key lookup");
});

measure("Existence - has(key)", iterations, () => {
    for (let i = 0; i < iterations; i++) {
        if (!list.has(i * 2 + 0.25)) throw new Error(`Missing key: ${i}`);
    }
});

measure("Interpolation without consolidation - get(key, callback)", iterations - 1, () => {
    let checksum = 0;
    for (let i = 0; i < iterations - 1; i++) checksum += list.get(i * 2 + 1.25);
    if (!Number.isFinite(checksum)) throw new Error("Invalid interpolation checksum");
});

measure("Ordered iteration - entries()", iterations, () => {
    let count = 0;
    let previous = -Infinity;
    for (const [key] of list) {
        if (key <= previous) throw new Error(`Invalid ordering at key ${key}`);
        previous = key;
        count++;
    }
    if (count !== iterations) throw new Error(`Incorrect iteration count: ${count}`);
});

const keys = new Float64Array(iterations);
for (let i = 0; i < iterations; i++) keys[i] = i * 2 + 0.25;

measure("Batch removal - deleteMany(keys)", iterations, () => {
    const removed = list.deleteMany(keys);
    if (removed !== iterations) throw new Error(`Incorrect removal count: ${removed}`);
});

console.log(`\nFinal state: ${list.size} elements; height: ${list.height}`);
if (list.size !== 0) throw new Error("The list was not emptied after the benchmark");
