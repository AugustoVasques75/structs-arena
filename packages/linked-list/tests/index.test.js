import Balloc from "balloc";
import {LinkedList} from "../src/index";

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
        const list = new LinkedList(false, 1024*1024, "32u", 1024);
        for(let i=0; i < 100;i++){
            list.insert(i);
        }
        for(let i=0; i < 100;i++){
            expect(list.deleteFirst()).toBe(i);
        }
    });


    test("testando infraestrutura", () => {
        const memory = new Balloc(1024*1024, "32u", 1024);
        const block = memory.alloc(1024);
        for(let i=0; i < 100;i++){
            memory.push(block, i);
        }
        for(let i=99; i >= 0;i--){
            expect(memory.pop(block)).toBe(i);
        }
    });

});