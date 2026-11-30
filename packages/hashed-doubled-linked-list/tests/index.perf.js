import { HashedDoubledLinkedList } from "../src/index.js";

function runBenchmark() {
    const iterations = 1_000_000;
    const list = new HashedDoubledLinkedList();

    console.log(`Starting performance test with ${iterations.toLocaleString()} operations...\n`);

    // Insertion test (insert)
    let start = performance.now();
    for (let i = 0; i < iterations; i++) {
        list.insertTail(i);
    }
    let duration = performance.now() - start;
    let opsPerSec = (iterations / (duration / 1000));
    let mOps = opsPerSec / 1_000_000;
    console.log(`${list.length} elements in the list`);
    console.log(`[Insertion test - insert()] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Time: ${duration.toFixed(2)}ms`);

    // Traversal test (next)
    list.reset();
    start = performance.now();
    for (let i = 0; i < iterations; i++) {
        if (!list.next()) console.log(`Error returned at ${i}`);
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${list.length} elements in the list`);
    console.log(`[Traversal test - next()] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Time: ${duration.toFixed(2)}ms`);


    // Removal test (deleteFirst)
    start = performance.now();
    for (let i = 0; i < iterations; i++) {
        list.deleteHead();
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${list.length} elements in the list`);
    console.log(`[Removal test - deleteFirst()] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Time: ${duration.toFixed(2)}ms`);
}


runBenchmark();