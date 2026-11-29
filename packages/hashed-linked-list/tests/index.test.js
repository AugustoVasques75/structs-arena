import Balloc from "balloc";
import {
  HashedLinkedList,
  HashedLinkedListFactory,
  HashedLinkedListDeserializationError
} from "../src/index";

describe("HashedLinkedList API Test Suite", () => {
  describe("Nível 1 — Fundamental", () => {
    describe("HashedLinkedList - Inicialização e Estado Básico", () => {
      it("deve instanciar uma lista linear padrão com cardinalidade zero e extremidades indefinidas", () => {
        const list = new HashedLinkedList();
        expect(list).toBeInstanceOf(HashedLinkedList);
        expect(list.length).toBe(0);
        expect(list.head).toBeUndefined();
        expect(list.tail).toBeUndefined();
        expect(list.current).toBeUndefined();
        expect(list.isCyclic).toBe(false);
      });

      it("deve instanciar com sinalizador cíclico true", () => {
        const list = new HashedLinkedList(true);
        expect(list.isCyclic).toBe(true);
        expect(list.length).toBe(0);
      });

      it("deve tratar valores nulos ou indefinidos no construtor avaliando cyclic como false", () => {
        const listNull = new HashedLinkedList(null);
        expect(listNull.isCyclic).toBe(false);

        const listUndefined = new HashedLinkedList(undefined);
        expect(listUndefined.isCyclic).toBe(false);
      });
    });

    describe("HashedLinkedListFactory - Inicialização e Propriedade memory", () => {
      it("deve instanciar a fábrica com valores padrão provisionando instância de Balloc com wordType 32u", () => {
        const factory = new HashedLinkedListFactory();
        expect(factory).toBeInstanceOf(HashedLinkedListFactory);
        expect(factory.memory).toBeInstanceOf(Balloc);
        expect(factory.memory.bucketSize).toBe("32u");
      });

      it("deve instanciar a fábrica com capacidades personalizadas", () => {
        const factory = new HashedLinkedListFactory(256, 128);
        expect(factory.memory).toBeInstanceOf(Balloc);
        expect(factory.memory.bucketSize).toBe("32u");
      });
    });

    describe("HashedLinkedListDeserializationError - Inicialização", () => {
      it("deve herdar de Error e instanciar com mensagem e opções de causa", () => {
        const causeError = new Error("Causa raiz");
        const err = new HashedLinkedListDeserializationError("Erro de desserialização", {
          cause: causeError
        });
        expect(err).toBeInstanceOf(Error);
        expect(err).toBeInstanceOf(HashedLinkedListDeserializationError);
        expect(err.message).toBe("Erro de desserialização");
        expect(err.cause).toBe(causeError);
      });
    });
  });

  describe("Nível 2 — Funcional", () => {
    describe("Inserção e Extremidades", () => {
      it("insertTail deve anexar à cauda, retornar o valor e atualizar length", () => {
        const list = new HashedLinkedList();
        const ret1 = list.insertTail("primeiro");
        expect(ret1).toBe("primeiro");
        expect(list.head).toBe("primeiro");
        expect(list.tail).toBe("primeiro");
        expect(list.length).toBe(1);

        const ret2 = list.insertTail("segundo");
        expect(ret2).toBe("segundo");
        expect(list.head).toBe("primeiro");
        expect(list.tail).toBe("segundo");
        expect(list.length).toBe(2);
      });

      it("insertHead deve anexar à cabeça, retornar o valor e atualizar head", () => {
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

    describe("Navegação e Inspeção com next, peek e current", () => {
      it("next deve avançar linearmente e parar na cauda", () => {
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

      it("next deve ciclar da cauda de volta para a cabeça quando cyclic for true", () => {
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

      it("peek não deve produzir efeitos colaterais na posição do cursor ativo", () => {
        const list = new HashedLinkedList();
        list.insertTail(1);
        list.insertTail(2);

        list.next();
        expect(list.current).toBe(1);
        expect(list.peek()).toBe(2);
        expect(list.peek()).toBe(2);
        expect(list.current).toBe(1);
      });

      it("reset deve desposicionar o cursor ativo para o estado neutro", () => {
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

    describe("Mutação com set", () => {
      it("set deve atualizar o valor do nó sobre o cursor ativo e retornar true", () => {
        const list = new HashedLinkedList();
        list.insertTail("antigo");
        list.next();

        const atualizado = list.set("novo");
        expect(atualizado).toBe(true);
        expect(list.current).toBe("novo");
        expect(list.head).toBe("novo");
        expect(list.tail).toBe("novo");
      });

      it("set deve retornar false e não mutar se o cursor estiver desposicionado", () => {
        const list = new HashedLinkedList();
        list.insertTail("antigo");
        expect(list.set("tentativa")).toBe(false);
        expect(list.head).toBe("antigo");
      });
    });

    describe("Exclusões com delete e deleteFirst", () => {
      it("delete deve remover o elemento sucessor ao nó apontado pelo cursor ativo", () => {
        const list = new HashedLinkedList();
        list.insertTail("A");
        list.insertTail("B");
        list.insertTail("C");

        list.next(); // cursor em 'A'
        const removido = list.deleteNext();
        expect(removido).toBe("B");
        expect(list.length).toBe(2);
        expect(list.peek()).toBe("C");
        expect(list.current).toBe("A");
      });

      it("deleteFirst deve remover o cabeçalho e promover o sucessor", () => {
        const list = new HashedLinkedList();
        list.insertTail("primeiro");
        list.insertTail("segundo");

        const removido = list.deleteHead();
        expect(removido).toBe("primeiro");
        expect(list.head).toBe("segundo");
        expect(list.tail).toBe("segundo");
        expect(list.length).toBe(1);
      });
    });

    describe("Operação de Limpeza clear", () => {
      it("clear sem argumentos deve redefinir cardinalidade e extremidades mantendo cyclic", () => {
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

      it("clear com argumento booleano deve reconfigurar topologia cíclica", () => {
        const list = new HashedLinkedList(false);
        list.insertTail(1);
        list.clear(true);
        expect(list.isCyclic).toBe(true);
      });
    });

    describe("Gerenciamento de Cursores Independentes", () => {
      it("createCursor deve gerar identificador numérico e operar independentemente do cursor ativo", () => {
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

        // Retorna ao cursor 0
        expect(list.setCursor(0)).toBe(true);
        expect(list.current).toBe("A");
      });

      it("deleteCursor não deve permitir exclusão do cursor primário 0", () => {
        const list = new HashedLinkedList();
        expect(list.deleteCursor(0)).toBe(false);
      });

      it("deleteCursor deve remover cursor secundário e reverter para cursor 0 se ativo", () => {
        const list = new HashedLinkedList();
        list.insertTail("base");
        list.next(); // Cursor 0 em 'base'

        const c1 = list.createCursor();
        list.setCursor(c1);
        expect(list.current).toBeUndefined();

        const removido = list.deleteCursor(c1);
        expect(removido).toBe(true);
        expect(list.current).toBe("base"); // Revertido para o cursor 0
      });

      it("cloneCursor deve replicar a posição de navegação em um novo identificador", () => {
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

    describe("Serialização e Restauração Autônoma (dump / load)", () => {
      it("deve serializar com dump e desserializar com HashedLinkedList.load preservando dados", () => {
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

      it("deve restaurar posições de cursores secundários quando solicitado na serialização e carga", () => {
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

  describe("Nível 3 — Condições de Contorno", () => {
    it("next e peek em lista vazia devem retornar false e undefined", () => {
      const list = new HashedLinkedList();
      expect(list.next()).toBe(false);
      expect(list.peek()).toBeUndefined();
    });

    it("delete em lista vazia ou desposicionada deve retornar undefined e preservar length 0", () => {
      const list = new HashedLinkedList();
      expect(list.deleteNext()).toBeUndefined();
      expect(list.length).toBe(0);
    });

    it("delete quando o cursor ativo estiver posicionado sobre a cauda deve retornar undefined", () => {
      const list = new HashedLinkedList();
      list.insertTail("único");
      list.next(); // cursor na cauda
      expect(list.current).toBe("único");
      expect(list.deleteNext()).toBeUndefined();
      expect(list.length).toBe(1);
      expect(list.head).toBe("único");
      expect(list.tail).toBe("único");
    });

    it("deleteFirst em lista vazia deve retornar undefined", () => {
      const list = new HashedLinkedList();
      expect(list.deleteHead()).toBeUndefined();
      expect(list.length).toBe(0);
    });

    it("deleteFirst em lista com elemento único deve restaurar o estado vazio", () => {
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

    it("deve permitir armazenamento de múltiplos tipos especiais (null, undefined, 0, NaN, vazio, boolean)", () => {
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

    it("setCursor com valores inválidos ou inexistentes deve retornar false", () => {
      const list = new HashedLinkedList();
      expect(list.setCursor(9999)).toBe(false);
      expect(list.setCursor(-1)).toBe(false);
    });

    it("cloneCursor com cursor inválido deve retornar undefined", () => {
      const list = new HashedLinkedList();
      expect(list.cloneCursor(999)).toBeUndefined();
      expect(list.cloneCursor(-1)).toBeUndefined();
    });

    it("deleteCursor com identificador inválido ou já excluído deve retornar false", () => {
      const list = new HashedLinkedList();
      expect(list.deleteCursor(999)).toBe(false);
      const c1 = list.createCursor();
      expect(list.deleteCursor(c1)).toBe(true);
      expect(list.deleteCursor(c1)).toBe(false);
    });
  });

  describe("Nível 4 — Estado e Sequenciamento", () => {
    it("delete deve promover o cursor ativo à nova cauda ao excluir o último elemento", () => {
      const list = new HashedLinkedList();
      list.insertTail("A");
      list.insertTail("B");
      list.insertTail("C");

      list.next(); // cursor em 'A'
      list.next(); // cursor em 'B'
      const rem = list.deleteNext(); // exclui 'C' (a cauda)
      expect(rem).toBe("C");
      expect(list.tail).toBe("B");
      expect(list.current).toBe("B");
      expect(list.length).toBe(2);
    });

    it("delete e deleteFirst devem realinhar cursores secundários apontando para o nó removido", () => {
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

      // Remove 'B' (que é sucessor de 'A')
      const rem = list.deleteNext();
      expect(rem).toBe("B");

      // Verifica se cB foi realinhado para o sucessor de 'B', ou seja, 'C'
      list.setCursor(cB);
      expect(list.current).toBe("C");
    });

    it("deleteFirst deve realinhar cursores secundários que apontavam para head", () => {
      const list = new HashedLinkedList();
      list.insertTail("primeiro");
      list.insertTail("segundo");

      const cHead = list.createCursor();
      list.setCursor(cHead);
      list.next(); // posicionado em 'primeiro'
      expect(list.current).toBe("primeiro");

      list.setCursor(0);
      const rem = list.deleteHead();
      expect(rem).toBe("primeiro");

      list.setCursor(cHead);
      expect(list.current).toBe("segundo");
    });

    it("reciclagem de nós: inserção após exclusão deve manter integridade da lista", () => {
      const list = new HashedLinkedList();
      list.insertTail("1");
      list.insertTail("2");
      list.deleteHead(); // '1' reciclado
      list.insertTail("3"); // deve reutilizar índice reciclado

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

  describe("Nível 5 — Interações e Dependências (Factory e Balloc)", () => {
    it("HashedLinkedListFactory.createHashedLinkedList deve produzir listas operacionais", () => {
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

    it("HashedLinkedListFactory.loadHashedLinkedList deve reconstituir lista no barramento compartilhado", () => {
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

  describe("Nível 6 — Exceções e Condições Impeditivas", () => {
    it("construtor de HashedLinkedList deve lançar TypeError quando cyclic não for boolean, null ou undefined", () => {
      expect(() => new HashedLinkedList(123)).toThrow(TypeError);
      expect(() => new HashedLinkedList("true")).toThrow(TypeError);
      expect(() => new HashedLinkedList({})).toThrow(TypeError);
      expect(() => new HashedLinkedList([])).toThrow(TypeError);
    });

    it("HashedLinkedList.load deve lançar HashedLinkedListDeserializationError ao receber buffer corrompido ou inválido", () => {
      const invalidBuffer = Buffer.from([0x00, 0x11, 0x22, 0x33, 0xff]);
      expect(() => HashedLinkedList.load(invalidBuffer)).toThrow(HashedLinkedListDeserializationError);
    });

    it("factory.loadHashedLinkedList deve disparar HashedLinkedListDeserializationError para payload inválido", () => {
      const factory = new HashedLinkedListFactory();
      const invalidBuffer = Buffer.from([0xaa, 0xbb, 0xcc]);
      expect(() => factory.loadHashedLinkedList(invalidBuffer)).toThrow(HashedLinkedListDeserializationError);
    });
  });

  describe("Nível 7 — Testes Adversariais", () => {
    it("adversarial: ciclo de inserções e deleções maciças deve preservar invariante length >= 0", () => {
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

    it("adversarial: alternância caótica de múltiplos cursores e exclusões cruzadas", () => {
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

      // cA que estava em '2' deve ter sido realinhado para '3'
      list.setCursor(cA);
      expect(list.current).toBe("3");

      // Exclui cursor cA enquanto ativo
      expect(list.deleteCursor(cA)).toBe(true);
      // O foco ativo deve reverter para o cursor 0, que está desposicionado
      expect(list.current).toBeUndefined();
    });

    it("adversarial: serialização com buffer truncado", () => {
      const list = new HashedLinkedList();
      list.insertTail("conteúdo seguro");
      const buf = list.dump();
      const truncated = buf.subarray(0, Math.floor(buf.length / 2));
      expect(() => HashedLinkedList.load(truncated)).toThrow(HashedLinkedListDeserializationError);
    });
  });
});
