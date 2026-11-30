import Balloc from "balloc";
import {
  LinkedList,
  LinkedListFactory,
  LinkedListDeserializationError
} from "../src/index";

describe("LinkedList — Nível 1: Fundamental", () => {
  test("should inicializar with values default corretos for list linear empty", () => {
    const list = new LinkedList();

    expect(list.length).toBe(0);
    expect(list.head).toBeUndefined();
    expect(list.tail).toBeUndefined();
    expect(list.current).toBeUndefined();
    expect(list.isCyclic).toBe(false);
    expect(list.dataBus).toBeInstanceOf(Balloc);
    expect(list.idxBus).toBeInstanceOf(Balloc);
    expect(typeof list.values).toBe("number");
    expect(typeof list.idxNext).toBe("number");
    expect(typeof list.freeStack).toBe("number");
    expect(typeof list.cursorStack).toBe("number");
    expect(typeof list.cursorFreeStack).toBe("number");
  });

  test("should inicializar como cyclic when o parâmetro cyclic for true", () => {
    const cyclicList = new LinkedList(true);
    expect(cyclicList.isCyclic).toBe(true);
    expect(cyclicList.length).toBe(0);
    expect(cyclicList.head).toBeUndefined();
    expect(cyclicList.tail).toBeUndefined();
  });

  test("should aceitar parameters nulos ou indefinidos no constructor assumindo values default", () => {
    const listNull = new LinkedList(null, null, null, null, null);
    expect(listNull.isCyclic).toBe(false);
    expect(listNull.length).toBe(0);

    const listUndefined = new LinkedList(undefined, undefined, undefined, undefined, undefined);
    expect(listUndefined.isCyclic).toBe(false);
    expect(listUndefined.length).toBe(0);
  });

  test("should permitir customizar a configuration do alocador Balloc no constructor", () => {
    const customList = new LinkedList(false, 256, "64f", 128);
    expect(customList.isCyclic).toBe(false);
    expect(customList.length).toBe(0);
    expect(customList.dataBus.maxSize).toBeGreaterThanOrEqual(256);
  });

  test("should compartilhar o bus de data when a instance externa de Balloc for fornecida", () => {
    const sharedMemory = new Balloc(512, "32u");
    const list = new LinkedList(false, 128, "32u", 64, sharedMemory);
    expect(list.dataBus).toBe(sharedMemory);
  });
});

describe("LinkedList — Nível 2: Functional", () => {
  let list;

  beforeEach(() => {
    list = new LinkedList();
  });

  test("insertTail should append elements na tail e return o value inserido", () => {
    const ret1 = list.insertTail(10);
    expect(ret1).toBe(10);
    expect(list.head).toBe(10);
    expect(list.tail).toBe(10);
    expect(list.length).toBe(1);

    const ret2 = list.insertTail(20);
    expect(ret2).toBe(20);
    expect(list.head).toBe(10);
    expect(list.tail).toBe(20);
    expect(list.length).toBe(2);
  });

  test("insertTail should inserir na head da list e return o value", () => {
    list.insertTail(20);
    const ret = list.insertHead(10);

    expect(ret).toBe(10);
    expect(list.head).toBe(10);
    expect(list.tail).toBe(20);
    expect(list.length).toBe(2);
  });

  test("next should navegar a partir da head when o cursor estiver unpositioned", () => {
    list.insertTail(10);
    list.insertTail(20);

    expect(list.current).toBeUndefined();
    expect(list.next()).toBe(true);
    expect(list.current).toBe(10);
    expect(list.next()).toBe(true);
    expect(list.current).toBe(20);
    expect(list.next()).toBe(false);
    expect(list.current).toBe(20);
  });

  test("peek should inspecionar o next element without avançar o cursor ativo", () => {
    list.insertTail(10);
    list.insertTail(20);

    expect(list.peek()).toBe(10);
    expect(list.current).toBeUndefined();

    list.next();
    expect(list.current).toBe(10);
    expect(list.peek()).toBe(20);
    expect(list.current).toBe(10);

    list.next();
    expect(list.current).toBe(20);
    expect(list.peek()).toBeUndefined();
  });

  test("set should atualizar o value do nó about o cursor ativo", () => {
    list.insertTail(10);
    list.insertTail(20);

    list.next();
    expect(list.set(99)).toBe(true);
    expect(list.current).toBe(99);
    expect(list.head).toBe(99);
  });

  test("set should return false se o cursor estiver unpositioned", () => {
    list.insertTail(10);
    expect(list.current).toBeUndefined();
    expect(list.set(99)).toBe(false);
    expect(list.head).toBe(10);
  });

  test("reset should desposicionar o cursor ativo", () => {
    list.insertTail(10);
    list.next();
    expect(list.current).toBe(10);

    list.reset();
    expect(list.current).toBeUndefined();
    expect(list.next()).toBe(true);
    expect(list.current).toBe(10);
  });

  test("deleteNext should remover o element posterior ao cursor ativo e atualizar os ponteiros", () => {
    list.insertTail(10);
    list.insertTail(20);
    list.insertTail(30);

    list.next();
    const deleted = list.deleteNext();
    expect(deleted).toBe(20);
    expect(list.length).toBe(2);
    expect(list.current).toBe(10);
    expect(list.peek()).toBe(30);
  });

  test("deleteHead should remover o element head e promover o segundo nó", () => {
    list.insertTail(10);
    list.insertTail(20);

    const removed = list.deleteHead();
    expect(removed).toBe(10);
    expect(list.head).toBe(20);
    expect(list.tail).toBe(20);
    expect(list.length).toBe(1);
  });

  test("clear should esvaziar a list e permitir redefinir behavior cyclic", () => {
    list.insertTail(10);
    list.insertTail(20);
    list.clear(true);

    expect(list.length).toBe(0);
    expect(list.head).toBeUndefined();
    expect(list.tail).toBeUndefined();
    expect(list.current).toBeUndefined();
    expect(list.isCyclic).toBe(true);
  });

  test("operações de gerenciamento de múltiplos cursores should funcionar correctly", () => {
    list.insertTail(10);
    list.insertTail(20);

    const c1 = list.createCursor();
    expect(typeof c1).toBe("number");
    expect(c1).toBeGreaterThan(0);

    expect(list.setCursor(c1)).toBe(true);
    expect(list.current).toBeUndefined();
    expect(list.next()).toBe(true);
    expect(list.current).toBe(10);
    expect(list.next()).toBe(true);
    expect(list.current).toBe(20);

    expect(list.setCursor(0)).toBe(true);
    expect(list.current).toBeUndefined();
    expect(list.next()).toBe(true);
    expect(list.current).toBe(10);

    const cCloned = list.cloneCursor(0);
    expect(typeof cCloned).toBe("number");
    expect(list.setCursor(cCloned)).toBe(true);
    expect(list.current).toBe(10);

    expect(list.deleteCursor(c1)).toBe(true);
    expect(list.deleteCursor(0)).toBe(false);
  });

  test("serializesção with dump e restoresção with load should recompor a structure", () => {
    list.insertTail(100);
    list.insertTail(200);

    const binary = list.dump();
    expect(binary).toBeInstanceOf(Uint8Array);

    const restored = LinkedList.load(binary);
    expect(restored).toBeInstanceOf(LinkedList);
    expect(restored.length).toBe(2);
    expect(restored.head).toBe(100);
    expect(restored.tail).toBe(200);
  });
});

describe("LinkedList — Nível 3: Conditions de edge", () => {
  test("behavior em list empty", () => {
    const list = new LinkedList();
    expect(list.next()).toBe(false);
    expect(list.peek()).toBeUndefined();
    expect(list.deleteNext()).toBeUndefined();
    expect(list.deleteHead()).toBeUndefined();
    expect(list.set(50)).toBe(false);
    expect(list.head).toBeUndefined();
    expect(list.tail).toBeUndefined();
    expect(list.current).toBeUndefined();
    expect(list.length).toBe(0);
  });

  test("insertion e removal em list unitária", () => {
    const list = new LinkedList();
    list.insertTail(42);
    expect(list.head).toBe(42);
    expect(list.tail).toBe(42);
    expect(list.length).toBe(1);

    const removed = list.deleteHead();
    expect(removed).toBe(42);
    expect(list.length).toBe(0);
    expect(list.head).toBeUndefined();
    expect(list.tail).toBeUndefined();
  });

  test("deleteNext when o cursor está na tail should return undefined", () => {
    const list = new LinkedList();
    list.insertTail(1);
    list.insertTail(2);
    list.next();
    list.next();
    expect(list.current).toBe(2);
    expect(list.deleteNext()).toBeUndefined();
    expect(list.length).toBe(2);
  });

  test("deleteNext when o cursor está unpositioned should return undefined", () => {
    const list = new LinkedList();
    list.insertTail(1);
    list.insertTail(2);
    expect(list.current).toBeUndefined();
    expect(list.deleteNext()).toBeUndefined();
    expect(list.length).toBe(2);
  });

  test("behavior cyclic em navigation with next e peek", () => {
    const cyclicList = new LinkedList(true);
    cyclicList.insertTail(10);
    cyclicList.insertTail(20);

    expect(cyclicList.next()).toBe(true);
    expect(cyclicList.current).toBe(10);
    expect(cyclicList.peek()).toBe(20);

    expect(cyclicList.next()).toBe(true);
    expect(cyclicList.current).toBe(20);
    expect(cyclicList.peek()).toBe(10);

    expect(cyclicList.next()).toBe(true);
    expect(cyclicList.current).toBe(10);
  });

  test("behavior with tipo de bucket de ponto flutuante 64f", () => {
    const floatList = new LinkedList(false, 256, "64f");
    floatList.insertTail(3.1415926535);
    floatList.insertTail(-0.000042);

    expect(floatList.length).toBe(2);
    expect(floatList.head).toBeCloseTo(3.1415926535, 8);
    expect(floatList.tail).toBeCloseTo(-0.000042, 6);
  });

  test("behavior with tipos inteiros without sinal (8u)", () => {
    const byteList = new LinkedList(false, 128, "8u");
    byteList.insertTail(255);
    byteList.insertTail(0);
    expect(byteList.head).toBe(255);
    expect(byteList.tail).toBe(0);
  });
});

describe("LinkedList — Nível 4: State e sequenciamento", () => {
  test("reutilização de índices via freeStack após sucessivos deleteNext e insertTail", () => {
    const list = new LinkedList();
    list.insertTail(10);
    list.insertTail(20);
    list.insertTail(30);

    list.next();
    const removed = list.deleteNext();
    expect(removed).toBe(20);
    expect(list.length).toBe(2);

    list.insertTail(40);
    expect(list.length).toBe(3);
    expect(list.tail).toBe(40);

    const values = [];
    list.reset();
    while (list.next()) {
      values.push(list.current);
    }
    expect(values).toEqual([10, 30, 40]);
  });

  test("esvaziamento sequencial via deleteHead até list empty e new insertion", () => {
    const list = new LinkedList();
    list.insertTail(1);
    list.insertTail(2);

    expect(list.deleteHead()).toBe(1);
    expect(list.deleteHead()).toBe(2);
    expect(list.deleteHead()).toBeUndefined();
    expect(list.length).toBe(0);
    expect(list.head).toBeUndefined();
    expect(list.tail).toBeUndefined();

    list.insertTail(99);
    expect(list.length).toBe(1);
    expect(list.head).toBe(99);
    expect(list.tail).toBe(99);
  });

  test("deleteHead sucessivo should remapear cursores apontados for a antiga head", () => {
    const list = new LinkedList();
    list.insertTail(10);
    list.insertTail(20);
    list.insertTail(30);

    list.next();
    expect(list.current).toBe(10);

    list.deleteHead();
    expect(list.current).toBe(20);
    expect(list.head).toBe(20);
  });

  test("removal do cursor currently ativo should restaurar o foco for o cursor 0", () => {
    const list = new LinkedList();
    list.insertTail(10);
    list.insertTail(20);

    list.next();
    expect(list.current).toBe(10);

    const c2 = list.createCursor();
    list.setCursor(c2);
    list.next();
    list.next();
    expect(list.current).toBe(20);

    expect(list.deleteCursor(c2)).toBe(true);
    expect(list.current).toBe(10);
  });
});

describe("LinkedList — Nível 5: Interactions e dependências", () => {
  test("independência e persistência de múltiplos cursores during dump e load", () => {
    const list = new LinkedList();
    list.insertTail(10);
    list.insertTail(20);
    list.insertTail(30);

    const c1 = list.createCursor();
    list.setCursor(c1);
    list.next();
    list.next();
    expect(list.current).toBe(20);

    const packWithCursors = list.dump({ cursors: true });
    const restoredWithCursors = LinkedList.load(packWithCursors, { cursors: true });

    expect(restoredWithCursors.setCursor(c1)).toBe(true);
    expect(restoredWithCursors.current).toBe(20);

    const packWithoutCursors = list.dump({ cursors: false });
    const restoredWithoutCursors = LinkedList.load(packWithoutCursors, { cursors: false });
    expect(restoredWithoutCursors.setCursor(c1)).toBe(false);
  });

  test("remapeamento de outros cursores when a nó intermediário é removed via deleteNext()", () => {
    const list = new LinkedList();
    list.insertTail(10);
    list.insertTail(20);
    list.insertTail(30);

    const cTarget = list.createCursor();
    list.setCursor(cTarget);
    list.next();
    list.next();
    expect(list.current).toBe(20);

    list.setCursor(0);
    list.next();
    expect(list.current).toBe(10);
    const deleted = list.deleteNext();
    expect(deleted).toBe(20);

    list.setCursor(cTarget);
    expect(list.current).toBe(30);
  });
});

describe("LinkedList — Nível 6: Exceções e conditions impeditivas", () => {
  test("constructor should lançar TypeError se cyclic for diferente de boolean, null ou undefined", () => {
    expect(() => new LinkedList("true")).toThrow(TypeError);
    expect(() => new LinkedList(123)).toThrow(TypeError);
    expect(() => new LinkedList({})).toThrow(TypeError);
  });

  test("load should lançar LinkedListDeserializationError ao receber data invalid ou corrompidos", () => {
    const corruptedData = new Uint8Array([1, 2, 3, 4, 5]);
    expect(() => LinkedList.load(corruptedData)).toThrow(LinkedListDeserializationError);
  });

  test("setCursor should return false for cursor invalid ou inexistente", () => {
    const list = new LinkedList();
    expect(list.setCursor(999)).toBe(false);
    expect(list.setCursor(-1)).toBe(false);
  });

  test("deleteCursor should return false for cursor inexistente ou cursor default 0", () => {
    const list = new LinkedList();
    expect(list.deleteCursor(0)).toBe(false);
    expect(list.deleteCursor(999)).toBe(false);
  });

  test("cloneCursor should return undefined for cursor inexistente", () => {
    const list = new LinkedList();
    expect(list.cloneCursor(999)).toBeUndefined();
  });
});

describe("LinkedList — Nível 7: Testes adversariais", () => {
  test("múltiplas remoções e reciclagens alternadas with insertions preservam integridade e contagem", () => {
    const list = new LinkedList();
    for (let i = 0; i < 50; i++) {
      list.insertTail(i);
    }
    expect(list.length).toBe(50);

    for (let i = 0; i < 25; i++) {
      list.deleteHead();
    }
    expect(list.length).toBe(25);
    expect(list.head).toBe(25);

    for (let i = 100; i < 125; i++) {
      list.insertTail(i);
    }
    expect(list.length).toBe(50);
    expect(list.tail).toBe(124);

    const traversed = [];
    list.reset();
    while (list.next()) {
      traversed.push(list.current);
    }
    expect(traversed.length).toBe(50);
    expect(traversed[0]).toBe(25);
    expect(traversed[49]).toBe(124);
  });

  test("reutilização de IDs de cursores liberados via cursorFreeStack", () => {
    const list = new LinkedList();
    const c1 = list.createCursor();
    const c2 = list.createCursor();
    expect(c1).not.toBe(c2);

    expect(list.deleteCursor(c1)).toBe(true);
    const c3 = list.createCursor();
    expect(c3).toBe(c1);
  });

  test("clear seguido de novas operações de insertion e navigation reinicia barramentos without vazamentos", () => {
    const list = new LinkedList();
    list.insertTail(1);
    list.insertTail(2);
    list.clear();

    expect(list.length).toBe(0);
    expect(list.next()).toBe(false);

    list.insertTail(100);
    expect(list.length).toBe(1);
    expect(list.head).toBe(100);
    expect(list.tail).toBe(100);
    expect(list.next()).toBe(true);
    expect(list.current).toBe(100);
  });
});

describe("LinkedListFactory — Suites de teste", () => {
  test("should inicializar with instance válida de Balloc em factory.memory", () => {
    const factory = new LinkedListFactory(256, "32u", 64);
    expect(factory.memory).toBeInstanceOf(Balloc);
  });

  test("createLinkedList should originar instâncias vinculadas à memory da factory", () => {
    const factory = new LinkedListFactory();
    const listLinear = factory.createLinkedList(false);
    const listCyclic = factory.createLinkedList(true);

    expect(listLinear).toBeInstanceOf(LinkedList);
    expect(listLinear.isCyclic).toBe(false);
    expect(listLinear.dataBus).toBe(factory.memory);

    expect(listCyclic).toBeInstanceOf(LinkedList);
    expect(listCyclic.isCyclic).toBe(true);
    expect(listCyclic.dataBus).toBe(factory.memory);
  });

  test("loadLinkedList should restaurar list encadeada usando a memory da factory", () => {
    const factory = new LinkedListFactory(512, "32u", 64);
    const originalList = factory.createLinkedList();
    originalList.insertTail(777);
    originalList.insertTail(888);

    const dumpData = originalList.dump();
    const restored = factory.loadLinkedList(dumpData);

    expect(restored).toBeInstanceOf(LinkedList);
    expect(restored.dataBus).toBe(factory.memory);
    expect(restored.head).toBe(777);
    expect(restored.tail).toBe(888);
    expect(restored.length).toBe(2);
  });

  test("loadLinkedList should propagar LinkedListDeserializationError em case de data corrompidos", () => {
    const factory = new LinkedListFactory();
    const corrupted = new Uint8Array([9, 9, 9]);
    expect(() => factory.loadLinkedList(corrupted)).toThrow(LinkedListDeserializationError);
  });
});

describe("LinkedListDeserializationError — Integridade do tipo e herança", () => {
  test("should ser a subclasse de Error e instantiate message e cause adequadamente", () => {
    const causeError = new Error("Cause interna");
    const err = new LinkedListDeserializationError("Failure ao desserializar", { cause: causeError });

    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(LinkedListDeserializationError);
    expect(err.message).toBe("Failure ao desserializar");
    expect(err.cause).toBe(causeError);
  });
});
