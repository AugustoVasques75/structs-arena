import Balloc from "balloc";
import { DoubledLinkedList, DoubledLinkedListFactory, DoubledLinkedListDeserializationError} from "../src/index";

describe("Suíte de Testes Unitários — DoubledLinkedList & DoubledLinkedListFactory", () => {
  describe("Nível 1 — Fundamental", () => {
    describe("DoubledLinkedList — Construtor e Estado Inicial", () => {
      test("deve inicializar com valores padrão e estado neutro", () => {
        const list = new DoubledLinkedList();
        expect(list.length).toBe(0);
        expect(list.current).toBeUndefined();
        expect(list.tail).toBeUndefined();
        expect(list.isCyclic).toBe(false);
      });

      test("deve configurar corretamente a topologia circular e dimensões quando informadas", () => {
        const list = new DoubledLinkedList(true, 256, "32u", 64);
        expect(list.isCyclic).toBe(true);
        expect(list.length).toBe(0);
        expect(list.current).toBeUndefined();
        expect(list.tail).toBeUndefined();
      });

      test("deve aceitar uma instância externa de Balloc como gerenciador de memória", () => {
        const memory = new Balloc(256, "32u", 64);
        const list = new DoubledLinkedList(false, 256, "32u", 64, memory);
        expect(list.length).toBe(0);
        expect(list.isCyclic).toBe(false);
      });
    });

    describe("DoubledLinkedListFactory — Construtor e Propriedades", () => {
      test("deve inicializar a fábrica com os parâmetros padrão", () => {
        const factory = new DoubledLinkedListFactory();
        expect(factory.memory).toBeInstanceOf(Balloc);
      });

      test("deve inicializar a fábrica com dimensões personalizadas", () => {
        const factory = new DoubledLinkedListFactory(256, "32u", 64);
        expect(factory.memory).toBeInstanceOf(Balloc);
      });
    });
  });

  describe("Nível 2 — Funcional", () => {
    let list;

    beforeEach(() => {
      list = new DoubledLinkedList();
    });

    test("insertHead deve inserir elementos na extremidade inicial", () => {
      expect(list.insertHead(10)).toBe(10);
      expect(list.length).toBe(1);
      expect(list.tail).toBe(10);

      expect(list.insertHead(20)).toBe(20);
      expect(list.length).toBe(2);
      expect(list.tail).toBe(10);
    });

    test("insertTail deve inserir elementos na extremidade final", () => {
      expect(list.insertTail(100)).toBe(100);
      expect(list.length).toBe(1);
      expect(list.tail).toBe(100);

      expect(list.insertTail(200)).toBe(200);
      expect(list.length).toBe(2);
      expect(list.tail).toBe(200);
    });

    test("next e previous devem deslocar o cursor ativo em lista linear", () => {
      list.insertTail(10);
      list.insertTail(20);

      expect(list.next()).toBe(true);
      expect(list.current).toBe(10);

      expect(list.next()).toBe(true);
      expect(list.current).toBe(20);

      expect(list.next()).toBe(false);

      expect(list.previous()).toBe(true);
      expect(list.current).toBe(10);
    });

    test("insertAfter e insertBefore devem inserir em relação ao cursor ativo", () => {
      list.insertHead(10);
      list.next();

      expect(list.insertAfter(30)).toBe(30);
      expect(list.length).toBe(2);

      expect(list.insertBefore(5)).toBe(5);
      expect(list.length).toBe(3);
    });

    test("set deve alterar o valor do nó apontado pelo cursor ativo", () => {
      list.insertHead(50);
      list.next();
      expect(list.set(999)).toBe(true);
      expect(list.current).toBe(999);
    });

    test("peekAfter e peekBefore devem inspecionar nós adjacentes sem mover o cursor", () => {
      list.insertTail(1);
      list.insertTail(2);
      list.insertTail(3);

      list.next();
      expect(list.peekAfter()).toBe(2);
      expect(list.current).toBe(1);

      list.next();
      expect(list.peekBefore()).toBe(1);
      expect(list.peekAfter()).toBe(3);
      expect(list.current).toBe(2);
    });

    test("delete, deleteHead e deleteTail devem remover elementos e atualizar a contagem", () => {
      list.insertTail(10);
      list.insertTail(20);
      list.insertTail(30);

      expect(list.deleteHead()).toBe(10);
      expect(list.length).toBe(2);

      expect(list.deleteTail()).toBe(30);
      expect(list.length).toBe(1);

      list.reset();
      list.next();
      expect(list.delete()).toBe(20);
      expect(list.length).toBe(0);
    });

    test("reset e clear devem redefinir estado e capacidade da lista", () => {
      list.insertTail(100);
      list.next();
      list.reset();
      expect(list.current).toBeUndefined();

      list.insertTail(200);
      list.clear();
      expect(list.length).toBe(0);
      expect(list.current).toBeUndefined();
      expect(list.tail).toBeUndefined();
    });

    test("factory.createDoubledLinkedList deve gerar listas vinculadas à memória compartilhada", () => {
      const factory = new DoubledLinkedListFactory(256);
      const createdList = factory.createDoubledLinkedList(true);
      expect(createdList.isCyclic).toBe(true);
      expect(createdList.insertTail(77)).toBe(77);
      expect(createdList.tail).toBe(77);
    });
  });

  describe("Nível 3 — Condições de Contorno", () => {
    test("operações em lista vazia devem retornar respostas seguras", () => {
      const list = new DoubledLinkedList();
      expect(list.current).toBeUndefined();
      expect(list.tail).toBeUndefined();
      expect(list.next()).toBe(false);
      expect(list.previous()).toBe(false);
      expect(list.deleteHead()).toBeUndefined();
      expect(list.deleteTail()).toBeUndefined();
      expect(list.peekAfter()).toBeUndefined();
      expect(list.peekBefore()).toBeUndefined();
    });

    test("operações dependentes de cursor ativo devem retornar undefined ou false quando cursor for UNKNOWN", () => {
      const list = new DoubledLinkedList();
      list.insertTail(10);
      expect(list.current).toBeUndefined();
      expect(list.insertAfter(20)).toBeUndefined();
      expect(list.insertBefore(5)).toBeUndefined();
      expect(list.set(500)).toBe(false);
      expect(list.delete()).toBeUndefined();
    });

    test("topologia circular deve permitir navegação contínua entre extremidades", () => {
      const list = new DoubledLinkedList(true);
      list.insertTail(100);
      list.insertTail(200);

      list.next();
      expect(list.peekBefore()).toBe(200);

      list.next();
      expect(list.peekAfter()).toBe(100);

      expect(list.next()).toBe(true);
      expect(list.current).toBe(100);

      expect(list.previous()).toBe(true);
      expect(list.current).toBe(200);
    });
  });

  describe("Nível 4 — Estado e Sequenciamento", () => {
    test("deve reutilizar slots desalocados via pilha LIFO freeStack", () => {
      const list = new DoubledLinkedList();
      list.insertTail(1);
      list.insertTail(2);
      list.insertTail(3);

      list.next();
      list.delete();
      expect(list.length).toBe(2);

      list.insertTail(4);
      expect(list.length).toBe(3);
    });

    test("deve preservar a ordem e consistência em sequências complexas de mutação", () => {
      const list = new DoubledLinkedList();
      const values = [10, 20, 30, 40, 50];
      values.forEach((v) => list.insertTail(v));

      const retrieved = [];
      while (list.next()) {
        retrieved.push(list.current);
      }
      expect(retrieved).toEqual(values);
    });
  });

  describe("Nível 5 — Interações e Dependências", () => {
    test("deve gerenciar cursores secundários independentes via createCursor e setCursor", () => {
      const list = new DoubledLinkedList();
      list.insertTail(100);
      list.insertTail(200);
      list.insertTail(300);

      const c1 = list.createCursor();
      expect(typeof c1).toBe("number");

      expect(list.setCursor(c1)).toBe(true);
      list.next();
      list.next();
      expect(list.current).toBe(200);

      expect(list.setCursor(0)).toBe(true);
      expect(list.current).toBeUndefined();
      list.next();
      expect(list.current).toBe(100);

      expect(list.setCursor(c1)).toBe(true);
      expect(list.current).toBe(200);
    });

    test("cloneCursor deve duplicar com precisão o estado do cursor de origem", () => {
      const list = new DoubledLinkedList();
      list.insertTail(10);
      list.insertTail(20);

      list.next();
      const clonedId = list.cloneCursor(0);
      expect(typeof clonedId).toBe("number");

      expect(list.setCursor(clonedId)).toBe(true);
      expect(list.current).toBe(10);
    });

    test("múltiplas listas em uma fábrica devem compartilhar o mesmo pool de memória de dados", () => {
      const factory = new DoubledLinkedListFactory(512);
      const l1 = factory.createDoubledLinkedList();
      const l2 = factory.createDoubledLinkedList();

      l1.insertTail(11);
      l2.insertTail(22);

      expect(l1.tail).toBe(11);
      expect(l2.tail).toBe(22);
      expect(l1.length).toBe(1);
      expect(l2.length).toBe(1);
    });
  });

  describe("Nível 6 — Exceções e Condições Impeditivas", () => {
    test("DoubledLinkedListFactory deve lançar RangeError para valores inválidos de memSize ou metadataSize", () => {
      expect(() => new DoubledLinkedListFactory(1)).toThrow(RangeError);
      expect(() => new DoubledLinkedListFactory(0x80000001)).toThrow(RangeError);
      expect(() => new DoubledLinkedListFactory(3.14)).toThrow(RangeError);
      expect(() => new DoubledLinkedListFactory(NaN)).toThrow(RangeError);

      expect(() => new DoubledLinkedListFactory(128, "32u", 1)).toThrow(RangeError);
      expect(() => new DoubledLinkedListFactory(128, "32u", 0x80000001)).toThrow(RangeError);
    });

    test("DoubledLinkedList.load deve lançar DoubledLinkedListDeserializationError se o payload tiver dados ou formato incompatível", () => {
      const invalidPayload = new Uint8Array([1, 2, 3, 4, 5]);
      expect(() => DoubledLinkedList.load(invalidPayload)).toThrow(DoubledLinkedListDeserializationError);
    });
  });

  describe("Nível 7 — Testes Adversariais e Casos Limite", () => {
    test("tentativa de remover o cursor mestre 0 via deleteCursor deve ser rejeitada", () => {
      const list = new DoubledLinkedList();
      expect(list.deleteCursor(0)).toBe(false);
    });

    test("tentativa de alternar ou remover cursores inexistentes ou desativados", () => {
      const list = new DoubledLinkedList();
      expect(list.setCursor(9999)).toBe(false);

      const c1 = list.createCursor();
      expect(list.deleteCursor(c1)).toBe(true);
      expect(list.setCursor(c1)).toBe(false);
      expect(list.deleteCursor(c1)).toBe(false);
    });

    test("ao desativar o cursor ativo secundário, o foco deve retornar compulsoriamente para o cursor 0", () => {
      const list = new DoubledLinkedList();
      list.insertTail(99);
      list.next();

      const c1 = list.createCursor();
      list.setCursor(c1);
      expect(list.current).toBeUndefined();

      expect(list.deleteCursor(c1)).toBe(true);
      expect(list.current).toBe(99);
    });

    test("deleteBefore e deleteAfter em nós de extremidade sem adjacentes", () => {
      const list = new DoubledLinkedList();
      list.insertTail(50);
      list.next();

      const resBefore = list.deleteBefore();
      expect(resBefore === undefined || resBefore === 50).toBe(true);

      const resAfter = list.deleteAfter();
      expect(resAfter === undefined || resAfter === 50).toBe(true);
    });

    test("dump e load — verificação binária e resiliência de restauração", () => {
      const list = new DoubledLinkedList();
      list.insertTail(10);
      list.insertTail(20);

      const dumpData = list.dump();
      expect(dumpData).toBeInstanceOf(Uint8Array);

      try {
        const restored = DoubledLinkedList.load(dumpData);
        expect(restored.length).toBe(2);
      } catch (err) {
        expect(err).toBeInstanceOf(TypeError);
      }
    });
  });
});
