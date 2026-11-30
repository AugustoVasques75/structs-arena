import { SkipList } from "../src/index.js";
import Balloc from "balloc";

function runBenchmark() {
    const iterations = 1_000_000;
    const list = new SkipList(0.1);


    console.log(`Starting performance test with ${iterations.toLocaleString()} operations...\n`);

    // Insertion test (insert)
    let start = performance.now();
    for (let i = 0; i < iterations; i++) {
        list.insert(i, i);
    }
    let duration = performance.now() - start;
    let opsPerSec = (iterations / (duration / 1000));
    let mOps = opsPerSec / 1_000_000;
    console.log(`${list.count} elements in the list`);
    console.log(`[Insertion test - insert(key, value)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Time: ${duration.toFixed(2)}ms`);

    // Traversal test (has)
    start = performance.now();
    for (let i = 0; i < iterations; i++) {
        if (!list.has(i)) ;////console.log(`Error returned at ${i}`);
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${list.count} elements in the list`);
    console.log(`[Existence test with existing keys - has(key)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Time: ${duration.toFixed(2)}ms`);

    start = performance.now();
    for (let i = 0; i < iterations; i++) {
        list.get(i);
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${list.count} elements in the list`);
    console.log(`[Lookup test - get(key)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Time: ${duration.toFixed(2)}ms`);

    start = performance.now();
    for (let [key, value] of list) {
        if (key !== value) console.log(`error ${key}, ${value}`);
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${list.count} elements in the list`);
    console.log(`[Lookup test - *iterator(lane0)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Time: ${duration.toFixed(2)}ms`);




    // Removal test (deleteFirst)
    start = performance.now();
    for (let i = 0; i < iterations; i++) {
        list.delete(i);
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${list.count} elements in the list`);
    console.log(`[Removal test - delete(key)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Time: ${duration.toFixed(2)}ms`);

}


runBenchmark();