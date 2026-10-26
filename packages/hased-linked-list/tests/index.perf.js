import { HashedLinkedList } from "../src/index.js";

function runBenchmark() {
    const iterations = 1_000_000;
    const list = new HashedLinkedList(false, 16, "32u", 16);

    console.log(`Iniciando teste de performance com ${iterations.toLocaleString()} operações...\n`);

    // Teste de inserção (insert)
    let start = performance.now();
    for (let i = 0; i < iterations; i++) {
        list.insert(i);
    }
    let duration = performance.now() - start;
    let opsPerSec = (iterations / (duration / 1000));
    let mOps = opsPerSec / 1_000_000;
    console.log(`${list.length} elementos na lista`);
    console.log(`[Teste de inserção - insert()] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);

    // Teste de travessia (next)
    list.reset();
    start = performance.now();
    for (let i = 0; i < iterations; i++) {
        if ( list.next() !== i) console.log(`Erro retornado ${v} esperado ${i}`);
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${list.length} elementos na lista`);
    console.log(`[Teste de travessia - next()] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);


    // Teste de remoção (deleteFirst)
    start = performance.now();
    for (let i = 0; i < iterations; i++) {
        list.deleteFirst();
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${list.length} elementos na lista`);
    console.log(`[Teste de remoção - deleteFirst()] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);
}


runBenchmark();