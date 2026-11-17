import { SkipList } from "../src/index.js";
import Balloc from "balloc";

function runBenchmark() {
    const iterations = 1_000_000;
const memory = new Balloc(65535, "32u");
const list = new SkipList(memory, 0.34, 12345);

    console.log(`Iniciando teste de performance com ${iterations.toLocaleString()} operações...\n`);

    // Teste de inserção (insert)
    let start = performance.now();
    for (let i = 0; i < iterations; i++) {
        list.insert(i, i);
    }
    let duration = performance.now() - start;
    let opsPerSec = (iterations / (duration / 1000));
    let mOps = opsPerSec / 1_000_000;
    console.log(`${list.size} elementos na lista`);
    console.log(`[Teste de inserção - insert(key, value)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);

console.log(list.size);
console.log(list.inspectTopology());
console.log(list.profileSearch(500_000));
console.log(list.validateBottomLinks());


    // Teste de travessia (has)
    start = performance.now();
    for (let i = 0; i < iterations; i++) {
        if (!list.has(i)) console.log(`Erro retornado em ${i}`);
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${list.size} elementos na lista`);
    console.log(`[Teste de existencia com chaves existentes - has(key)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);

    start = performance.now();
    for (let i = 0; i < iterations; i++) {
        list.has(-i)    
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${list.size} elementos na lista`);
    console.log(`[Teste de existencia com chaves não existentes - has(-key)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);

    start = performance.now();
    for (let i = 0; i < iterations; i++) {
        list.get(i);
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${list.size} elementos na lista`);
    console.log(`[Teste de busca - get(key)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);


    // Teste de remoção (deleteFirst)
    start = performance.now();
    for (let i = 0; i < iterations; i++) {
        list.delete(i);
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${list.size} elementos na lista`);
    console.log(`[Teste de remoção - delete(key)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);
}


runBenchmark();