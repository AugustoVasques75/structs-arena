
import { describe, it, expect } from "vitest";
import { SkipList, SkipListDeserializationError } from "../src/index.js";



const UNKNOWN = 0xFFFFFFFF >>> 0;
const IS_HEAD = 0xFFFFFFFE >>> 0;

const KEY = 0;
const NEXT = 1;
const BOTTOM = 2;
const HEIGHT = 3;
const STRIDE = 4;
const HEAD = 0;

function create(probability = 0.25, seed = 12345, size = 4096) {
    const list = new SkipList(probability, seed, size);
    return list;
}

// Instrumentação estrutural independente da implementação.
// Como #arena é privado, a inspeção usa a API pública disponível
// somente se a implementação expuser os dados. Caso contrário,
// os testes funcionais continuam aplicáveis.

function inspect(list) {
    const memory = list.__memory;
    const arena = list.__arena;

    if (!memory || !arena) {
        throw new Error("A arena não está exposta para inspeção.");
    }

    return memory.withView(arena, view => {
        const nodes = [];
        const heads = [];
        const visited = new Set();

        let cursor = HEAD;

        while (cursor !== UNKNOWN) {
            if (visited.has(cursor)) {
                throw new Error(`Ciclo NEXT detectado no offset ${cursor}`);
            }

            visited.add(cursor);

            const node = {
                offset: cursor,
                key: view[cursor + KEY],
                next: view[cursor + NEXT],
                bottom: view[cursor + BOTTOM],
                height: view[cursor + HEIGHT]
            };

            nodes.push(node);

            if (node.key === IS_HEAD) heads.push(node);

            cursor = node.next;
        }

        return { nodes, heads, view };
    });
}

function assertSorted(nodes) {
    const keys = nodes
        .filter(node => node.key !== IS_HEAD)
        .map(node => node.key);

    expect(keys).toEqual([...keys].sort((a, b) => a - b));
    expect(new Set(keys).size).toBe(keys.length);
}

describe("SkipList — integridade estrutural", () => {

    describe("Alocação", () => {
        it("inicializa o HEAD raiz", () => {
            const list = create();

            expect(list.count).toBe(1);
            expect(list.height).toBe(1);
        });

        it("mantém a contagem de slots após inserção", () => {
            const list = create();

            list.insert(10, "A");

            expect(list.count).toBe(2);
        });

        it("não aumenta a contagem ao atualizar uma chave", () => {
            const list = create();

            list.insert(10, "A");
            const count = list.count;

            list.insert(10, "B");

            expect(list.count).toBe(count);
        });
    });

    describe("Níveis e HEADs", () => {
        it("mantém a altura inicial em zero", () => {
            const list = create(0);

            list.insert(10, "A");

            expect(list.height).toBe(1);
        });

        it("mantém a altura máxima limitada pela altura dos nós", () => {
            const list = create(1);

            for (let i = 0; i < 100; i++) {
                list.insert(i, i);
            }

            expect(list.height).toBeGreaterThanOrEqual(1);
            expect(list.height).toBeLessThan(102);
        });

        it("mantém a determinabilidade da altura com a mesma seed", () => {
            const a = create(0.5, 12345);
            const b = create(0.5, 12345);

            for (let i = 0; i < 100; i++) {
                a.insert(i, i);
                b.insert(i, i);
            }

            expect(a.height).toBe(b.height);
            expect(a.count).toBe(b.count);
        });
    });

    describe("Inserção estrutural", () => {
        it("preserva a ordenação em inserções ascendentes", () => {
            const list = create(0);

            for (let i = 0; i < 100; i++) {
                list.insert(i, i);
            }

            expect([...list.keys()]).toEqual(
                Array.from({ length: 100 }, (_, i) => i)
            );
        });

        it("preserva a ordenação em inserções descendentes", () => {
            const list = create(0);

            for (let i = 99; i >= 0; i--) {
                list.insert(i, i);
            }

            expect([...list.keys()]).toEqual(
                Array.from({ length: 100 }, (_, i) => i)
            );
        });

        it("preserva a ordenação em inserções intercaladas", () => {
            const list = create(0);

            for (const key of [50, 10, 90, 30, 70, 20, 80, 40, 60]) {
                list.insert(key, key);
            }

            expect([...list.keys()]).toEqual(
                [10, 20, 30, 40, 50, 60, 70, 80, 90]
            );
        });

        it("não cria chaves duplicadas", () => {
            const list = create(0);

            list.insert(10, "A");
            list.insert(10, "B");
            list.insert(10, "C");

            expect([...list.keys()]).toEqual([10]);
            expect(list.count).toBe(2);
            expect(list.get(10)).toBe("C");
        });
    });

    describe("Remoção estrutural", () => {
        it("libera o slot de um nó removido", () => {
            const list = create(0);

            list.insert(10, "A");
            const count = list.count;

            list.delete(10);

            expect(list.count).toBeLessThanOrEqual(count);
            expect(list.has(10)).toBe(false);
        });

        it("remove nós em posições consecutivas", () => {
            const list = create(0);

            for (let i = 0; i < 10; i++) list.insert(i, i);
            for (let i = 0; i < 10; i++) list.delete(i);

            expect([...list]).toEqual([]);
        });

        it("permite reutilizar slots removidos", () => {
            const list = create(0);

            for (let i = 0; i < 20; i++) list.insert(i, i);
            for (let i = 0; i < 20; i++) list.delete(i);

            const count = list.count;

            for (let i = 100; i < 120; i++) list.insert(i, i);

            expect(list.count).toBeLessThanOrEqual(count + 20);
            expect([...list.keys()]).toEqual(
                Array.from({ length: 20 }, (_, i) => i + 100)
            );
        });
    });

    describe("Purge", () => {
        it("remove HEADs vazios", () => {
            const list = create(0);

            for (let i = 0; i < 20; i++) list.insert(i, i);
            for (let i = 0; i < 20; i++) list.delete(i);

            list.purge();

            expect(list.height).toBe(1);
        });

        it("não altera uma lista com elementos", () => {
            const list = create(0);

            for (let i = 0; i < 20; i++) list.insert(i, i);

            const before = [...list];

            list.purge();

            expect([...list]).toEqual(before);
        });
    });

    describe("Limpeza", () => {
        it("restaura a estrutura inicial", () => {
            const list = create(0);

            for (let i = 0; i < 20; i++) list.insert(i, i);

            list.clear();

            expect(list.count).toBe(1);
            expect(list.height).toBe(1);
            expect([...list]).toEqual([]);
        });

        it("permite reutilização após clear", () => {
            const list = create(0);

            list.insert(10, "A");
            list.clear();
            list.insert(20, "B");

            expect([...list]).toEqual([[20, "B"]]);
        });
    });

    describe("SkipList iterators", () => {
        let list;

        beforeEach(() => {
            list = new SkipList();
        });

        const populate = () => {
            for (let i = 0; i < 100; i++) {
                list.insert(i, `value-${i}`);
            }
        };

        it("entries() should return ordered key-value pairs", () => {
            populate();

            expect([...list.entries()]).toEqual(
                Array.from({ length: 100 }, (_, i) => [i, `value-${i}`])
            );
        });

        it("keys() should return ordered keys", () => {
            populate();

            expect([...list.keys()]).toEqual(
                Array.from({ length: 100 }, (_, i) => i)
            );
        });

        it("values() should return values in key order", () => {
            populate();

            expect([...list.values()]).toEqual(
                Array.from({ length: 100 }, (_, i) => `value-${i}`)
            );
        });

        it("[Symbol.iterator]() should behave like entries()", () => {
            populate();

            expect([...list]).toEqual([...list.entries()]);
        });

        it("should return empty iterators when the list is empty", () => {
            expect([...list.entries()]).toEqual([]);
            expect([...list.keys()]).toEqual([]);
            expect([...list.values()]).toEqual([]);
            expect([...list]).toEqual([]);
        });

        it("should preserve ordering after deletions", () => {
            populate();

            for (let i = 0; i < 100; i += 2) {
                list.delete(i);
            }

            expect([...list.keys()]).toEqual(
                Array.from({ length: 50 }, (_, i) => i * 2 + 1)
            );
        });

        it("should preserve key-value associations after deletions", () => {
            populate();

            for (let i = 0; i < 100; i += 3) {
                list.delete(i);
            }

            const expected = Array.from({ length: 100 }, (_, i) => i)
                .filter(i => i % 3 !== 0)
                .map(i => [i, `value-${i}`]);

            expect([...list.entries()]).toEqual(expected);
        });

        it("should support multiple independent iterators", () => {
            populate();

            const a = list.entries();
            const b = list.entries();

            expect(a.next().value).toEqual([0, "value-0"]);
            expect(a.next().value).toEqual([1, "value-1"]);

            expect(b.next().value).toEqual([0, "value-0"]);
        });
    });
});

describe("SkipList.dump()", () => {
    it("retorna um pacote binário", () => {
        const list = new SkipList();

        const data = list.dump();

        expect(data).toBeInstanceOf(Uint8Array);
        expect(data.byteLength).toBeGreaterThan(0);
    });

    it("permite serializar uma lista vazia", () => {
        const list = new SkipList();

        expect(() => list.dump()).not.toThrow();
    });

    it("permite serializar uma lista preenchida", () => {
        const list = new SkipList();

        list.insert(10, "dez");
        list.insert(20, "vinte");
        list.insert(30, "trinta");

        expect(() => list.dump()).not.toThrow();
    });

    it("permite serializar uma lista após remoções", () => {
        const list = new SkipList();

        list.insert(10, "dez");
        list.insert(20, "vinte");
        list.insert(30, "trinta");
        list.delete(20);

        expect(() => list.dump()).not.toThrow();
    });
});

describe("SkipList.load()", () => {
    it("restaura uma lista vazia", () => {
        const original = new SkipList();
        const restored = SkipList.load(original.dump());

        expect(restored).toBeInstanceOf(SkipList);
        expect([...restored]).toEqual([]);
        expect(restored.height).toBe(original.height);
        expect(restored.probability).toBe(original.probability);
    });

    it("restaura as chaves e os valores", () => {
        const original = new SkipList();

        original.insert(30, "trinta");
        original.insert(10, "dez");
        original.insert(20, "vinte");

        const restored = SkipList.load(original.dump());

        expect([...restored]).toEqual([
            [10, "dez"],
            [20, "vinte"],
            [30, "trinta"]
        ]);
    });

    it("preserva a ordem crescente das chaves", () => {
        const original = new SkipList();

        original.insert(50, "cinquenta");
        original.insert(10, "dez");
        original.insert(40, "quarenta");
        original.insert(20, "vinte");
        original.insert(30, "trinta");

        const restored = SkipList.load(original.dump());

        expect([...restored.keys()]).toEqual([10, 20, 30, 40, 50]);
    });

    it("preserva get() e has()", () => {
        const original = new SkipList();

        original.insert(10, "dez");
        original.insert(20, "vinte");

        const restored = SkipList.load(original.dump());

        expect(restored.has(10)).toBe(true);
        expect(restored.has(20)).toBe(true);
        expect(restored.has(30)).toBe(false);

        expect(restored.get(10)).toBe("dez");
        expect(restored.get(20)).toBe("vinte");
        expect(restored.get(30)).toBeUndefined();
    });

    it("preserva valores associados a chaves sobrescritas", () => {
        const original = new SkipList();

        original.insert(10, "valor inicial");
        original.insert(10, "valor atualizado");

        const restored = SkipList.load(original.dump());

        expect([...restored]).toEqual([[10, "valor atualizado"]]);
    });

    it("preserva os limites válidos das chaves", () => {
        const original = new SkipList();

        original.insert(0, "zero");
        original.insert(0xFFFFFFFD, "máximo");

        const restored = SkipList.load(original.dump());

        expect(restored.get(0)).toBe("zero");
        expect(restored.get(0xFFFFFFFD)).toBe("máximo");
        expect([...restored.keys()]).toEqual([0, 0xFFFFFFFD]);
    });

    it("preserva o estado após remoções", () => {
        const original = new SkipList();

        original.insert(10, "dez");
        original.insert(20, "vinte");
        original.insert(30, "trinta");
        original.insert(40, "quarenta");
        original.delete(20);
        original.delete(40);

        const restored = SkipList.load(original.dump());

        expect([...restored]).toEqual([...original]);
        expect(restored.has(20)).toBe(false);
        expect(restored.has(40)).toBe(false);
    });

    it("permite continuar utilizando a estrutura restaurada", () => {
        const original = new SkipList();

        original.insert(10, "dez");
        original.insert(30, "trinta");

        const restored = SkipList.load(original.dump());

        restored.insert(20, "vinte");
        restored.delete(10);

        expect([...restored]).toEqual([
            [20, "vinte"],
            [30, "trinta"]
        ]);
    });

    it("preserva a configuração de probabilidade", () => {
        const original = new SkipList(0.75);

        original.insert(10, "dez");

        const restored = SkipList.load(original.dump());

        expect(restored.probability).toBe(0.75);
    });

    it("preserva a altura da estrutura", () => {
        const original = new SkipList(1);

        original.insert(10, "dez");
        original.insert(20, "vinte");
        original.insert(30, "trinta");

        const restored = SkipList.load(original.dump());

        expect(restored.height).toBe(original.height);
    });

    it("preserva o comportamento determinístico do gerador", () => {
        const original = new SkipList(0.5, 12345);

        original.insert(10, "dez");
        original.insert(20, "vinte");
        original.insert(30, "trinta");

        const restored = SkipList.load(original.dump());

        original.insert(40, "quarenta");
        restored.insert(40, "quarenta");

        original.insert(50, "cinquenta");
        restored.insert(50, "cinquenta");

        expect([...restored]).toEqual([...original]);
        expect(restored.height).toBe(original.height);
    });

    it("permite criar restaurações independentes", () => {
        const original = new SkipList();

        original.insert(10, "dez");
        original.insert(20, "vinte");

        const data = original.dump();
        const first = SkipList.load(data);
        const second = SkipList.load(data);

        first.insert(30, "trinta");
        second.delete(10);

        expect([...original]).toEqual([
            [10, "dez"],
            [20, "vinte"]
        ]);

        expect([...first]).toEqual([
            [10, "dez"],
            [20, "vinte"],
            [30, "trinta"]
        ]);

        expect([...second]).toEqual([
            [20, "vinte"]
        ]);
    });

    it("lança SkipListDeserializationError para dados inválidos", () => {
        expect(() => SkipList.load(new Uint8Array())).toThrow(SkipListDeserializationError);
    });

    it("preserva a causa original do erro de desserialização", () => {
        let error;

        try {
            SkipList.load(new Uint8Array());
        } catch (e) {
            error = e;
        }

        expect(error).toBeInstanceOf(SkipListDeserializationError);
        expect(error.cause).toBeInstanceOf(Error);
    });

    it("lança SkipListDeserializationError para entrada incompatível", () => {
        expect(() => SkipList.load(null)).toThrow(SkipListDeserializationError);
        expect(() => SkipList.load(undefined)).toThrow(SkipListDeserializationError);
        expect(() => SkipList.load("dados inválidos")).toThrow(SkipListDeserializationError);
    });
});

