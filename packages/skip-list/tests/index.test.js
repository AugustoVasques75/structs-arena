
import { describe, it, expect } from "vitest";
import { SkipList } from "../src/index.js";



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
