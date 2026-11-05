import Balloc from "balloc";
import { decode, encode } from "cbor-x";
import {
  HashedDoubledLinkedList,
  HashedDoubledLinkedListFactory,
  HashedDoubledLinkedListDeserializationError
} from "../src/index";

const readValues = (list) => {
  list.reset();
  const values = [];
  for (let i = 0; i < list.length; i++) {
    expect(list.next()).toBe(true);
    values.push(list.current);
  }
  return values;
};

const makeList = (values = [], cyclic = false) => {
  const list = new HashedDoubledLinkedList(cyclic);
  values.forEach(value => list.insertTail(value));
  return list;
};

describe("HashedDoubledLinkedList — Black-box contract suite", () => {
  describe("1. Estado inicial e construtores", () => {
    test.each([undefined, false, true])("inicializa vazia com cyclic=%s", cyclic => {
      const list = cyclic === undefined ? new HashedDoubledLinkedList() : new HashedDoubledLinkedList(cyclic);
      expect(list.length).toBe(0);
      expect(list.current).toBeUndefined();
      expect(list.tail).toBeUndefined();
      expect(list.isCyclic).toBe(cyclic ?? false);
    });

    test("aceita um Balloc externo sem alterar o estado inicial", () => {
      const memory = new Balloc(256, "32u", 64);
      const list = new HashedDoubledLinkedList(false, 256, "32u", 64, memory);
      expect(list.length).toBe(0);
      expect(list.current).toBeUndefined();
      expect(list.tail).toBeUndefined();
    });

    test("o cursor padrão começa neutro mesmo quando a lista já contém elementos", () => {
      const list = makeList([10, 20, 30]);
      expect(list.current).toBeUndefined();
      expect(list.next()).toBe(true);
      expect(list.current).toBe(10);
    });
  });

  describe("2. Navegação e topologia", () => {
    test("next parte da cabeça quando o cursor está neutro", () => {
      const list = makeList([11, 22, 33]);
      expect(list.next()).toBe(true);
      expect(list.current).toBe(11);
    });

    test("previous parte da cauda quando o cursor está neutro", () => {
      const list = makeList([11, 22, 33]);
      expect(list.previous()).toBe(true);
      expect(list.current).toBe(33);
    });

    test("limites lineares não deslocam o cursor", () => {
      const list = makeList([1, 2]);
      expect(list.previous()).toBe(true);
      expect(list.current).toBe(2);
      expect(list.previous()).toBe(true);
      expect(list.current).toBe(1);
      expect(list.previous()).toBe(false);
      expect(list.current).toBe(1);

      expect(list.next()).toBe(true);
      expect(list.current).toBe(2);
      expect(list.next()).toBe(false);
      expect(list.current).toBe(2);
    });

    test("navegação cíclica atravessa as duas extremidades", () => {
      const list = makeList([1, 2, 3], true);

      expect(list.previous()).toBe(true);
      expect(list.current).toBe(3);
      expect(list.next()).toBe(true);
      expect(list.current).toBe(1);

      expect(list.next()).toBe(true);
      expect(list.current).toBe(2);
      expect(list.next()).toBe(true);
      expect(list.current).toBe(3);
      expect(list.next()).toBe(true);
      expect(list.current).toBe(1);
    });

    test("peekAfter e peekBefore não modificam o cursor", () => {
      const list = makeList([10, 20, 30]);
      expect(list.peekAfter()).toBe(10);
      expect(list.current).toBeUndefined();

      list.next();
      expect(list.current).toBe(10);
      expect(list.peekAfter()).toBe(20);
      expect(list.current).toBe(10);

      list.next();
      expect(list.current).toBe(20);
      expect(list.peekBefore()).toBe(10);
      expect(list.peekAfter()).toBe(30);
      expect(list.current).toBe(20);
    });

    test("peek nas extremidades respeita a topologia", () => {
      const linear = makeList([1, 2]);
      linear.previous();
      expect(linear.peekAfter()).toBeUndefined();
      expect(linear.peekBefore()).toBe(1);

      const cyclic = makeList([1, 2], true);
      cyclic.previous();
      expect(cyclic.current).toBe(2);
      expect(cyclic.peekAfter()).toBe(1);
      expect(cyclic.peekBefore()).toBe(1);
    });

    test("navegação em lista vazia é estável", () => {
      const list = new HashedDoubledLinkedList();
      expect(list.next()).toBe(false);
      expect(list.previous()).toBe(false);
      expect(list.current).toBeUndefined();
      expect(list.peekAfter()).toBeUndefined();
      expect(list.peekBefore()).toBeUndefined();
    });
  });

  describe("3. Inserção e substituição", () => {
    test("insertHead e insertTail preservam a ordem observável", () => {
      const list = new HashedDoubledLinkedList();
      expect(list.insertHead(20)).toBe(20);
      expect(list.insertHead(10)).toBe(10);
      expect(list.insertTail(30)).toBe(30);

      expect(list.length).toBe(3);
      expect(list.tail).toBe(30);
      expect(readValues(list)).toEqual([10, 20, 30]);
    });

    test("insertAfter insere imediatamente após o cursor", () => {
      const list = makeList([10, 30, 40]);
      list.next();

      expect(list.insertAfter(20)).toBe(20);
      expect(list.length).toBe(4);
      expect(readValues(list)).toEqual([10, 20, 30, 40]);
    });

    test("insertBefore insere imediatamente antes do cursor", () => {
      const list = makeList([10, 30, 40]);
      list.next();
      list.next();

      expect(list.insertBefore(20)).toBe(20);
      expect(list.length).toBe(4);
      expect(readValues(list)).toEqual([10, 20, 30, 40]);
    });

    test("inserções relativas atualizam corretamente cabeça e cauda", () => {
      const list = makeList([10, 20]);
      list.next();
      expect(list.insertBefore(5)).toBe(5);
      expect(readValues(list)).toEqual([5, 10, 20]);

      list.reset();
      list.previous();
      expect(list.insertAfter(30)).toBe(30);
      expect(list.tail).toBe(30);
      expect(readValues(list)).toEqual([5, 10, 20, 30]);
    });

    test("insertAfter e insertBefore falham sem cursor válido", () => {
      const list = makeList([1, 2]);
      expect(list.insertAfter(3)).toBeUndefined();
      expect(list.insertBefore(0)).toBeUndefined();
      expect(list.length).toBe(2);
      expect(readValues(list)).toEqual([1, 2]);
    });

    test("set altera somente o valor corrente", () => {
      const list = makeList([10, 20, 30]);
      list.next();
      list.next();

      expect(list.set(200)).toBe(true);
      expect(list.current).toBe(200);
      expect(list.length).toBe(3);
      expect(list.tail).toBe(30);
      expect(readValues(list)).toEqual([10, 200, 30]);
    });

    test("set retorna false com cursor neutro", () => {
      const list = makeList([1]);
      expect(list.set(2)).toBe(false);
      expect(list.length).toBe(1);
      expect(readValues(list)).toEqual([1]);
    });
  });

  describe("4. Exclusões e reposicionamento", () => {
    test("delete remove o nó corrente e avança por padrão", () => {
      const list = makeList([10, 20, 30]);
      list.next();
      list.next();

      expect(list.delete()).toBe(20);
      expect(list.current).toBe(30);
      expect(list.length).toBe(2);
      expect(readValues(list)).toEqual([10, 30]);
    });

    test("delete(false) reposiciona para o nó anterior", () => {
      const list = makeList([10, 20, 30]);
      list.next();
      list.next();

      expect(list.delete(false)).toBe(20);
      expect(list.current).toBe(10);
      expect(readValues(list)).toEqual([10, 30]);
    });

    test("deleteHead e deleteTail mantêm os limites consistentes", () => {
      const list = makeList([10, 20, 30]);
      expect(list.deleteHead()).toBe(10);
      expect(list.length).toBe(2);
      expect(readValues(list)).toEqual([20, 30]);

      expect(list.deleteTail()).toBe(30);
      expect(list.length).toBe(1);
      expect(list.tail).toBe(20);
      expect(readValues(list)).toEqual([20]);
    });

    test.each(["delete", "deleteHead", "deleteTail"])("%s remove corretamente o único nó", operation => {
      const list = makeList([99]);
      if (operation === "delete") {
        list.next();
        expect(list.delete()).toBe(99);
      } else {
        expect(list[operation]()).toBe(99);
      }

      expect(list.length).toBe(0);
      expect(list.current).toBeUndefined();
      expect(list.tail).toBeUndefined();
      expect(list.next()).toBe(false);
    });

    test("deleteBefore preserva o cursor corrente", () => {
      const list = makeList([10, 20, 30]);
      list.next();
      list.next();

      expect(list.deleteBefore()).toBe(10);
      expect(list.current).toBe(20);
      expect(list.length).toBe(2);
      expect(readValues(list)).toEqual([20, 30]);
    });

    test("deleteAfter preserva o cursor corrente", () => {
      const list = makeList([10, 20, 30]);
      list.next();

      expect(list.deleteAfter()).toBe(20);
      expect(list.current).toBe(10);
      expect(list.length).toBe(2);
      expect(readValues(list)).toEqual([10, 30]);
    });

    test("deleteBefore e deleteAfter não removem nós inexistentes", () => {
      const list = makeList([10, 20]);
      list.next();

      expect(list.deleteBefore()).toBeUndefined();
      expect(list.current).toBe(10);
      expect(list.deleteAfter()).toBe(20);
      expect(list.current).toBe(10);
      expect(list.deleteAfter()).toBeUndefined();
      expect(list.length).toBe(1);
    });

    test("operações de exclusão em lista vazia não alteram o estado", () => {
      const list = new HashedDoubledLinkedList();
      expect(list.delete()).toBeUndefined();
      expect(list.deleteBefore()).toBeUndefined();
      expect(list.deleteAfter()).toBeUndefined();
      expect(list.deleteHead()).toBeUndefined();
      expect(list.deleteTail()).toBeUndefined();
      expect(list.length).toBe(0);
    });

    test("delete com cursor neutro não remove elementos", () => {
      const list = makeList([1, 2, 3]);
      expect(list.delete()).toBeUndefined();
      expect(list.length).toBe(3);
      expect(readValues(list)).toEqual([1, 2, 3]);
    });
  });

  describe("5. Cursores secundários", () => {
    test("cursores possuem posições independentes", () => {
      const list = makeList([10, 20, 30]);
      const secondary = list.createCursor();

      expect(Number.isInteger(secondary)).toBe(true);
      expect(secondary).toBeGreaterThan(0);

      list.next();
      list.setCursor(secondary);
      expect(list.current).toBeUndefined();
      list.next();
      expect(list.current).toBe(10);
      list.next();

      list.setCursor(0);
      expect(list.current).toBe(10);
      list.next();
      expect(list.current).toBe(20);

      list.setCursor(secondary);
      expect(list.current).toBe(20);
    });

    test("cloneCursor replica a posição do cursor de origem", () => {
      const list = makeList([1, 2, 3]);
      list.next();
      list.next();

      const clone = list.cloneCursor(0);
      expect(Number.isInteger(clone)).toBe(true);
      expect(clone).toBeGreaterThan(0);

      list.setCursor(clone);
      expect(list.current).toBe(2);
      list.next();
      expect(list.current).toBe(3);

      list.setCursor(0);
      expect(list.current).toBe(2);
    });

    test("cloneCursor rejeita identificadores inválidos", () => {
      const list = new HashedDoubledLinkedList();
      expect(list.cloneCursor(-1)).toBeUndefined();
      expect(list.cloneCursor(9999)).toBeUndefined();
    });

    test("cursor primário não pode ser removido", () => {
      const list = makeList([7]);
      expect(list.deleteCursor(0)).toBe(false);
      expect(list.setCursor(0)).toBe(true);
      expect(list.next()).toBe(true);
      expect(list.current).toBe(7);
    });

    test("cursor removido deixa de ser selecionável ou removível novamente", () => {
      const list = new HashedDoubledLinkedList();
      const cursor = list.createCursor();

      expect(list.deleteCursor(cursor)).toBe(true);
      expect(list.setCursor(cursor)).toBe(false);
      expect(list.deleteCursor(cursor)).toBe(false);
    });

    test("remover o cursor ativo restaura o cursor primário", () => {
      const list = makeList([10, 20]);
      list.next();

      const cursor = list.createCursor();
      list.setCursor(cursor);
      list.next();

      expect(list.deleteCursor(cursor)).toBe(true);
      expect(list.current).toBe(10);
    });

    test("remoção de nó atualiza todos os cursores que apontavam para ele", () => {
      const list = makeList([10, 20, 30]);
      list.next();
      list.next();

      const secondary = list.cloneCursor(0);
      list.setCursor(0);
      expect(list.delete()).toBe(20);
      expect(list.current).toBe(30);

      list.setCursor(secondary);
      expect(list.current).toBe(30);
    });
  });

  describe("6. Reset e clear", () => {
    test("reset neutraliza apenas o cursor ativo", () => {
      const list = makeList([1, 2]);
      list.next();

      const secondary = list.cloneCursor(0);
      list.reset();
      expect(list.current).toBeUndefined();
      expect(list.length).toBe(2);

      list.setCursor(secondary);
      expect(list.current).toBe(1);
    });

    test("clear esvazia a lista e mantém a topologia quando omitida", () => {
      const list = makeList([1, 2, 3], true);
      list.next();
      list.clear();

      expect(list.length).toBe(0);
      expect(list.current).toBeUndefined();
      expect(list.tail).toBeUndefined();
      expect(list.isCyclic).toBe(true);
    });

    test("clear pode redefinir explicitamente a topologia", () => {
      const list = makeList([1, 2], false);
      list.clear(true);
      expect(list.isCyclic).toBe(true);
      expect(list.length).toBe(0);

      list.insertTail(3);
      list.insertTail(4);
      list.previous();
      expect(list.current).toBe(4);
      expect(list.previous()).toBe(true);
      expect(list.current).toBe(3);
      expect(list.previous()).toBe(true);
      expect(list.current).toBe(4);
    });

    test("lista continua utilizável após clear", () => {
      const list = makeList([1, 2]);
      list.clear();
      list.insertTail(100);
      expect(list.length).toBe(1);
      expect(list.next()).toBe(true);
      expect(list.current).toBe(100);
    });
  });

  describe("7. Serialização e restauração", () => {
    test.each([false, true])("dump/load preserva conteúdo e topologia cyclic=%s", cyclic => {
      const original = makeList([10, 20, 30, 40], cyclic);
      const dump = original.dump();

      expect(dump).toBeInstanceOf(Uint8Array);
      const restored = HashedDoubledLinkedList.load(dump);
      expect(restored).toBeInstanceOf(HashedDoubledLinkedList);
      expect(restored.length).toBe(4);
      expect(restored.isCyclic).toBe(cyclic);
      expect(restored.tail).toBe(40);
      expect(readValues(restored)).toEqual([10, 20, 30, 40]);
    });

    test("dump/load preserva cursor neutro no estado restaurado", () => {
      const original = makeList([1, 2, 3]);
      original.next();
      const restored = HashedDoubledLinkedList.load(original.dump());

      expect(restored.current).toBeUndefined();
      expect(restored.next()).toBe(true);
      expect(restored.current).toBe(1);
    });

    test("dump sem cursores secundários restaura somente o cursor padrão", () => {
      const original = makeList([10, 20]);
      const secondary = original.createCursor();
      original.setCursor(secondary);
      original.next();

      const restored = HashedDoubledLinkedList.load(original.dump(), { cursors: false });
      expect(restored.current).toBeUndefined();
      expect(restored.setCursor(secondary)).toBe(false);
      expect(restored.next()).toBe(true);
      expect(restored.current).toBe(10);
    });

    test("dump com cursors=true preserva a navegabilidade dos cursores", () => {
      const original = makeList([10, 20, 30]);
      const secondary = original.createCursor();

      original.next();
      original.setCursor(secondary);
      original.next();
      original.next();

      const restored = HashedDoubledLinkedList.load(original.dump({ cursors: true }), { cursors: true });
      expect(restored.length).toBe(3);
      expect(restored.setCursor(secondary)).toBe(true);
      expect(restored.current).toBe(20);
    });

    test("load aceita um alocador externo", () => {
      const original = makeList([5, 10, 15]);
      const memory = new Balloc(256, "32u", 64);
      const restored = HashedDoubledLinkedList.load(original.dump(), {}, memory);

      expect(restored.length).toBe(3);
      expect(readValues(restored)).toEqual([5, 10, 15]);
    });

    test.each([
      new Uint8Array(),
      new Uint8Array([1, 2, 3, 4, 5]),
      new Uint8Array([255, 255, 255, 255])
    ])("load rejeita payload inválido", payload => {
      expect(() => HashedDoubledLinkedList.load(payload))
        .toThrow(HashedDoubledLinkedListDeserializationError);
    });

    test("erro de desserialização deriva de Error", () => {
      const error = new HashedDoubledLinkedListDeserializationError("payload inválido");
      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe("HashedDoubledLinkedListDeserializationError");
      expect(error.message).toBe("payload inválido");
    });

    test("erro de desserialização preserva cause quando fornecida", () => {
      const cause = new TypeError("causa original");
      const error = new HashedDoubledLinkedListDeserializationError("falha", { cause });

      expect(error.cause).toBe(cause);
    });
  });

  describe("8. Factory e memória compartilhada", () => {
    test("factory cria listas lineares e cíclicas", () => {
      const factory = new HashedDoubledLinkedListFactory();
      const linear = factory.createHashedDoubledLinkedList();
      const cyclic = factory.createHashedDoubledLinkedList(true);

      expect(linear.isCyclic).toBe(false);
      expect(cyclic.isCyclic).toBe(true);
      expect(linear.length).toBe(0);
      expect(cyclic.length).toBe(0);
    });

    test("factory expõe uma instância Balloc", () => {
      const factory = new HashedDoubledLinkedListFactory();
      expect(factory.memory).toBeInstanceOf(Balloc);
    });

    test.each([
      [1, "32u", 64],
      [0, "32u", 64],
      [0x80000001, "32u", 64],
      [3.14, "32u", 64],
      [NaN, "32u", 64],
      [128, "32u", 1],
      [128, "32u", 0],
      [128, "32u", 0x80000001]
    ])("factory rejeita dimensões inválidas: %p", (memSize, bucketSize, metadataSize) => {
      expect(() => new HashedDoubledLinkedListFactory(memSize, bucketSize, metadataSize))
        .toThrow(RangeError);
    });

    test("factory aceita os limites mínimos documentados", () => {
      expect(() => new HashedDoubledLinkedListFactory(2, "32u", 16)).not.toThrow();
    });

    test("listas criadas pela mesma factory mantêm estados lógicos independentes", () => {
      const factory = new HashedDoubledLinkedListFactory(512);
      const a = factory.createHashedDoubledLinkedList();
      const b = factory.createHashedDoubledLinkedList();

      a.insertTail(111);
      b.insertTail(222);
      b.insertTail(333);

      expect(a.length).toBe(1);
      expect(a.tail).toBe(111);
      expect(b.length).toBe(2);
      expect(b.tail).toBe(333);
      expect(readValues(a)).toEqual([111]);
      expect(readValues(b)).toEqual([222, 333]);
    });

    test("factory restaura listas serializadas", () => {
      const original = makeList([10, 20, 30], true);
      const factory = new HashedDoubledLinkedListFactory(512);
      const restored = factory.loadHashedDoubledLinkedList(original.dump());

      expect(restored.length).toBe(3);
      expect(restored.isCyclic).toBe(true);
      expect(readValues(restored)).toEqual([10, 20, 30]);
    });

    test("factory rejeita payload inválido com erro específico", () => {
      const factory = new HashedDoubledLinkedListFactory();
      expect(() => factory.loadHashedDoubledLinkedList(new Uint8Array([1, 2, 3])))
        .toThrow(HashedDoubledLinkedListDeserializationError);
    });
  });

  describe("9. Testes metamórficos e sequências", () => {
    test("sequência determinística de inserções e exclusões preserva o modelo externo", () => {
      const list = new HashedDoubledLinkedList();
      const model = [];

      const operations = [
        () => { list.insertTail(10); model.push(10); },
        () => { list.insertHead(5); model.unshift(5); },
        () => { list.insertTail(20); model.push(20); },
        () => { expect(list.deleteHead()).toBe(model.shift()); },
        () => { expect(list.deleteTail()).toBe(model.pop()); },
        () => { list.insertHead(1); model.unshift(1); },
        () => { list.insertTail(30); model.push(30); },
        () => { expect(list.deleteHead()).toBe(model.shift()); }
      ];

      operations.forEach(operation => {
        operation();
        expect(list.length).toBe(model.length);
        expect(list.tail).toBe(model.at(-1));
        expect(readValues(list)).toEqual(model);
      });
    });

    test("dump/load é uma transformação observacionalmente equivalente", () => {
      const original = makeList([3, 6, 9, 12, 15], true);
      const restored = HashedDoubledLinkedList.load(original.dump());

      expect(readValues(restored)).toEqual(readValues(original));
      expect(restored.length).toBe(original.length);
      expect(restored.tail).toBe(original.tail);
      expect(restored.isCyclic).toBe(original.isCyclic);

      for (let i = 0; i < 12; i++) {
        expect(restored.next()).toBe(original.next());
        expect(restored.current).toBe(original.current);
      }
    });

    test("número de elementos acompanha exatamente inserções e exclusões", () => {
      const list = new HashedDoubledLinkedList();
      for (let i = 1; i <= 100; i++) {
        list.insertTail(i);
        expect(list.length).toBe(i);
      }

      for (let i = 100; i >= 1; i--) {
        expect(list.deleteTail()).toBe(i);
        expect(list.length).toBe(i - 1);
      }

      expect(list.tail).toBeUndefined();
      expect(list.current).toBeUndefined();
    });

    test("reutilização após exclusões não altera os valores ainda ativos", () => {
      const list = makeList([10, 20, 30, 40, 50]);
      list.next();
      list.next();

      expect(list.delete()).toBe(20);
      expect(list.delete()).toBe(30);
      list.insertTail(60);
      list.insertHead(5);

      expect(list.length).toBe(5);
      expect(readValues(list)).toEqual([5, 10, 40, 50, 60]);
    });
  });

  describe("HashedDoubledLinkedList — Adversarial integrity suite", () => {
    const createList = (values, cyclic = false) => {
      const list = new HashedDoubledLinkedList(cyclic);
      for (const value of values) list.insertTail(value);
      return list;
    };

    const collectValues = list => {
      const values = [];
      list.reset();
      for (let i = 0; i < list.length; i++) {
        expect(list.next()).toBe(true);
        values.push(list.current);
      }
      return values;
    };

    describe("1. Reciclagem de índices", () => {
      test("reutiliza índice intermediário após remoção da cauda física", () => {
        const list = createList([10, 20, 30, 40]);

        list.next();
        list.next();
        expect(list.delete()).toBe(20);

        expect(list.deleteTail()).toBe(40);
        expect(list.length).toBe(2);

        list.insertTail(50);

        expect(collectValues(list)).toEqual([10, 30, 50]);
        expect(list.length).toBe(3);
      });

      test("reutiliza índices após múltiplas remoções não contíguas", () => {
        const list = createList([10, 20, 30, 40, 50, 60]);

        list.next();
        list.next();
        expect(list.delete()).toBe(20);

        list.next();
        list.next();
        expect(list.delete()).toBe(50);

        list.insertTail(70);
        list.insertTail(80);

        expect(collectValues(list)).toEqual([10, 30, 40, 60, 70, 80]);
        expect(list.length).toBe(6);
      });

      test("mantém a integridade após alternar remoção física e reciclagem", () => {
        const list = createList([1, 2, 3, 4, 5]);

        list.next();
        list.next();
        expect(list.delete()).toBe(2);

        expect(list.deleteTail()).toBe(5);
        expect(list.deleteTail()).toBe(4);

        list.insertTail(6);
        list.insertTail(7);

        expect(collectValues(list)).toEqual([1, 3, 6, 7]);
        expect(list.length).toBe(4);
      });

      test("mantém a ordem após reciclar índices removidos da cabeça", () => {
        const list = createList([10, 20, 30, 40]);

        expect(list.deleteHead()).toBe(10);
        expect(list.deleteHead()).toBe(20);

        list.insertHead(5);
        list.insertHead(1);

        expect(collectValues(list)).toEqual([1, 5, 30, 40]);
      });
    });

    describe("2. Integridade dos cursores durante reciclagem", () => {
      test("cursor secundário redirecionado por deleteAfter não aponta para o nó reciclado", () => {
        const list = createList([10, 20, 30, 40]);

        list.next();
        list.next();

        const secondary = list.cloneCursor(0);

        list.setCursor(secondary);
        list.next();
        expect(list.current).toBe(30);

        list.setCursor(0);
        expect(list.deleteAfter()).toBe(30);

        list.insertTail(50);

        list.setCursor(secondary);
        expect(list.current).toBe(40);
        expect(collectValues(list)).toEqual([10, 20, 40, 50]);
      });

      test("cursor secundário redirecionado por deleteBefore não aponta para o nó reciclado", () => {
        const list = createList([10, 20, 30, 40]);

        list.next();
        list.next();
        list.next();

        const secondary = list.cloneCursor(0);

        list.setCursor(secondary);
        list.previous();
        expect(list.current).toBe(20);

        list.setCursor(0);
        expect(list.deleteBefore()).toBe(20);

        list.insertHead(5);

        list.setCursor(secondary);
        expect(list.current).toBe(30);
        expect(collectValues(list)).toEqual([5, 10, 30, 40]);
      });

      test("cursores independentes continuam válidos após exclusões sucessivas", () => {
        const list = createList([10, 20, 30, 40, 50]);

        list.next();
        const cursorA = list.cloneCursor(0);
        const cursorB = list.cloneCursor(0);

        list.setCursor(cursorA);
        list.next();
        list.next();
        expect(list.current).toBe(30);

        list.setCursor(cursorB);
        list.next();
        expect(list.current).toBe(20);

        list.setCursor(0);
        list.next();
        list.next();
        expect(list.delete()).toBe(30);

        list.insertTail(60);

        list.setCursor(cursorA);
        expect(list.current).toBe(40);

        list.setCursor(cursorB);
        expect(list.current).toBe(20);

        expect(collectValues(list)).toEqual([10, 20, 40, 50, 60]);
      });
    });

    describe("3. Crescimento e reutilização de memória", () => {
      test("preserva os dados após ultrapassar a capacidade inicial", () => {
        const list = new HashedDoubledLinkedList(false);
        const values = Array.from({ length: 512 }, (_, i) => i);

        for (const value of values) list.insertTail(value);

        expect(list.length).toBe(512);
        expect(collectValues(list)).toEqual(values);
      });

      test("preserva a estrutura após crescimento, remoção em massa e reciclagem", () => {
        const list = new HashedDoubledLinkedList(false);

        for (let i = 0; i < 512; i++) list.insertTail(i);
        for (let i = 0; i < 256; i++) expect(list.deleteHead()).toBe(i);
        for (let i = 512; i < 768; i++) list.insertTail(i);

        const expected = [
          ...Array.from({ length: 256 }, (_, i) => i + 256),
          ...Array.from({ length: 256 }, (_, i) => i + 512)
        ];

        expect(list.length).toBe(512);
        expect(collectValues(list)).toEqual(expected);
      });

      test("mantém a navegabilidade após ciclos repetidos de alocação e liberação", () => {
        const list = new HashedDoubledLinkedList(false);
        const expected = [];

        for (let round = 0; round < 20; round++) {
          const base = round * 100;

          for (let i = 0; i < 100; i++) {
            list.insertTail(base + i);
            expected.push(base + i);
          }

          for (let i = 0; i < 50; i++) {
            expect(list.deleteHead()).toBe(expected.shift());
          }

          expect(collectValues(list)).toEqual(expected);
        }

        expect(list.length).toBe(1000);
      });
    });

    describe("4. Limpeza e estado dos cursores", () => {
      test("clear invalida cursores secundários anteriores", () => {
        const list = createList([10, 20, 30]);

        const secondary = list.createCursor();
        list.setCursor(secondary);
        list.next();

        list.clear();

        expect(list.length).toBe(0);
        expect(list.setCursor(secondary)).toBe(false);
        expect(list.setCursor(0)).toBe(true);
        expect(list.current).toBeUndefined();
      });

      test("clear permite reconstrução completa da lista", () => {
        const list = createList([10, 20, 30], true);

        list.createCursor();
        list.clear(false);

        expect(list.isCyclic).toBe(false);
        expect(list.length).toBe(0);

        list.insertTail(40);
        list.insertTail(50);

        expect(collectValues(list)).toEqual([40, 50]);
      });

      test("dump preserva a posição observável do cursor ativo", () => {
        const list = createList([10, 20, 30, 40]);

        list.next();
        list.next();

        expect(list.current).toBe(20);

        list.dump();

        expect(list.current).toBe(20);
        expect(list.next()).toBe(true);
        expect(list.current).toBe(30);
      });
    });

    describe("5. Desserialização estrutural adversarial", () => {
      const corruptedPayload = (list, mutate) => {
        const pack = decode(list.dump({ cursors: true }));
        mutate(pack);
        return encode(pack);
      };

 
    });
  });
  
});