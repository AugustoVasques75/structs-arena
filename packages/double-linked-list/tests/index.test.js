import Balloc from "balloc";
import { DoubledLinkedList, DoubledLinkedListFactory } from "../src/index";

describe("DoubledLinkedList and DoubledLinkedListFactory API Test Suite", () => {
  describe("Nível 1 — Fundamental: Instanciação e Estado Inicial", () => {
    test("DoubledLinkedList: instanciação padrão sem parâmetros", () => {
      const list = new DoubledLinkedList();
      expect(list).toBeInstanceOf(DoubledLinkedList);
      expect(list.length).toBe(0);
      expect(list.current).toBeUndefined();
      expect(list.tail).toBeUndefined();
      expect(list.isCyclic).toBe(false);
    });

    test("DoubledLinkedList: instanciação com parâmetros válidos", () => {
      const list = new DoubledLinkedList(true, 256, "32u", 64);
      expect(list).toBeInstanceOf(DoubledLinkedList);
      expect(list.length).toBe(0);
      expect(list.current).toBeUndefined();
      expect(list.tail).toBeUndefined();
      expect(list.isCyclic).toBe(true);
    });

    test("DoubledLinkedList: tratamento de valores nulos nos parâmetros do construtor", () => {
      const list = new DoubledLinkedList(null, null, null, null, null);
      expect(list).toBeInstanceOf(DoubledLinkedList);
      expect(list.isCyclic).toBe(false);
      expect(list.length).toBe(0);
      expect(list.current).toBeUndefined();
      expect(list.tail).toBeUndefined();
    });

    test("DoubledLinkedListFactory: instanciação padrão", () => {
      const factory = new DoubledLinkedListFactory();
      expect(factory).toBeInstanceOf(DoubledLinkedListFactory);
      expect(factory.memory).toBeDefined();
      expect(factory.memory).toBeInstanceOf(Balloc);
    });

    test("DoubledLinkedListFactory: instanciação com parâmetros customizados e nulos", () => {
      const factoryCustom = new DoubledLinkedListFactory(512, "32u", 128);
      expect(factoryCustom).toBeInstanceOf(DoubledLinkedListFactory);
      expect(factoryCustom.memory).toBeInstanceOf(Balloc);

      expect(()=> {new DoubledLinkedListFactory(null, null, null)}).toThrow(RangeError);
    });
  });

  describe("Nível 2 — Funcional: Mutação Estrutural e Navegação Básica", () => {
    let list;

    beforeEach(() => {
      list = new DoubledLinkedList();
    });

    test("insertHead em lista vazia estabelece elemento como head, tail e incrementa length", () => {
      const ret = list.insertHead(42);
      expect(ret).toBe(42);
      expect(list.length).toBe(1);
      expect(list.tail).toBe(42);
      expect(list.current).toBeUndefined();
    });

    test("insertTail em lista vazia estabelece elemento como head, tail e incrementa length", () => {
      const ret = list.insertTail(99);
      expect(ret).toBe(99);
      expect(list.length).toBe(1);
      expect(list.tail).toBe(99);
      expect(list.current).toBeUndefined();
    });

    test("insertHead e insertTail sucessivos em ordem correta", () => {
      list.insertHead(20);
      list.insertHead(10);
      list.insertTail(30);
      expect(list.length).toBe(3);
      expect(list.tail).toBe(30);

      expect(list.next()).toBe(true);
      expect(list.current).toBe(10);
      expect(list.next()).toBe(true);
      expect(list.current).toBe(20);
      expect(list.next()).toBe(true);
      expect(list.current).toBe(30);
      expect(list.next()).toBe(false);
    });

    test("next() acopla cursor em head quando desacoplado", () => {
      list.insertTail(100);
      list.insertTail(200);
      expect(list.current).toBeUndefined();
      const success = list.next();
      expect(success).toBe(true);
      expect(list.current).toBe(100);
    });

    test("set() atualiza o valor do cursor ativo e retorna true", () => {
      list.insertTail(10);
      list.next();
      expect(list.current).toBe(10);
      const setResult = list.set(55);
      expect(setResult).toBe(true);
      expect(list.current).toBe(55);
    });

    test("set() retorna false quando o cursor está desacoplado", () => {
      list.insertTail(10);
      expect(list.current).toBeUndefined();
      const setResult = list.set(99);
      expect(setResult).toBe(false);
      expect(list.current).toBeUndefined();
    });

    test("reset() desacopla cursor primário", () => {
      list.insertTail(10);
      list.next();
      expect(list.current).toBe(10);
      list.reset();
      expect(list.current).toBeUndefined();
    });

    test("insertAfter insere após o cursor ativo", () => {
      list.insertHead(10);
      list.next();
      const ret = list.insertAfter(20);
      expect(ret).toBe(20);
      expect(list.length).toBe(2);
      expect(list.tail).toBe(20);
      expect(list.current).toBe(10);
      expect(list.next()).toBe(true);
      expect(list.current).toBe(20);
    });

    test("insertBefore insere antes do cursor ativo", () => {
      list.insertTail(100);
      list.next();
      const ret = list.insertBefore(50);
      expect(ret).toBe(50);
      expect(list.length).toBe(2);
      expect(list.current).toBe(100);
      list.reset();
      list.next();
      expect(list.current).toBe(50);
    });

    test("peekAfter e peekBefore a partir de nós internos", () => {
      list.insertTail(1);
      list.insertTail(2);
      list.insertTail(3);
      list.next();
      list.next();
      expect(list.current).toBe(2);
      expect(list.peekAfter()).toBe(3);
      expect(list.peekBefore()).toBe(1);
      expect(list.current).toBe(2);
    });

    test("deleteHead remove primeiro elemento e atualiza head", () => {
      list.insertTail(10);
      list.insertTail(20);
      const removed = list.deleteHead();
      expect(removed).toBe(10);
      expect(list.length).toBe(1);
      list.next();
      expect(list.current).toBe(20);
    });

    test("deleteTail remove o último elemento e atualiza cauda", () => {
      list.insertTail(10);
      list.insertTail(20);
      const removed = list.deleteTail();
      expect(removed).toBe(20);
      expect(list.length).toBe(1);
      expect(list.tail).toBe(10);
    });

    test("delete() remove o nó apontado pelo cursor ativo", () => {
      list.insertTail(10);
      list.insertTail(20);
      list.insertTail(30);
      list.next();
      list.next();
      expect(list.current).toBe(20);
      const removed = list.delete(true);
      expect(removed).toBe(20);
      expect(list.length).toBe(2);
      expect(list.current).toBe(30);
    });

    test("deleteBefore() remove o nó antecessor preservando a ancoragem do cursor", () => {
      list.insertTail(10);
      list.insertTail(20);
      list.insertTail(30);
      list.next();
      list.next();
      expect(list.current).toBe(20);
      const removed = list.deleteBefore();
      expect(removed).toBe(10);
      expect(list.length).toBe(2);
      expect(list.current).toBe(20);
    });

    test("deleteAfter() remove o nó sucessor", () => {
      list.insertTail(10);
      list.insertTail(20);
      list.insertTail(30);
      list.next();
      list.next();
      expect(list.current).toBe(20);
      const removed = list.deleteAfter();
      expect(removed).toBe(30);
      expect(list.length).toBe(2);
      expect(list.current).toBe(20);
      expect(list.tail).toBe(20);
    });
  });

  describe("Nível 3 — Condições de Contorno", () => {
    test("Operações em lista vazia produzem retornos esperados", () => {
      const emptyList = new DoubledLinkedList();
      expect(emptyList.length).toBe(0);
      expect(emptyList.current).toBeUndefined();
      expect(emptyList.tail).toBeUndefined();
      expect(emptyList.next()).toBe(false);
      expect(emptyList.previous()).toBe(false);
      expect(emptyList.deleteHead()).toBeUndefined();
      expect(emptyList.deleteTail()).toBeUndefined();
      expect(emptyList.delete()).toBeUndefined();
      expect(emptyList.deleteBefore()).toBeUndefined();
      expect(emptyList.deleteAfter()).toBeUndefined();
      expect(emptyList.set(100)).toBe(false);
    });

    test("Lista unitária: inserção e deleção completa", () => {
      const list = new DoubledLinkedList();
      list.insertHead(777);
      expect(list.length).toBe(1);
      expect(list.tail).toBe(777);
      const removed = list.deleteHead();
      expect(removed).toBe(777);
      expect(list.length).toBe(0);
      expect(list.tail).toBeUndefined();
      expect(list.current).toBeUndefined();
    });

    test("Lista unitária: deleteTail", () => {
      const list = new DoubledLinkedList();
      list.insertTail(888);
      expect(list.length).toBe(1);
      const removed = list.deleteTail();
      expect(removed).toBe(888);
      expect(list.length).toBe(0);
      expect(list.tail).toBeUndefined();
    });

    test("Navegação além dos limites em lista linear", () => {
      const list = new DoubledLinkedList(false);
      list.insertTail(1);
      list.insertTail(2);
      expect(list.next()).toBe(true);
      expect(list.next()).toBe(true);
      expect(list.current).toBe(2);
      expect(list.next()).toBe(false);
      expect(list.current).toBe(2);
      expect(list.peekAfter()).toBeUndefined();
    });

    test("previous() com cursor desacoplado ancora na cauda", () => {
      const list = new DoubledLinkedList();
      list.insertTail(10);
      list.insertTail(20);
      expect(list.current).toBeUndefined();
      const ok = list.previous();
      expect(ok).toBe(true);
      expect(list.current).toBe(20);
    });

    test("peekBefore com cursor desacoplado retorna a cauda", () => {
      const list = new DoubledLinkedList();
      list.insertTail(10);
      list.insertTail(20);
      expect(list.peekBefore()).toBe(20);
    });

    test("clear() esvazia a lista e permite alterar topologia", () => {
      const list = new DoubledLinkedList(false);
      list.insertTail(10);
      list.insertTail(20);
      expect(list.length).toBe(2);
      list.clear(true);
      expect(list.length).toBe(0);
      expect(list.isCyclic).toBe(true);
      expect(list.current).toBeUndefined();
      expect(list.tail).toBeUndefined();
    });
  });

  describe("Nível 4 — Estado, Topologia e Multi-cursores", () => {
    test("Lista cíclica: navegação circular com next()", () => {
      const list = new DoubledLinkedList(true);
      list.insertTail(1);
      list.insertTail(2);
      expect(list.next()).toBe(true);
      expect(list.current).toBe(1);
      expect(list.next()).toBe(true);
      expect(list.current).toBe(2);
      expect(list.next()).toBe(true);
      expect(list.current).toBe(1);
    });

    test("Lista cíclica: peekBefore na cabeça retorna a cauda", () => {
      const list = new DoubledLinkedList(true);
      list.insertTail(10);
      list.insertTail(20);
      list.next();
      expect(list.current).toBe(10);
      expect(list.peekBefore()).toBe(20);
    });

    test("Gerenciamento de múltiplos cursores: createCursor, setCursor e isolamento", () => {
      const list = new DoubledLinkedList();
      list.insertTail(100);
      list.insertTail(200);
      list.insertTail(300);
      list.next();
      expect(list.current).toBe(100);

      const c1 = list.createCursor();
      expect(typeof c1).toBe("number");
      expect(c1).toBeGreaterThan(0);

      expect(list.setCursor(c1)).toBe(true);
      expect(list.current).toBeUndefined();
      expect(list.next()).toBe(true);
      expect(list.current).toBe(100);
      expect(list.next()).toBe(true);
      expect(list.current).toBe(200);

      expect(list.setCursor(0)).toBe(true);
      expect(list.current).toBe(100);
    });

    test("Proteção do cursor primário 0 contra deleção", () => {
      const list = new DoubledLinkedList();
      expect(list.deleteCursor(0)).toBe(false);
    });

    test("Exclusão de cursor secundário ativo restaura foco para cursor 0", () => {
      const list = new DoubledLinkedList();
      list.insertTail(10);
      list.next();
      const c1 = list.createCursor();
      list.setCursor(c1);
      expect(list.deleteCursor(c1)).toBe(true);
      expect(list.current).toBe(10);
    });

    test("cloneCursor duplica a posição de um cursor de origem ativo", () => {
      const list = new DoubledLinkedList();
      list.insertTail(10);
      list.insertTail(20);
      list.next();
      list.next();
      expect(list.current).toBe(20);

      const cloned = list.cloneCursor(0);
      expect(typeof cloned).toBe("number");
      expect(cloned).toBeGreaterThan(0);

      expect(list.setCursor(cloned)).toBe(true);
      expect(list.current).toBe(20);
    });

    test("deleteCursor com identificador inválido retorna false", () => {
      const list = new DoubledLinkedList();
      expect(list.deleteCursor(9999)).toBe(false);
      expect(list.deleteCursor(-1)).toBe(false);
    });

    test("setCursor com cursor inexistente retorna false", () => {
      const list = new DoubledLinkedList();
      expect(list.setCursor(9999)).toBe(false);
    });

    test("cloneCursor com cursor inexistente retorna undefined", () => {
      const list = new DoubledLinkedList();
      expect(list.cloneCursor(9999)).toBeUndefined();
    });
  });

  describe("Nível 5 — Interações e Dependências: Fábrica e Compartilhamento de Balloc", () => {
    test("DoubledLinkedListFactory cria listas compartilhando a mesma instância de Balloc", () => {
      const factory = new DoubledLinkedListFactory(256, "32u", 64);
      const list1 = factory.createDoubledLinkedList(false);
      const list2 = factory.createDoubledLinkedList(true);

      expect(list1).toBeInstanceOf(DoubledLinkedList);
      expect(list2).toBeInstanceOf(DoubledLinkedList);
      expect(list1.isCyclic).toBe(false);
      expect(list2.isCyclic).toBe(true);

      list1.insertTail(11);
      list2.insertTail(22);
      expect(list1.length).toBe(1);
      expect(list2.length).toBe(1);
      expect(list1.tail).toBe(11);
      expect(list2.tail).toBe(22);
    });

    test("Instanciação direta de DoubledLinkedList passando Balloc externo", () => {
      const externalMemory = new Balloc(256, "32u", 64);
      const list = new DoubledLinkedList(false, 256, "32u", 64, externalMemory);
      expect(list).toBeInstanceOf(DoubledLinkedList);
      list.insertTail(500);
      expect(list.length).toBe(1);
      expect(list.tail).toBe(500);
    });
  });

  describe("Nível 6 — Serialização, Persistência e Exceções Contratuais", () => {
    test("dump() gera Uint8Array válido", () => {
      const list = new DoubledLinkedList();
      list.insertTail(10);
      list.insertTail(20);
      const bin = list.dump();
      expect(bin).toBeInstanceOf(Uint8Array);
      expect(bin.byteLength).toBeGreaterThan(0);
    });

    test("dump({ cursors: true }) executa sem erros", () => {
      const list = new DoubledLinkedList();
      list.insertTail(10);
      list.createCursor();
      const bin = list.dump({ cursors: true });
      expect(bin).toBeInstanceOf(Uint8Array);
      expect(bin.byteLength).toBeGreaterThan(0);
    });

    test("load() lança TypeError ao receber dados binários corrompidos ou com formato inválido", () => {
      const invalidData = new Uint8Array([1, 2, 3, 4, 5]);
      expect(() => {
        DoubledLinkedList.load(invalidData);
      }).toThrow();
    });

    test("factory.loadDoubledLinkedList lança erro em dados inválidos", () => {
      const factory = new DoubledLinkedListFactory();
      const invalidData = new Uint8Array([0, 255, 128]);
      expect(() => {
        factory.loadDoubledLinkedList(invalidData);
      }).toThrow();
    });
  });

  describe("Nível 7 — Testes Adversariais e Casos Limítrofes", () => {
    test("Esgotamento e reutilização contínua através de pilha de reciclagem", () => {
      const list = new DoubledLinkedList(false, 64, "32u", 64);
      for (let i = 0; i < 50; i++) {
        list.insertTail(i);
      }
      expect(list.length).toBe(50);
      for (let i = 0; i < 50; i++) {
        list.deleteHead();
      }
      expect(list.length).toBe(0);
      for (let i = 0; i < 50; i++) {
        list.insertTail(i * 10);
      }
      expect(list.length).toBe(50);
      expect(list.tail).toBe(490);
    });

    test("Ciclos rápidos de criação e exclusão de cursores reaproveitam slots", () => {
      const list = new DoubledLinkedList();
      const id1 = list.createCursor();
      expect(list.deleteCursor(id1)).toBe(true);
      const id2 = list.createCursor();
      expect(id2).toBe(id1);
      expect(list.deleteCursor(id2)).toBe(true);
    });

    test("Tentativa de exclusão dupla do mesmo cursor", () => {
      const list = new DoubledLinkedList();
      const id = list.createCursor();
      expect(list.deleteCursor(id)).toBe(true);
      expect(list.deleteCursor(id)).toBe(false);
    });

    test("Invariância do length perante inserções e deleções intercaladas", () => {
      const list = new DoubledLinkedList();
      expect(list.length).toBe(0);
      list.insertHead(1);
      list.insertTail(2);
      list.insertHead(0);
      expect(list.length).toBe(3);
      list.deleteHead();
      expect(list.length).toBe(2);
      list.deleteTail();
      expect(list.length).toBe(1);
      list.deleteHead();
      expect(list.length).toBe(0);
      list.deleteHead();
      expect(list.length).toBe(0);
    });
  });
});
