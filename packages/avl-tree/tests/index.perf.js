import { AVLTree } from "../src/index.js";
import Balloc from "balloc";

function report(label, operations, duration) {
    const opsPerSec = operations / (duration / 1000);
    console.log(`[${label}] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${(opsPerSec / 1_000_000).toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);
}

function runBenchmark() {
    const iterations = 1_000_000;
    const entries = Array.from({ length: iterations }, (_, key) => [key, key]);
    const keys = Array.from({ length: iterations }, (_, key) => key);
    const tree = new AVLTree();

    console.log(`Iniciando benchmark com ${iterations.toLocaleString()} operações...\\n`);

    let start = performance.now();
    for (const [key, value] of entries) tree.insert(key, value);
    let duration = performance.now() - start;
    console.log(`${tree.size} elementos na árvore`);
    report("insert individual (crescimento automático)", iterations, duration);
    console.log(tree.validate());

    start = performance.now();
    for (const key of keys) tree.hasTree(key);
    duration = performance.now() - start;
    report("hasTree (busca AVL)", iterations, duration);

    start = performance.now();
    for (const key of keys) tree.has(key);
    duration = performance.now() - start;
    report("has (índice auxiliar Object)", iterations, duration);

    let count = 0;
    start = performance.now();
    for (const entry of tree.inBetween(400_000, 600_000)) count++;
    duration = performance.now() - start;
    console.log(`${count} elementos percorridos`);
    report("inBetween (elementos efetivamente emitidos)", count, duration);

    start = performance.now();
    const removed = tree.deleteMany(keys);
    duration = performance.now() - start;
    report("deleteMany (remoção em lote)", removed, duration);
    console.log(tree.validate());

    const batchTree = new AVLTree(iterations);
    start = performance.now();
    const inserted = batchTree.insertMany(entries);
    duration = performance.now() - start;
    report("insertMany (capacidade pré-reservada)", inserted, duration);
    console.log(batchTree.validate());
}

runBenchmark();
