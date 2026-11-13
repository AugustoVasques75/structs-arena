import Balloc from "balloc";
import { decode, encode } from "cbor-x";

import {SkipList} from "../src/index"


// ============================================================
// SkipList — Inserção, atualização e recuperação
// ============================================================

describe("SkipList — inserção", () => {
    let list;

    beforeEach(() => {
        list = new SkipList(0.5);
    });

    it("insere e recupera uma chave", () => {
        list.insert(10, 100);
        expect(list.get(10)).toBe(100);
    });

    it("atualiza valores sem duplicar chaves", () => {
        list.insert(10, 100);
        list.insert(10, 200);

        expect(list.get(10)).toBe(200);
        expect(list.size).toBe(1);
    });

    it("preserva os valores de outras chaves", () => {
        list.insert(10, 100);
        list.insert(20, 200);
        list.insert(30, 300);

        expect(list.get(10)).toBe(100);
        expect(list.get(20)).toBe(200);
        expect(list.get(30)).toBe(300);
    });

    it("insere chaves fora de ordem", () => {
        for (const key of [50, 10, 80, 30, 20, 70, 40, 60]) {
            list.insert(key, key * 10);
        }

        let l = [];
        for (const key of list.keys()) {
            l.push(key);
        }

        expect(l).toEqual([
            10, 20, 30, 40, 50, 60, 70, 80
        ]);
    });

    it("não duplica chaves", () => {
        list.insert(10, 100);
        list.insert(20, 200);
        list.insert(10, 300);
        list.insert(20, 400);

        expect([...list.entries()]).toEqual([
            [10, 300],
            [20, 400]
        ]);

        expect(list.size).toBe(2);
    });

    it("distingue chave inexistente de valor zero", () => {
        list.insert(10, 0);

        expect(list.has(10)).toBe(true);
        expect(list.has(20)).toBe(false);
        expect(list.get(10)).toBe(0);
    });

    it("aceita chaves consecutivas", () => {
        for (let i = 0; i < 1000; i++) {
            list.insert(i, i * 2);
        }

        for (let i = 0; i < 1000; i++) {
            expect(list.get(i)).toBe(i * 2);
        }

        expect(list.size).toBe(1000);
    });

    it("aceita inserções repetidas sem alterar a quantidade", () => {
        for (let i = 0; i < 100; i++) {
            list.insert(10, i);
        }

        expect(list.size).toBe(1);
        expect(list.get(10)).toBe(99);
    });
});


// ============================================================
// SkipList — Ordenação e integridade estrutural
// ============================================================

describe("SkipList — estrutura", () => {
    let list;

    beforeEach(() => {
        list = new SkipList(0.5);
    });

    it("mantém o nível zero ordenado", () => {
        for (let i = 999; i >= 0; i--) {
            list.insert(i, i);
        }

        const keys = [...list.keys()];

        expect(keys).toHaveLength(1000);
        expect(keys).toEqual(
            Array.from({ length: 1000 }, (_, i) => i)
        );
    });

    it("mantém todos os níveis ordenados", () => {
        for (let i = 999; i >= 0; i--) {
            list.insert(i, i);
        }

        const structure = list.inspect();

        for (const level of structure.levels) {
            expect(level.keys).toEqual(
                [...level.keys].sort((a, b) => a - b)
            );
        }
    });

    it("mantém os nós superiores presentes no nível zero", () => {
        for (let i = 0; i < 1000; i++) {
            list.insert(i, i);
        }

        const structure = list.inspect();
        const levelZero = new Set(structure.levels[0].handlers);

        for (const level of structure.levels.slice(1)) {
            for (const handler of level.handlers) {
                expect(levelZero.has(handler)).toBe(true);
            }
        }
    });

    it("não apresenta ciclos nos níveis", () => {
        for (let i = 0; i < 1000; i++) {
            list.insert(i, i);
        }

        const structure = list.inspect();

        for (const level of structure.levels) {
            expect(new Set(level.handlers).size).toBe(level.handlers.length);
        }
    });

    it("mantém a altura dos nós compatível com sua ocupação", () => {
        for (let i = 0; i < 100; i++) {
            list.insert(i, i);
        }

        const structure = list.inspect();

        for (const node of structure.nodes) {
            expect(node.height).toBe(node.occupied - 2);
        }
    });

    it("mantém os ponteiros dentro do conjunto de handlers válidos", () => {
        for (let i = 0; i < 1000; i++) {
            list.insert(i, i);
        }

        const structure = list.inspect();
        const validHandlers = new Set(structure.nodes.map(n => n.handler));
        validHandlers.add(structure.head);

        for (const node of structure.nodes) {
            for (const pointer of node.pointers) {
                if (pointer !== 0xFFFFFFFF) {
                    expect(validHandlers.has(pointer)).toBe(true);
                }
            }
        }
    });

    it("mantém o contador sincronizado com o nível zero", () => {
        for (let i = 0; i < 500; i++) {
            list.insert(i, i);
        }

        expect(list.size).toBe(list.inspect().levels[0].keys.length);
    });

    it("não altera a estrutura ao atualizar uma chave", () => {
        for (let i = 0; i < 100; i++) {
            list.insert(i, i);
        }

        const before = list.inspect();

        list.insert(50, 9999);

        const after = list.inspect();

        expect(after.size).toBe(before.size);
        expect(after.height).toBe(before.height);
        expect(list.get(50)).toBe(9999);
    });
});


// ============================================================
// SkipList — Distribuição probabilística
// ============================================================

describe("SkipList — distribuição dos níveis", () => {
    function createRandom(seed = 0x12345678) {
        let state = seed >>> 0;

        return () => {
            state ^= state << 13;
            state ^= state >>> 17;
            state ^= state << 5;
            state >>>= 0;

            return state / 0x100000000;
        };
    }

    function randomLevel(probability, random) {
        let level = 0;

        while (random() < probability) level++;

        return level;
    }

    it.each([0.25, 0.5, 0.75])(
        "produz distribuição geométrica para p=%s",
        probability => {
            const samples = 100_000;
            const random = createRandom();
            const counts = new Array(10).fill(0);

            for (let i = 0; i < samples; i++) {
                const level = randomLevel(probability, random);

                if (level < counts.length) counts[level]++;
            }

            for (let level = 0; level < 8; level++) {
                const observed = counts[level] / samples;
                const expected = (1 - probability) * probability ** level;

                expect(Math.abs(observed - expected)).toBeLessThan(0.01);
            }
        }
    );

    it("permite nível zero", () => {
        expect(randomLevel(0.5, () => 0.9)).toBe(0);
    });

    it("produz níveis crescentes", () => {
        const values = [0.1, 0.2, 0.3, 0.9];
        let index = 0;

        expect(randomLevel(0.5, () => values[index++])).toBe(3);
    });

    it("não produz níveis negativos", () => {
        const random = createRandom();

        for (let i = 0; i < 10000; i++) {
            expect(randomLevel(0.5, random)).toBeGreaterThanOrEqual(0);
        }
    });
});


// ============================================================
// SkipList — fastLn
// ============================================================

describe("SkipList — fastLn", () => {
    it.each([
        [0, 0],
        [1, 0],
        [2, Math.log(2)],
        [4, Math.log(4)],
        [8, Math.log(8)],
        [16, Math.log(16)],
        [256, Math.log(256)],
        [1024, Math.log(1024)]
    ])("calcula fastLn(%s)", (n, expected) => {
        expect(SkipList.fastLn(n)).toBeCloseTo(expected, 10);
    });

    it("funciona próximo de 2^31", () => {
        for (const n of [2 ** 31 - 1, 2 ** 31, 2 ** 31 + 1]) {
            expect(SkipList.fastLn(n)).toBeCloseTo(Math.log(n), 6);
        }
    });

    it("funciona próximo de 2^32", () => {
        for (const n of [2 ** 32 - 2, 2 ** 32 - 1, 2 ** 32]) {
            expect(SkipList.fastLn(n)).toBeCloseTo(Math.log(n), 6);
        }
    });

    it("mantém monotonicidade", () => {
        let previous = -Infinity;

        for (let n = 1; n <= 100_000; n++) {
            const current = SkipList.fastLn(n);

            expect(current).toBeGreaterThanOrEqual(previous);
            previous = current;
        }
    });

    it("não retorna NaN para entradas válidas", () => {
        for (const n of [1, 2, 10, 100, 1000, 1000000, 2 ** 32]) {
            expect(Number.isNaN(SkipList.fastLn(n))).toBe(false);
        }
    });
});


// ============================================================
// Balloc — Contrato de armazenamento
// ============================================================

describe("Balloc — integração", () => {
    let memory;

    beforeEach(() => {
        memory = new Balloc(1024, "64u");
    });

    it("preserva handlers em slots de 64 bits", () => {
        const handler = memory.alloc(4);

        const value = 0x100000001;

        expect(memory.push(handler, value)).toBe(true);
        expect(memory.get(handler, 0)).toBe(value);
    });

    it("mantém capacidade e ocupação independentes", () => {
        const handler = memory.alloc(8);

        expect(memory.occupied(handler)).toBe(0);
        expect(memory.length(handler)).toBe(8);
    });

    it("não permite set em posições não ocupadas", () => {
        const handler = memory.alloc(8);

        expect(memory.set(handler, 0, 123)).toBe(false);
        expect(memory.occupied(handler)).toBe(0);
    });

    it("permite inicializar posições com fill", () => {
        const handler = memory.alloc(8);

        memory.fill(handler, 0xFFFFFFFF, 0, 5);

        expect(memory.occupied(handler)).toBe(5);

        for (let i = 0; i < 5; i++) {
            expect(memory.get(handler, i)).toBe(0xFFFFFFFF);
        }
    });

    it("não altera ocupação ao sobrescrever posições", () => {
        const handler = memory.alloc(8);

        memory.fill(handler, 0xFFFFFFFF, 0, 5);
        memory.set(handler, 2, 123);

        expect(memory.occupied(handler)).toBe(5);
        expect(memory.get(handler, 2)).toBe(123);
    });

    it("exige capacidade suficiente para KEY, VALUE e lanes", () => {
        const handler = memory.alloc(5);

        expect(memory.push(handler, 10)).toBe(true);
        expect(memory.push(handler, 20)).toBe(true);
        expect(memory.push(handler, 30)).toBe(true);
        expect(memory.push(handler, 40)).toBe(true);
        expect(memory.push(handler, 50)).toBe(true);
        expect(memory.push(handler, 60)).toBe(false);
    });

    it("mantém handlers como inteiros seguros", () => {
        const handler = memory.alloc();

        expect(Number.isSafeInteger(handler)).toBe(true);
        expect(handler).toBeGreaterThanOrEqual(0);
    });
});


// ============================================================
// SkipList — Parâmetros e limites
// ============================================================

describe("SkipList — limites", () => {
    it.each([0, 1, -0.1, 1.1, NaN, Infinity, -Infinity])(
        "rejeita probabilidade inválida: %s",
        probability => {
            expect(() => new SkipList(probability)).toThrow(RangeError);
        }
    );

    it("aceita probabilidade padrão", () => {
        expect(() => new SkipList()).not.toThrow();
    });

    it("aceita o limite inferior de chave Uint32", () => {
        const list = new SkipList();

        list.insert(0, 0);

        expect(list.get(0)).toBe(0);
    });

    it("aceita o limite superior de chave Uint32", () => {
        const list = new SkipList();

        list.insert(0xFFFFFFFF, 0xFFFFFFFF);

        expect(list.get(0xFFFFFFFF)).toBe(0xFFFFFFFF);
    });

    it.each([-1, 1.5, NaN, Infinity, 0x100000000])(
        "rejeita chave inválida: %s",
        key => {
            const list = new SkipList();

            expect(() => list.insert(key, 10)).toThrow(RangeError);
        }
    );

    it("mantém integridade após grande volume de inserções", () => {
        const list = new SkipList();

        for (let i = 0; i < 100_000; i++) {
            list.insert(i, i * 2);
        }

        expect(list.size).toBe(100_000);
        expect(list.get(0)).toBe(0);
        expect(list.get(50_000)).toBe(100_000);
        expect(list.get(99_999)).toBe(199_998);
        expect(list.get(100_000)).toBeUndefined();
    });
});
