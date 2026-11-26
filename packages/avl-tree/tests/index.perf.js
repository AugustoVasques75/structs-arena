import { AVLTree } from "../src/index.js";
import Balloc from "balloc";

function runBenchmark() {
    const iterations = 1_000_000;
    const tree = new AVLTree();

    console.log(`Iniciando teste de performance com ${iterations.toLocaleString()} operações...\n`);

    // Teste de inserção (insert)
    let start = performance.now();
    for (let i = 0; i < iterations; i++) {
        tree.insert(i, i);
    }
    let duration = performance.now() - start;
    let opsPerSec = (iterations / (duration / 1000));
    let mOps = opsPerSec / 1_000_000;
    console.log(`${tree.size} elementos na lista`);
    console.log(`[Teste de inserção - insert(key, value)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);

    console.log("Inicializando Validador");
    console.log(tree.validate());
    


    // Teste de travessia (has)
    start = performance.now();
    for (let i = 0; i < iterations; i++) {
        tree.has(i);
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${tree.size} elementos na lista`);
    console.log(`[Teste de existencia com chaves existentes - has(key)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);


start = performance.now();
let count = 0;
for (const [key, value] of tree.inBetween(400_000, 600_000)) {
    count++;
}

duration = performance.now() - start;
opsPerSec =(iterations / (duration / 1000));
mOps = opsPerSec / 1_000_000;

console.log(`${count} elementos percorridos`);
console.log(`[Teste de intervalo - inBetween(start, end)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);



    // Teste de remoção (deleteFirst)
    start = performance.now();
    for (let i = 0; i < iterations; i++) {
        tree.delete(i);
    }
    duration = performance.now() - start;
    opsPerSec = (iterations / (duration / 1000));
    mOps = opsPerSec / 1_000_000;
    console.log(`${tree.size} elementos na lista`);
    console.log(`[Teste de remoção - delete(key)] ${opsPerSec.toLocaleString(undefined, { maximumFractionDigits: 2 })} ops/sec (${mOps.toFixed(2)} MOps/s) - Tempo: ${duration.toFixed(2)}ms`);
    
    console.log("Inicializando Validador");
    console.log(tree.validate());
}


runBenchmark();