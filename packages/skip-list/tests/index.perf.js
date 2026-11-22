import { SkipList } from "../src/index.js";
import Balloc from "balloc";

function runBenchmark() {
    const iterations = 1_000_000;
    const list = new SkipList(0.1);


    console.log(`Iniciando teste de performance com ${iterations.toLocaleString()} operações...\n`);

    // Teste de inserção (insert)
    let start = performance.now();
    for (let i = 0; i < iterations; i++) {
        list.insert(i, i);
    }
    let duration = performance.now() - start;
    let opsPerSec = (iterations / (duration / 1000));
    let mOps = opsPerSec / 1_000_000;
    console.log(`${list.count} elementos na lista`);
    console.log(`[Teste de inserção - insert(key, value)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);

    // Teste de travessia (has)
    start = performance.now();
    for (let i = 0; i < iterations; i++) {
        if (!list.has(i)) ;////console.log(`Erro retornado em ${i}`);
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${list.count} elementos na lista`);
    console.log(`[Teste de existencia com chaves existentes - has(key)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);

    start = performance.now();
    for (let i = 0; i < iterations; i++) {
        list.get(i);
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${list.count} elementos na lista`);
    console.log(`[Teste de busca - get(key)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);

    start = performance.now();
    for (let [key, value] of list) {
        if (key !== value) console.log(`error ${key}, ${value}`);
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${list.count} elementos na lista`);
    console.log(`[Teste de busca - *iterator(lane0)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);




    // Teste de remoção (deleteFirst)
    start = performance.now();
    for (let i = 0; i < iterations; i++) {
        list.delete(i);
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${list.count} elementos na lista`);
    console.log(`[Teste de remoção - delete(key)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);

}


runBenchmark();