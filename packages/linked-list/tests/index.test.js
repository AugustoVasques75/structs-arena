import Balloc from "balloc";
import { LinkedList } from "../src/index";

const UNKNOWN = 0xFFFFFFFF >>> 0;

describe("LinkedList", () => {
    test("deve iniciar vazia", () => {
        const list = new LinkedList(false, 128, "32u", 64);
        expect(list.length).toBe(0);
        expect(list.head).toBe(undefined);
        expect(list.tail).toBe(undefined);
    });

    test("deve inserir elementos no final (insert)", () => {
        const list = new LinkedList(false, 128, "32u", 64);
        list.insert(10);
        list.insert(20);
        list.insert(30);

        expect(list.length).toBe(3);
        expect(list.head).toBe(10);
        expect(list.tail).toBe(30);
    });

    test("deve inserir elementos no início (insertFirst)", () => {
        const list = new LinkedList(false, 128, "32u", 64);
        list.insertFirst(10);
        list.insertFirst(20);
        list.insertFirst(30);

        expect(list.length).toBe(3);
        expect(list.head).toBe(30);
        expect(list.tail).toBe(10);
    });

    test("deve remover o primeiro elemento corretamente com deleteFirst", () => {
        const list = new LinkedList(false, 128, "32u", 64);
        list.insert(10);
        list.insert(20);
        list.insert(30);

        const removed = list.deleteFirst();

        expect(removed).not.toBe(UNKNOWN);
        expect(list.length).toBe(2);
        expect(list.head).toBe(20);
        expect(list.tail).toBe(30);
    });

    test("deve esvaziar a lista ao remover o único elemento com deleteFirst", () => {
        const list = new LinkedList(false, 128, "32u", 64);
        list.insert(10);

        const removed = list.deleteFirst();

        expect(removed).not.toBe(UNKNOWN);
        expect(list.length).toBe(0);
        expect(list.head).toBe(undefined);
        expect(list.tail).toBe(undefined);
    });

    test("deve retornar UNKNOWN ao tentar deletar de uma lista vazia", () => {
        const list = new LinkedList(false, 128, "32u", 64);
        const removed = list.deleteFirst();

        expect(removed).toBe(undefined);
    });

    test("deve manter a integridade cíclica ao usar deleteFirst em lista cíclica", () => {
        const list = new LinkedList(true, 128, "32u", 64);
        list.insert(10);
        list.insert(20);
        list.insert(30);

        list.deleteFirst();

        expect(list.length).toBe(2);
        expect(list.head).toBe(20);
        expect(list.tail).toBe(30);
    });

    test("deve iterar corretamente com next()", () => {
        const list = new LinkedList(false, 128, "32u", 64);
        list.insert(10);
        list.insert(20);
        list.insert(30);

        expect(list.next()).toBe(10);
        expect(list.next()).toBe(20);
        expect(list.next()).toBe(30);
        expect(list.next()).toBe(undefined);  // Fim da lista acíclica
    });

    test("deve iterar ciclicamente com next()", () => {
        const list = new LinkedList(true, 128, "32u", 64);
        list.insert(10);
        list.insert(20);
        list.insert(30);

        expect(list.next()).toBe(10);
        expect(list.next()).toBe(20);
        expect(list.next()).toBe(30);
        expect(list.next()).toBe(10);  // Volta pro início
        expect(list.next()).toBe(20);
    });

    test("delete() deve remover elemento atual e mover para successor", () => {
        const list = new LinkedList(false, 128, "32u", 64);
        list.insert(10);
        list.insert(20);
        list.insert(30);

        list.next();  // current = 10
        list.next();  // current = 20

        const removed = list.delete();

        expect(removed).toBe(30);
        expect(list.length).toBe(2);
        expect(list.current).toBe(20);
    });

    test("delete() de tail deve atualizar #tail", () => {
        const list = new LinkedList(false, 128, "32u", 64);
        list.insert(10);
        list.insert(20);

        const tailIdx = list.tailIndex;
        list.reset();
        list.next();
        list.next();  // current = tail

        list.delete();

        expect(list.tail).toBe(20);
    });

    test("reset() deve resetar current", () => {
        const list = new LinkedList(false, 128, "32u", 64);
        list.insert(10);
        list.insert(20);

        list.next();
        list.next();
        list.reset();

        expect(list.current).toBe(undefined);
        expect(list.next()).toBe(10);  // Começa do início
    });

    test("deve suportar operações em lista com um único elemento", () => {
        const list = new LinkedList(false, 128, "32u", 64);
        const idx = list.insert(42);

        expect(list.head).toBe(42);
        expect(list.tail).toBe(42);
        expect(list.next()).toBe(42);
        expect(list.next()).toBe(undefined);
    });

    test("cyclic com um elemento deve apontar pra si mesmo", () => {
        const list = new LinkedList(true, 128, "32u", 64);
        const idx = list.insert(10);

        expect(list.next()).toBe(10);
        expect(list.next()).toBe(10);  // Infinito
    });

    test("inserir após deletar tudo deve resetar corretamente", () => {
        const list = new LinkedList(false, 128, "32u", 64);
        list.insert(10);
        list.deleteFirst();
        list.insert(20);


        expect(list.head).toBe(20);
        expect(list.tail).toBe(20);
    });

    test("inserir e remover 100 elementos", () => {
        const list = new LinkedList(false, 128, "32u", 64);
        for (let i = 0; i < 100; i++) {
            list.insert(i);
        }
        for (let i = 0; i < 100; i++) {
            expect(list.deleteFirst()).toBe(i);
        }
    });

    test("deve reutilizar nós removidos", () => {
        const list = new LinkedList(false, 128, "32u", 64);

        for (let i = 0; i < 10; i++) {
            list.insert(i);
        }

        for (let i = 0; i < 5; i++) {
            expect(list.deleteFirst()).toBe(i);
        }

        expect(list.length).toBe(5);

        for (let i = 10; i < 15; i++) {
            list.insert(i);
        }

        expect(list.length).toBe(10);

        list.reset();

        for (let i = 5; i < 15; i++) {
            expect(list.next()).toBe(i);
        }

        expect(list.next()).toBe(undefined);
    });

    test("deve reciclar nó removido do meio da lista", () => {
        const list = new LinkedList(false, 128, "32u", 64);

        list.insert(10);
        list.insert(20);
        list.insert(30);
        list.insert(40);

        list.next(); // 10
        list.next(); // 20

        expect(list.delete()).toBe(30);

        expect(list.length).toBe(3);
        expect(list.current).toBe(20);

        list.insert(50);

        list.reset();

        expect(list.next()).toBe(10);
        expect(list.next()).toBe(20);
        expect(list.next()).toBe(40);
        expect(list.next()).toBe(50);
        expect(list.next()).toBe(undefined);
    });

    test("deve preservar a lista ao expandir a capacidade", () => {
        const list = new LinkedList(false, 128, "32u", 64);

        for (let i = 0; i < 100; i++) {
            list.insert(i);
        }

        expect(list.length).toBe(100);
        expect(list.head).toBe(0);
        expect(list.tail).toBe(99);

        list.reset();

        for (let i = 0; i < 100; i++) {
            expect(list.next()).toBe(i);
        }

        expect(list.next()).toBe(undefined);
    });

    test("deve expandir a freeStack ao reciclar muitos nós", () => {
        const list = new LinkedList(false, 128, "32u", 64);

        for (let i = 0; i < 32; i++) {
            list.insert(i);
        }

        // Posiciona no início.
        list.next();

        // Remove sucessores repetidamente.
        for (let i = 0; i < 16; i++) {
            expect(list.delete()).not.toBe(undefined);
        }

        expect(list.length).toBe(16);

        list.reset();

        for (let i = 0; i < 16; i++) {
            expect(list.next()).not.toBe(undefined);
        }
    });

    test("reset() durante iteração após delete()", () => {
        const list = new LinkedList(false, 128, "32u", 64);

        for (let i = 0; i < 5; i++) {
            list.insert(i);
        }

        list.reset();
        list.next();
        list.next();
        list.delete();

        list.reset();

        expect(list.next()).toBe(0);
    });

    test("insert() após esvaziar com deleteFirst()", () => {
        const list = new LinkedList(false, 128, "32u", 64);
        list.insert(10);

        list.deleteFirst();
        expect(list.head).toBe(undefined);
        expect(list.tail).toBe(undefined);

        list.insert(20);

        expect(list.head).toBe(20);
        expect(list.tail).toBe(20);
        expect(list.length).toBe(1);
    });

    test("delete() quando lista tem 2 nós", () => {
        const list = new LinkedList(false, 128, "32u", 64);
        list.insert(10);
        list.insert(20);

        list.reset();
        list.next();  // cursor = 10

        const removed = list.delete();  // Remove 20

        expect(removed).toBe(20);
        expect(list.tail).toBe(10);
        expect(list.length).toBe(1);
    });

    test("next() após deleteFirst() da lista inteira", () => {
        const list = new LinkedList(false, 128, "32u", 64);
        list.insert(10);

        list.deleteFirst();

        expect(list.next()).toBe(undefined);
    });

    test("padrão FIFO: 500 inserts + 250 deletes + 250 inserts", () => {
        const list = new LinkedList(false, 2048, "32u", 128);

        for (let i = 0; i < 500; i++) {
            list.insert(i);
        }

        for (let i = 0; i < 250; i++) {
            expect(list.deleteFirst()).toBe(i);
        }

        for (let i = 500; i < 750; i++) {
            list.insert(i);
        }

        expect(list.length).toBe(500);

        list.reset();
        for (let i = 250; i < 750; i++) {
            expect(list.next()).toBe(i);
        }
    });

    test("delete() interleaved com next()", () => {
        const list = new LinkedList(false, 128, "32u", 64);

        for (let i = 0; i < 20; i++) {
            list.insert(i);
        }

        list.reset();
        let deletedCount = 0;
        let val = list.next();
        let step = 0;

        while (val !== undefined && step < 20) {
            if (step % 3 === 0) {
                list.delete();
                deletedCount++;
            }
            val = list.next();
            step++;
        }

        expect(list.length).toBe(20 - deletedCount);
    });

    test("delete() em lista cíclica com 1 elemento", () => {
        const list = new LinkedList(true, 128, "32u", 64);
        list.insert(42);

        list.next();
        const removed = list.delete();

        expect(removed).toBe(undefined);  // Não pode deletar successor
        expect(list.length).toBe(1);
    });

    test("deleteFirst() preserva ciclo após múltiplas remoções", () => {
        const list = new LinkedList(true, 128, "32u", 64);

        for (let i = 0; i < 5; i++) {
            list.insert(i);
        }

        for (let i = 0; i < 2; i++) {
            list.deleteFirst();
        }

        expect(list.length).toBe(3);

        list.reset();
        const values = [];
        for (let i = 0; i < 9; i++) {  // 3 nós * 3 voltas
            values.push(list.next());
        }

        expect(values).toEqual([2, 3, 4, 2, 3, 4, 2, 3, 4]);
    });

    test("insertFirst em lista cíclica mantém ciclo", () => {
        const list = new LinkedList(true, 128, "32u", 64);
        list.insert(10);
        list.insert(20);

        list.insertFirst(5);

        list.reset();
        const values = [];
        for (let i = 0; i < 9; i++) {
            values.push(list.next());
        }

        expect(values).toEqual([5, 10, 20, 5, 10, 20, 5, 10, 20]);
    });

    test("delete() alternado (zigzag)", () => {
        const list = new LinkedList(false, 128, "32u", 64);

        for (let i = 0; i < 10; i++) {
            list.insert(i);
        }

        list.reset();
        list.next(); // cursor = 0

        // Deleta 1, 3, 5, 7, 9
        for (let i = 0; i < 5; i++) {
            list.delete();
            list.next();
        }

        expect(list.length).toBe(5);

        list.reset();
        const remaining = [];
        let val = list.next();
        while (val !== undefined) {
            remaining.push(val);
            val = list.next();
        }

        expect(remaining).toEqual([0, 2, 4, 6, 8]);
    });

    test("delete() quando current === tail", () => {
        const list = new LinkedList(false, 128, "32u", 64);
        list.insert(10);
        list.insert(20);
        list.insert(30);

        list.reset();
        list.next();  // 10
        list.next();  // 20
        list.next();  // 30 (tail)

        const removed = list.delete();

        expect(removed).toBe(undefined);  // Não pode deletar successor de tail
        expect(list.tail).toBe(30);
        expect(list.length).toBe(3);
    });

    test("delete() no meio recicla e mantém estrutura", () => {
        const list = new LinkedList(false, 128, "32u", 64);

        list.insert(10);
        list.insert(20);
        list.insert(30);
        list.insert(40);

        list.reset();
        list.next();  // 10
        list.next();  // 20

        const removed = list.delete();  // Remove 30
        expect(removed).toBe(30);

        list.insert(50);  // Recicla o índice de 30

        list.reset();
        const values = [];
        let val = list.next();
        while (val !== undefined) {
            values.push(val);
            val = list.next();
        }

        expect(values).toEqual([10, 20, 40, 50]);
    });


    test("createCursor() cria cursor não posicionado", () => {
        const list = new LinkedList();

        const cursor = list.createCursor();

        expect(cursor).toBe(1);

        expect(list.current).toBeUndefined();
        expect(list.setCursor(cursor)).toBe(true);
        expect(list.current).toBeUndefined();
    });

    test("cursores mantêm posições independentes", () => {
        const list = new LinkedList();

        list.insert(10);
        list.insert(20);
        list.insert(30);

        const cursor = list.createCursor();

        expect(list.next()).toBe(10);

        list.setCursor(cursor);
        expect(list.next()).toBe(10);
        expect(list.next()).toBe(20);

        list.setCursor(0);
        expect(list.current).toBe(10);

        list.setCursor(cursor);
        expect(list.current).toBe(20);
    });

    test("setCursor() preserva o estado dos cursores", () => {
        const list = new LinkedList();

        list.insert(10);
        list.insert(20);
        list.insert(30);

        const cursor = list.createCursor();

        list.next();

        list.setCursor(cursor);
        list.next();
        list.next();
        list.next();

        expect(list.current).toBe(30);

        list.setCursor(0);
        expect(list.current).toBe(10);

        list.setCursor(cursor);
        expect(list.current).toBe(30);
    });

    test("peek() opera sobre o cursor selecionado sem alterá-lo", () => {
        const list = new LinkedList();

        list.insert(10);
        list.insert(20);
        list.insert(30);

        const cursor = list.createCursor();

        expect(list.peek()).toBe(10);
        expect(list.current).toBeUndefined();

        list.next();

        expect(list.current).toBe(10);
        expect(list.peek()).toBe(20);

        list.setCursor(cursor);

        expect(list.current).toBeUndefined();
        expect(list.peek()).toBe(10);

        list.next();

        expect(list.current).toBe(10);
        expect(list.peek()).toBe(20);
    });

    test("reset() afeta somente o cursor selecionado", () => {
        const list = new LinkedList();

        list.insert(10);
        list.insert(20);
        list.insert(30);

        const cursor = list.createCursor();

        list.next();

        list.setCursor(cursor);
        list.next();
        list.next();

        list.reset();

        expect(list.current).toBeUndefined();

        list.setCursor(0);
        expect(list.current).toBe(10);
    });

    test("next() avança independentemente em cada cursor", () => {
        const list = new LinkedList();

        list.insert(10);
        list.insert(20);
        list.insert(30);

        const cursor = list.createCursor();

        expect(list.next()).toBe(10);
        expect(list.next()).toBe(20);

        list.setCursor(cursor);

        expect(list.next()).toBe(10);
        expect(list.next()).toBe(20);

        list.setCursor(0);

        expect(list.next()).toBe(30);

        list.setCursor(cursor);

        expect(list.current).toBe(20);
    });

    test("setCursor() inválido preserva o cursor ativo", () => {
        const list = new LinkedList();

        list.insert(10);

        expect(list.next()).toBe(10);

        expect(list.setCursor(99)).toBe(false);
        expect(list.current).toBe(10);
    });


    test("delete() atualiza cursores que apontam para o nó removido", () => {
        const list = new LinkedList();

        list.insert(10);
        list.insert(20);
        list.insert(30);

        const cursor = list.createCursor();

        // Cursor 0 -> 10
        list.next();

        // Cursor 1 -> 10
        list.setCursor(cursor);
        list.next();

        // Cursor 0 continua em 10.
        list.setCursor(0);

        // delete() remove 20.
        list.delete();

        expect(list.current).toBe(10);

        // Agora precisamos definir/testar a política do cursor 1.
        list.setCursor(cursor);

        // EXPECTATIVA A SER FIXADA PELO CONTRATO:
        // expect(list.current).toBe(30);
    });



});