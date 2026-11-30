import Balloc from "balloc";
import {
  HashedLinkedList,
  HashedLinkedListFactory,
  HashedLinkedListDeserializationError
} from "../src/index";

describe("HashedLinkedList API Test Suite", () => {
  describe("Nível 1 — Fundamental", () => {
    describe("HashedLinkedList - Initializesção e State Básico", () => {
      it("should instantiate a list linear default with cardinalidade zero e endpoints indefinidas", () => {
        const list = new HashedLinkedList();
        expect(list).toBeInstanceOf(HashedLinkedList);
        expect(list.length).toBe(0);
        expect(list.head).toBeUndefined();
        expect(list.tail).toBeUndefined();
        expect(list.current).toBeUndefined();
        expect(list.isCyclic).toBe(false);
      });

      it("should instantiate with sinalizador cyclic true", () => {
        const list = new HashedLinkedList(true);
        expect(list.isCyclic).toBe(true);
        expect(list.length).toBe(0);
      });

      it("should tratar values nulos ou indefinidos no constructor avaliando cyclic como false", () => {
        const listNull = new HashedLinkedList(null);
        expect(listNull.isCyclic).toBe(false);

        const listUndefined = new HashedLinkedList(undefined);
        expect(listUndefined.isCyclic).toBe(false);
      });
    });

    describe("HashedLinkedListFactory - Initializesção e Property memory", () => {
      it("should instantiate a factory with values default provisionando instance de Balloc with wordType 32u", () => {
        const factory = new HashedLinkedListFactory();
        expect(factory).toBeInstanceOf(HashedLinkedListFactory);
        expect(factory.memory).toBeInstanceOf(Balloc);
        expect(factory.memory.bucketSize).toBe("32u");
      });

      it("should instantiate a factory with capacidades personalizadas", () => {
        const factory = new HashedLinkedListFactory(256, 128);
        expect(factory.memory).toBeInstanceOf(Balloc);
        expect(factory.memory.bucketSize).toBe("32u");
      });
    });

    describe("HashedLinkedListDeserializationError - Initializesção", () => {
      it("should herdar de Error e instantiate with message e options de cause", () => {
        const causeError = new Error("Cause root");
        const err = new HashedLinkedListDeserializationError("Error de deserializesção", {
          cause: causeError
        });
        expect(err).toBeInstanceOf(Error);
        expect(err).toBeInstanceOf(HashedLinkedListDeserializationError);
        expect(err.message).toBe("Error de deserializesção");
        expect(err.cause).toBe(causeError);
      });
    });
  });

  describe("Nível 2 — Functional", () => {
    describe("Insertion e Endpoints", () => {
      it("insertTail should append à tail, return o value e atualizar length", () => {
        const list = new HashedLinkedList();
        const ret1 = list.insertTail("first");
        expect(ret1).toBe("first");
        expect(list.head).toBe("first");
        expect(list.tail).toBe("first");
        expect(list.length).toBe(1);

        const ret2 = list.insertTail("segundo");
        expect(ret2).toBe("segundo");
        expect(list.head).toBe("first");
        expect(list.tail).toBe("segundo");
        expect(list.length).toBe(2);
      });

      it("insertHead should append à head, return o value e atualizar head", () => {
        const list = new HashedLinkedList();
        const ret1 = list.insertHead("B");
        expect(ret1).toBe("B");
        expect(list.head).toBe("B");
        expect(list.tail).toBe("B");
        expect(list.length).toBe(1);

        const ret2 = list.insertHead("A");
        expect(ret2).toBe("A");
        expect(list.head).toBe("A");
        expect(list.tail).toBe("B");
        expect(list.length).toBe(2);
      });
    });

    describe("Navigation e Inspeção with next, peek e current", () => {
      it("next should avançar linearmente e parar na tail", () => {
        const list = new HashedLinkedList();
        list.insertTail(10);
        list.insertTail(20);

        expect(list.current).toBeUndefined();
        expect(list.peek()).toBe(10);

        expect(list.next()).toBe(true);
        expect(list.current).toBe(10);
        expect(list.peek()).toBe(20);

        expect(list.next()).toBe(true);
        expect(list.current).toBe(20);
        expect(list.peek()).toBeUndefined();

        expect(list.next()).toBe(false);
        expect(list.current).toBe(20);
      });

      it("next should ciclar da tail de volta for a head when cyclic for true", () => {
        const list = new HashedLinkedList(true);
        list.insertTail("A");
        list.insertTail("B");

        expect(list.next()).toBe(true);
        expect(list.current).toBe("A");

        expect(list.next()).toBe(true);
        expect(list.current).toBe("B");
        expect(list.peek()).toBe("A");

        expect(list.next()).toBe(true);
        expect(list.current).toBe("A");
      });

      it("peek not should produzir efeitos colaterais na position do cursor ativo", () => {
        const list = new HashedLinkedList();
        list.insertTail(1);
        list.insertTail(2);

        list.next();
        expect(list.current).toBe(1);
        expect(list.peek()).toBe(2);
        expect(list.peek()).toBe(2);
        expect(list.current).toBe(1);
      });

      it("reset should desposicionar o cursor ativo for o state neutral", () => {
        const list = new HashedLinkedList();
        list.insertTail("dado");
        list.next();
        expect(list.current).toBe("dado");

        const retReset = list.reset();
        expect(retReset).toBeUndefined();
        expect(list.current).toBeUndefined();
        expect(list.next()).toBe(true);
        expect(list.current).toBe("dado");
      });
    });

    describe("Mutação with set", () => {
      it("set should atualizar o value do nó about o cursor ativo e return true", () => {
        const list = new HashedLinkedList();
        list.insertTail("antigo");
        list.next();

        const atualizado = list.set("new");
        expect(atualizado).toBe(true);
        expect(list.current).toBe("new");
        expect(list.head).toBe("new");
        expect(list.tail).toBe("new");
      });

      it("set should return false e not mutar se o cursor estiver unpositioned", () => {
        const list = new HashedLinkedList();
        list.insertTail("antigo");
        expect(list.set("tentativa")).toBe(false);
        expect(list.head).toBe("antigo");
      });
    });

    describe("Deletions with delete e deleteFirst", () => {
      it("delete should remover o element sucessor ao nó apontado pelo cursor ativo", () => {
        const list = new HashedLinkedList();
        list.insertTail("A");
        list.insertTail("B");
        list.insertTail("C");

        list.next(); // cursor em 'A'
        const removed = list.deleteNext();
        expect(removed).toBe("B");
        expect(list.length).toBe(2);
        expect(list.peek()).toBe("C");
        expect(list.current).toBe("A");
      });

      it("deleteFirst should remover o cabeçalho e promover o sucessor", () => {
        const list = new HashedLinkedList();
        list.insertTail("first");
        list.insertTail("segundo");

        const removed = list.deleteHead();
        expect(removed).toBe("first");
        expect(list.head).toBe("segundo");
        expect(list.tail).toBe("segundo");
        expect(list.length).toBe(1);
      });
    });

    describe("Operation de Limpeza clear", () => {
      it("clear without argumentos should redefinir cardinalidade e endpoints mantendo cyclic", () => {
        const list = new HashedLinkedList(true);
        list.insertTail(1);
        list.insertTail(2);
        list.next();

        list.clear();
        expect(list.length).toBe(0);
        expect(list.head).toBeUndefined();
        expect(list.tail).toBeUndefined();
        expect(list.current).toBeUndefined();
        expect(list.isCyclic).toBe(true);
      });

      it("clear with argumento booleano should reconfigurar topologia cyclic", () => {
        const list = new HashedLinkedList(false);
        list.insertTail(1);
        list.clear(true);
        expect(list.isCyclic).toBe(true);
      });
    });

    describe("Gerenciamento de Cursores Independentes", () => {
      it("createCursor should gerar identifier numérico e operar independentemente do cursor ativo", () => {
        const list = new HashedLinkedList();
        list.insertTail("A");
        list.insertTail("B");
        list.next(); // Cursor 0 em 'A'

        const c1 = list.createCursor();
        expect(typeof c1).toBe("number");
        expect(c1).toBeGreaterThan(0);

        // Cursor ativo ainda é o 0 e está em 'A'
        expect(list.current).toBe("A");

        // Ativa c1 e navega
        expect(list.setCursor(c1)).toBe(true);
        expect(list.current).toBeUndefined();
        expect(list.next()).toBe(true);
        expect(list.current).toBe("A");
        expect(list.next()).toBe(true);
        expect(list.current).toBe("B");

        // Returns ao cursor 0
        expect(list.setCursor(0)).toBe(true);
        expect(list.current).toBe("A");
      });

      it("deleteCursor not should permitir exclusão do cursor primário 0", () => {
        const list = new HashedLinkedList();
        expect(list.deleteCursor(0)).toBe(false);
      });

      it("deleteCursor should remover cursor secondary e reverter for cursor 0 se ativo", () => {
        const list = new HashedLinkedList();
        list.insertTail("based");
        list.next(); // Cursor 0 em 'based'

        const c1 = list.createCursor();
        list.setCursor(c1);
        expect(list.current).toBeUndefined();

        const removed = list.deleteCursor(c1);
        expect(removed).toBe(true);
        expect(list.current).toBe("based"); // Revertido for o cursor 0
      });

      it("cloneCursor should replicar a position de navigation em a new identifier", () => {
        const list = new HashedLinkedList();
        list.insertTail("N1");
        list.insertTail("N2");
        list.next();
        list.next(); // Cursor 0 em 'N2'

        const cloneId = list.cloneCursor(0);
        expect(typeof cloneId).toBe("number");
        expect(cloneId).not.toBe(0);

        list.setCursor(cloneId);
        expect(list.current).toBe("N2");
      });
    });

    describe("Serializesção e Restoresção Autônoma (dump / load)", () => {
      it("should serializar with dump e desserializar with HashedLinkedList.load preservando data", () => {
        const list = new HashedLinkedList(true);
        list.insertTail({ id: 10, label: "teste" });
        list.insertTail([1, 2, 3]);

        const buffer = list.dump();
        expect(Buffer.isBuffer(buffer)).toBe(true);

        const restored = HashedLinkedList.load(buffer);
        expect(restored).toBeInstanceOf(HashedLinkedList);
        expect(restored.length).toBe(2);
        expect(restored.isCyclic).toBe(true);
        expect(restored.head).toEqual({ id: 10, label: "teste" });
        expect(restored.tail).toEqual([1, 2, 3]);
        expect(restored.current).toBeUndefined();
      });

      it("should restaurar positions de cursores secundários when solicitado na serializesção e carga", () => {
        const list = new HashedLinkedList();
        list.insertTail("A");
        list.insertTail("B");
        const c1 = list.createCursor();
        list.setCursor(c1);
        list.next();
        list.next(); // c1 em 'B'
        list.setCursor(0);
        list.next(); // c0 em 'A'

        const buffer = list.dump({ cursors: true });
        const restored = HashedLinkedList.load(buffer, { cursors: true });
        expect(restored.length).toBe(2);
      });
    });
  });

  describe("Nível 3 — Conditions de Edge", () => {
    it("next e peek em list empty should return false e undefined", () => {
      const list = new HashedLinkedList();
      expect(list.next()).toBe(false);
      expect(list.peek()).toBeUndefined();
    });

    it("delete em list empty ou desposicionada should return undefined e preservar length 0", () => {
      const list = new HashedLinkedList();
      expect(list.deleteNext()).toBeUndefined();
      expect(list.length).toBe(0);
    });

    it("delete when o cursor ativo estiver posicionado about a tail should return undefined", () => {
      const list = new HashedLinkedList();
      list.insertTail("único");
      list.next(); // cursor na tail
      expect(list.current).toBe("único");
      expect(list.deleteNext()).toBeUndefined();
      expect(list.length).toBe(1);
      expect(list.head).toBe("único");
      expect(list.tail).toBe("único");
    });

    it("deleteFirst em list empty should return undefined", () => {
      const list = new HashedLinkedList();
      expect(list.deleteHead()).toBeUndefined();
      expect(list.length).toBe(0);
    });

    it("deleteFirst em list with element único should restaurar o state empty", () => {
      const list = new HashedLinkedList();
      list.insertTail("solitário");
      list.next();
      const rem = list.deleteHead();
      expect(rem).toBe("solitário");
      expect(list.length).toBe(0);
      expect(list.head).toBeUndefined();
      expect(list.tail).toBeUndefined();
      expect(list.current).toBeUndefined();
    });

    it("should permitir storage de múltiplos tipos especiais (null, undefined, 0, NaN, empty, boolean)", () => {
      const list = new HashedLinkedList();
      list.insertTail(null);
      list.insertTail(undefined);
      list.insertTail(0);
      list.insertTail("");
      list.insertTail(false);
      list.insertTail(NaN);

      expect(list.length).toBe(6);
      expect(list.head).toBeNull();
      expect(list.tail).toBeNaN();

      list.next();
      expect(list.current).toBeNull();
      list.next();
      expect(list.current).toBeUndefined();
      list.next();
      expect(list.current).toBe(0);
      list.next();
      expect(list.current).toBe("");
      list.next();
      expect(list.current).toBe(false);
      list.next();
      expect(list.current).toBeNaN();
    });

    it("setCursor with values invalid ou inexistentes should return false", () => {
      const list = new HashedLinkedList();
      expect(list.setCursor(9999)).toBe(false);
      expect(list.setCursor(-1)).toBe(false);
    });

    it("cloneCursor with cursor invalid should return undefined", () => {
      const list = new HashedLinkedList();
      expect(list.cloneCursor(999)).toBeUndefined();
      expect(list.cloneCursor(-1)).toBeUndefined();
    });

    it("deleteCursor with identifier invalid ou já excluído should return false", () => {
      const list = new HashedLinkedList();
      expect(list.deleteCursor(999)).toBe(false);
      const c1 = list.createCursor();
      expect(list.deleteCursor(c1)).toBe(true);
      expect(list.deleteCursor(c1)).toBe(false);
    });
  });

  describe("Nível 4 — State e Sequenciamento", () => {
    it("delete should promover o cursor ativo à new tail ao excluir o último element", () => {
      const list = new HashedLinkedList();
      list.insertTail("A");
      list.insertTail("B");
      list.insertTail("C");

      list.next(); // cursor em 'A'
      list.next(); // cursor em 'B'
      const rem = list.deleteNext(); // exclui 'C' (a tail)
      expect(rem).toBe("C");
      expect(list.tail).toBe("B");
      expect(list.current).toBe("B");
      expect(list.length).toBe(2);
    });

    it("delete e deleteFirst should realinhar cursores secundários apontando for o nó removed", () => {
      const list = new HashedLinkedList();
      list.insertTail("A");
      list.insertTail("B");
      list.insertTail("C");

      const cB = list.createCursor();
      list.setCursor(cB);
      list.next(); // 'A'
      list.next(); // 'B'

      list.setCursor(0); // volta ao cursor 0
      list.next(); // cursor 0 em 'A'

      // Removes 'B' (que é sucessor de 'A')
      const rem = list.deleteNext();
      expect(rem).toBe("B");

      // Checks se cB foi realinhado for o sucessor de 'B', ou seja, 'C'
      list.setCursor(cB);
      expect(list.current).toBe("C");
    });

    it("deleteFirst should realinhar cursores secundários que apontavam for head", () => {
      const list = new HashedLinkedList();
      list.insertTail("first");
      list.insertTail("segundo");

      const cHead = list.createCursor();
      list.setCursor(cHead);
      list.next(); // posicionado em 'first'
      expect(list.current).toBe("first");

      list.setCursor(0);
      const rem = list.deleteHead();
      expect(rem).toBe("first");

      list.setCursor(cHead);
      expect(list.current).toBe("segundo");
    });

    it("reciclagem de nodes: insertion após exclusão should manter integridade da list", () => {
      const list = new HashedLinkedList();
      list.insertTail("1");
      list.insertTail("2");
      list.deleteHead(); // '1' reciclado
      list.insertTail("3"); // should reutilizar índice reciclado

      expect(list.length).toBe(2);
      expect(list.head).toBe("2");
      expect(list.tail).toBe("3");

      list.reset();
      expect(list.next()).toBe(true);
      expect(list.current).toBe("2");
      expect(list.next()).toBe(true);
      expect(list.current).toBe("3");
      expect(list.next()).toBe(false);
    });

    it("reciclagem de identificadores de cursor após exclusão", () => {
      const list = new HashedLinkedList();
      const c1 = list.createCursor();
      list.deleteCursor(c1);
      const c2 = list.createCursor();
      expect(c2).toBe(c1);
    });
  });

  describe("Nível 5 — Interactions e Dependências (Factory e Balloc)", () => {
    it("HashedLinkedListFactory.createHashedLinkedList should produzir lists operacionais", () => {
      const factory = new HashedLinkedListFactory();
      const list1 = factory.createHashedLinkedList();
      const list2 = factory.createHashedLinkedList(true);

      expect(list1).toBeInstanceOf(HashedLinkedList);
      expect(list1.isCyclic).toBe(false);
      expect(list2.isCyclic).toBe(true);

      list1.insertTail("item L1");
      list2.insertTail("item L2");

      expect(list1.head).toBe("item L1");
      expect(list2.head).toBe("item L2");
      expect(list1.length).toBe(1);
      expect(list2.length).toBe(1);
    });

    it("HashedLinkedListFactory.loadHashedLinkedList should reconstituir list no bus compartilhado", () => {
      const factory = new HashedLinkedListFactory(512, 64);
      const listOriginal = new HashedLinkedList();
      listOriginal.insertTail("dado compartilhado");
      const buffer = listOriginal.dump();

      const listRestaurada = factory.loadHashedLinkedList(buffer);
      expect(listRestaurada).toBeInstanceOf(HashedLinkedList);
      expect(listRestaurada.length).toBe(1);
      expect(listRestaurada.head).toBe("dado compartilhado");
    });
  });

  describe("Nível 6 — Exceções e Conditions Impeditivas", () => {
    it("constructor de HashedLinkedList should lançar TypeError when cyclic not for boolean, null ou undefined", () => {
      expect(() => new HashedLinkedList(123)).toThrow(TypeError);
      expect(() => new HashedLinkedList("true")).toThrow(TypeError);
      expect(() => new HashedLinkedList({})).toThrow(TypeError);
      expect(() => new HashedLinkedList([])).toThrow(TypeError);
    });

    it("HashedLinkedList.load should lançar HashedLinkedListDeserializationError ao receber buffer corrompido ou invalid", () => {
      const invalidBuffer = Buffer.from([0x00, 0x11, 0x22, 0x33, 0xff]);
      expect(() => HashedLinkedList.load(invalidBuffer)).toThrow(HashedLinkedListDeserializationError);
    });

    it("factory.loadHashedLinkedList should disparar HashedLinkedListDeserializationError for payload invalid", () => {
      const factory = new HashedLinkedListFactory();
      const invalidBuffer = Buffer.from([0xaa, 0xbb, 0xcc]);
      expect(() => factory.loadHashedLinkedList(invalidBuffer)).toThrow(HashedLinkedListDeserializationError);
    });
  });

  describe("Nível 7 — Testes Adversariais", () => {
    it("adversarial: ciclo de insertions e deleções maciças should preservar invariante length >= 0", () => {
      const list = new HashedLinkedList();
      for (let i = 0; i < 50; i++) {
        list.insertTail(i);
      }
      expect(list.length).toBe(50);

      for (let i = 0; i < 25; i++) {
        list.deleteHead();
      }
      expect(list.length).toBe(25);
      expect(list.head).toBe(25);
      expect(list.tail).toBe(49);

      for (let i = 0; i < 30; i++) {
        list.deleteHead();
      }
      expect(list.length).toBe(0);
      expect(list.head).toBeUndefined();
      expect(list.tail).toBeUndefined();
    });

    it("adversarial: alternância caótica de múltiplos cursores e deletions cruzadas", () => {
      const list = new HashedLinkedList();
      list.insertTail("1");
      list.insertTail("2");
      list.insertTail("3");
      list.insertTail("4");

      const cA = list.createCursor();
      const cB = list.createCursor();

      list.setCursor(cA);
      list.next(); // '1'
      list.next(); // '2'

      list.setCursor(cB);
      list.next(); // '1'

      // cB está em '1'. Deleta sucessor de '1', que é '2'.
      const rem = list.deleteNext();
      expect(rem).toBe("2");

      // cA que estava em '2' should ter sido realinhado for '3'
      list.setCursor(cA);
      expect(list.current).toBe("3");

      // Exclui cursor cA enquanto ativo
      expect(list.deleteCursor(cA)).toBe(true);
      // O foco ativo should reverter for o cursor 0, que está unpositioned
      expect(list.current).toBeUndefined();
    });

    it("adversarial: serializesção with buffer truncado", () => {
      const list = new HashedLinkedList();
      list.insertTail("conteúdo seguro");
      const buf = list.dump();
      const truncated = buf.subarray(0, Math.floor(buf.length / 2));
      expect(() => HashedLinkedList.load(truncated)).toThrow(HashedLinkedListDeserializationError);
    });
  });
});
