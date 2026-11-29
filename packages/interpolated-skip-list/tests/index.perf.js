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

console.log(`InterpolatedSkipList: benchmark com ${iterations.toLocaleString()} elementos\n`);

measure("Inserção - insert(key, value)", iterations, () => {
    for (let i = 0; i < iterations; i++) list.insert(i * 2 + 0.25, i * 3);
});

console.log(`${list.size.toLocaleString()} elementos armazenados\n`);

measure("Busca existente - get(key)", iterations, () => {
    let checksum = 0;
    for (let i = 0; i < iterations; i++) checksum += list.get(i * 2 + 0.25);
    if (checksum !== (iterations - 1) * iterations * 1.5) throw new Error("Checksum inválido na busca existente");
});

measure("Existência - has(key)", iterations, () => {
    for (let i = 0; i < iterations; i++) {
        if (!list.has(i * 2 + 0.25)) throw new Error(`Chave ausente: ${i}`);
    }
});

measure("Interpolação sem consolidação - get(key, callback)", iterations - 1, () => {
    let checksum = 0;
    for (let i = 0; i < iterations - 1; i++) checksum += list.get(i * 2 + 1.25);
    if (!Number.isFinite(checksum)) throw new Error("Checksum inválido na interpolação");
});

measure("Iteração ordenada - entries()", iterations, () => {
    let count = 0;
    let previous = -Infinity;
    for (const [key] of list) {
        if (key <= previous) throw new Error(`Ordem inválida na chave ${key}`);
        previous = key;
        count++;
    }
    if (count !== iterations) throw new Error(`Quantidade iterada incorreta: ${count}`);
});

const keys = new Float64Array(iterations);
for (let i = 0; i < iterations; i++) keys[i] = i * 2 + 0.25;

measure("Remoção em lote - deleteMany(keys)", iterations, () => {
    const removed = list.deleteMany(keys);
    if (removed !== iterations) throw new Error(`Quantidade removida incorreta: ${removed}`);
});

console.log(`\nEstado final: ${list.size} elementos; altura: ${list.height}`);
if (list.size !== 0) throw new Error("A lista não foi esvaziada após o benchmark");
