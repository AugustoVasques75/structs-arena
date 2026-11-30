import Balloc from "balloc";
import { decode, encode } from "cbor-x";
import {
  DoubledLinkedList,
  DoubledLinkedListFactory,
  DoubledLinkedListDeserializationError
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
  const list = new DoubledLinkedList(cyclic);
  values.forEach(value => list.insertTail(value));
  return list;
};

describe("DoubledLinkedList — Black-box contract suite", () => {
  describe("1. State initial e constructors", () => {
    test.each([undefined, false, true])("initializes empty with cyclic=%s", cyclic => {
      const list = cyclic === undefined ? new DoubledLinkedList() : new DoubledLinkedList(cyclic);
      expect(list.length).toBe(0);
      expect(list.current).toBeUndefined();
      expect(list.tail).toBeUndefined();
      expect(list.isCyclic).toBe(cyclic ?? false);
    });

    test("accepts a Balloc external without alterar o state initial", () => {
      const memory = new Balloc(256, "32u");
      const list = new DoubledLinkedList(false, 256, "32u", memory);
      expect(list.length).toBe(0);
      expect(list.current).toBeUndefined();
      expect(list.tail).toBeUndefined();
    });

    test("the default cursor starts in the neutral state even when the list already contains elements", () => {
      const list = makeList([10, 20, 30]);
      expect(list.current).toBeUndefined();
      expect(list.next()).toBe(true);
      expect(list.current).toBe(10);
    });
  });

  describe("2. Navigation and topology", () => {
    test("next starts at the head when the cursor is neutral", () => {
      const list = makeList([11, 22, 33]);
      expect(list.next()).toBe(true);
      expect(list.current).toBe(11);
    });

    test("previous starts at the tail when the cursor is neutral", () => {
      const list = makeList([11, 22, 33]);
      expect(list.previous()).toBe(true);
      expect(list.current).toBe(33);
    });

    test("boundaries linear not deslocam o cursor", () => {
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

    test("navigation cyclic atravessa as duas endpoints", () => {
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

    test("peekAfter e peekBefore not modificam o cursor", () => {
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

    test("peek at the endpoints respects the list topology", () => {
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

    test("navigation on an empty list is stable", () => {
      const list = new DoubledLinkedList();
      expect(list.next()).toBe(false);
      expect(list.previous()).toBe(false);
      expect(list.current).toBeUndefined();
      expect(list.peekAfter()).toBeUndefined();
      expect(list.peekBefore()).toBeUndefined();
    });
  });

  describe("3. Insertion and replacement", () => {
    test("insertHead and insertTail preserve the observable order", () => {
      const list = new DoubledLinkedList();
      expect(list.insertHead(20)).toBe(20);
      expect(list.insertHead(10)).toBe(10);
      expect(list.insertTail(30)).toBe(30);

      expect(list.length).toBe(3);
      expect(list.tail).toBe(30);
      expect(readValues(list)).toEqual([10, 20, 30]);
    });

    test("insertAfter inserts immediately after the cursor", () => {
      const list = makeList([10, 30, 40]);
      list.next();

      expect(list.insertAfter(20)).toBe(20);
      expect(list.length).toBe(4);
      expect(readValues(list)).toEqual([10, 20, 30, 40]);
    });

    test("insertBefore inserts immediately before do cursor", () => {
      const list = makeList([10, 30, 40]);
      list.next();
      list.next();

      expect(list.insertBefore(20)).toBe(20);
      expect(list.length).toBe(4);
      expect(readValues(list)).toEqual([10, 20, 30, 40]);
    });

    test("insertions relativas atualizam correctly head e tail", () => {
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

    test("insertAfter and insertBefore fail without a valid cursor", () => {
      const list = makeList([1, 2]);
      expect(list.insertAfter(3)).toBeUndefined();
      expect(list.insertBefore(0)).toBeUndefined();
      expect(list.length).toBe(2);
      expect(readValues(list)).toEqual([1, 2]);
    });

    test("set changes only the current value", () => {
      const list = makeList([10, 20, 30]);
      list.next();
      list.next();

      expect(list.set(200)).toBe(true);
      expect(list.current).toBe(200);
      expect(list.length).toBe(3);
      expect(list.tail).toBe(30);
      expect(readValues(list)).toEqual([10, 200, 30]);
    });

    test("set returns false with cursor neutral", () => {
      const list = makeList([1]);
      expect(list.set(2)).toBe(false);
      expect(list.length).toBe(1);
      expect(readValues(list)).toEqual([1]);
    });
  });

  describe("4. Deletions e repositioning", () => {
    test("delete removes the current node and advances by default", () => {
      const list = makeList([10, 20, 30]);
      list.next();
      list.next();

      expect(list.delete()).toBe(20);
      expect(list.current).toBe(30);
      expect(list.length).toBe(2);
      expect(readValues(list)).toEqual([10, 30]);
    });

    test("delete(false) moves the cursor to the preceding node", () => {
      const list = makeList([10, 20, 30]);
      list.next();
      list.next();

      expect(list.delete(false)).toBe(20);
      expect(list.current).toBe(10);
      expect(readValues(list)).toEqual([10, 30]);
    });

    test("deleteHead and deleteTail maintain consistent boundaries", () => {
      const list = makeList([10, 20, 30]);
      expect(list.deleteHead()).toBe(10);
      expect(list.length).toBe(2);
      expect(readValues(list)).toEqual([20, 30]);

      expect(list.deleteTail()).toBe(30);
      expect(list.length).toBe(1);
      expect(list.tail).toBe(20);
      expect(readValues(list)).toEqual([20]);
    });

    test.each(["delete", "deleteHead", "deleteTail"])("%s correctly removes the only node", operation => {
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

    test("deleteBefore preserves the current cursor position", () => {
      const list = makeList([10, 20, 30]);
      list.next();
      list.next();

      expect(list.deleteBefore()).toBe(10);
      expect(list.current).toBe(20);
      expect(list.length).toBe(2);
      expect(readValues(list)).toEqual([20, 30]);
    });

    test("deleteAfter preserves the current cursor position", () => {
      const list = makeList([10, 20, 30]);
      list.next();

      expect(list.deleteAfter()).toBe(20);
      expect(list.current).toBe(10);
      expect(list.length).toBe(2);
      expect(readValues(list)).toEqual([10, 30]);
    });

    test("deleteBefore e deleteAfter not removem nodes inexistentes", () => {
      const list = makeList([10, 20]);
      list.next();

      expect(list.deleteBefore()).toBeUndefined();
      expect(list.current).toBe(10);
      expect(list.deleteAfter()).toBe(20);
      expect(list.current).toBe(10);
      expect(list.deleteAfter()).toBeUndefined();
      expect(list.length).toBe(1);
    });

    test("deletion operations on an empty list do not change the state", () => {
      const list = new DoubledLinkedList();
      expect(list.delete()).toBeUndefined();
      expect(list.deleteBefore()).toBeUndefined();
      expect(list.deleteAfter()).toBeUndefined();
      expect(list.deleteHead()).toBeUndefined();
      expect(list.deleteTail()).toBeUndefined();
      expect(list.length).toBe(0);
    });

    test("delete with cursor neutral not removes elements", () => {
      const list = makeList([1, 2, 3]);
      expect(list.delete()).toBeUndefined();
      expect(list.length).toBe(3);
      expect(readValues(list)).toEqual([1, 2, 3]);
    });
  });

  describe("5. Secondary cursors", () => {
    test("cursors maintain independent positions", () => {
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

    test("cloneCursor replica a position do cursor de origem", () => {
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

    test("cloneCursor rejects identificadores invalid", () => {
      const list = new DoubledLinkedList();
      expect(list.cloneCursor(-1)).toBeUndefined();
      expect(list.cloneCursor(9999)).toBeUndefined();
    });

    test("the primary cursor cannot be removed", () => {
      const list = makeList([7]);
      expect(list.deleteCursor(0)).toBe(false);
      expect(list.setCursor(0)).toBe(true);
      expect(list.next()).toBe(true);
      expect(list.current).toBe(7);
    });

    test("a removed cursor can no longer be selected or removed again", () => {
      const list = new DoubledLinkedList();
      const cursor = list.createCursor();

      expect(list.deleteCursor(cursor)).toBe(true);
      expect(list.setCursor(cursor)).toBe(false);
      expect(list.deleteCursor(cursor)).toBe(false);
    });

    test("removing the active cursor restores the primary cursor", () => {
      const list = makeList([10, 20]);
      list.next();

      const cursor = list.createCursor();
      list.setCursor(cursor);
      list.next();

      expect(list.deleteCursor(cursor)).toBe(true);
      expect(list.current).toBe(10);
    });

    test("removing a node updates all cursors that referenced it", () => {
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

    test("clear empties the list and preserves its topology when the argument is omitted", () => {
      const list = makeList([1, 2, 3], true);
      list.next();
      list.clear();

      expect(list.length).toBe(0);
      expect(list.current).toBeUndefined();
      expect(list.tail).toBeUndefined();
      expect(list.isCyclic).toBe(true);
    });

    test("clear can explicitly reset the topology", () => {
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

    test("the list remains usable after clear", () => {
      const list = makeList([1, 2]);
      list.clear();
      list.insertTail(100);
      expect(list.length).toBe(1);
      expect(list.next()).toBe(true);
      expect(list.current).toBe(100);
    });
  });

  describe("7. Serialization and restoration", () => {
    test.each([false, true])("dump/load preserves content and topology (cyclic=%s)", cyclic => {
      const original = makeList([10, 20, 30, 40], cyclic);
      const dump = original.dump();

      expect(dump).toBeInstanceOf(Uint8Array);

      const restored = DoubledLinkedList.load(dump);
      expect(restored).toBeInstanceOf(DoubledLinkedList);
      expect(restored.length).toBe(4);
      expect(restored.isCyclic).toBe(cyclic);
      expect(restored.tail).toBe(40);
      expect(readValues(restored)).toEqual([10, 20, 30, 40]);
    });

    test("dump/load preserves cursor neutral no state restaurado", () => {
      const original = makeList([1, 2, 3]);
      original.next();
      const restored = DoubledLinkedList.load(original.dump());

      expect(restored.current).toBeUndefined();
      expect(restored.next()).toBe(true);
      expect(restored.current).toBe(1);
    });

    test("dump without secondary cursors restores only the default cursor", () => {
      const original = makeList([10, 20]);
      const secondary = original.createCursor();
      original.setCursor(secondary);
      original.next();

      const restored = DoubledLinkedList.load(original.dump(), { cursors: false });
      expect(restored.current).toBeUndefined();
      expect(restored.setCursor(secondary)).toBe(false);
      expect(restored.next()).toBe(true);
      expect(restored.current).toBe(10);
    });

    test("dump with cursors=true preserves a navigability dos cursors", () => {
      const original = makeList([10, 20, 30]);
      const secondary = original.createCursor();

      original.next();
      original.setCursor(secondary);
      original.next();
      original.next();

      const restored = DoubledLinkedList.load(original.dump({ cursors: true }), { cursors: true });
      expect(restored.length).toBe(3);
      expect(restored.setCursor(secondary)).toBe(true);
      expect(restored.current).toBe(20);
    });

    test("load accepts a alocador external", () => {
      const original = makeList([5, 10, 15]);
      const memory = new Balloc(256, "32u");
      const restored = DoubledLinkedList.load(original.dump(), {}, memory);

      expect(restored.length).toBe(3);
      expect(readValues(restored)).toEqual([5, 10, 15]);
    });

    test.each([
      new Uint8Array(),
      new Uint8Array([1, 2, 3, 4, 5]),
      new Uint8Array([255, 255, 255, 255])
    ])("load rejects payload invalid", payload => {
      expect(() => DoubledLinkedList.load(payload))
        .toThrow(DoubledLinkedListDeserializationError);
    });

    test("deserialization errors inherit from Error", () => {
      const error = new DoubledLinkedListDeserializationError("payload invalid");
      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe("DoubledLinkedListDeserializationError");
      expect(error.message).toBe("payload invalid");
    });

    test("deserialization errors preserve the cause when provided", () => {
      const cause = new TypeError("cause original");
      const error = new DoubledLinkedListDeserializationError("failure", { cause });

      expect(error.cause).toBe(cause);
    });
  });

  describe("8. Factory e memory compartilhada", () => {
    test("the factory creates linear and cyclic lists", () => {
      const factory = new DoubledLinkedListFactory();
      const linear = factory.createDoubledLinkedList();
      const cyclic = factory.createDoubledLinkedList(true);

      expect(linear.isCyclic).toBe(false);
      expect(cyclic.isCyclic).toBe(true);
      expect(linear.length).toBe(0);
      expect(cyclic.length).toBe(0);
    });

    test("the factory exposes its Balloc instance", () => {
      const factory = new DoubledLinkedListFactory();
      expect(factory.memory).toBeInstanceOf(Balloc);
    });

    test.each([1, 0, 0x80000001, 3.14, NaN])("factory rejects memSize invalid: %p", memSize => {
      expect(() => new DoubledLinkedListFactory(memSize)).toThrow(RangeError);
    });

    test("factory rejects bucketSize invalid", () => {
      expect(() => new DoubledLinkedListFactory(128, "32x")).toThrow(RangeError);
    });

    test("the factory requires sufficient capacity to allocate the list's blocks", () => {
      expect(() => new DoubledLinkedListFactory(2)).toThrow(RangeError);
      expect(() => new DoubledLinkedListFactory(3)).not.toThrow();
    });

    test("lists created by the same factory maintain independent logical states", () => {
      const factory = new DoubledLinkedListFactory(512);
      const a = factory.createDoubledLinkedList();
      const b = factory.createDoubledLinkedList();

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

    test("factory restores lists serializadas", () => {
      const original = makeList([10, 20, 30], true);
      const factory = new DoubledLinkedListFactory(512);
      const restored = factory.loadDoubledLinkedList(original.dump());

      expect(restored.length).toBe(3);
      expect(restored.isCyclic).toBe(true);
      expect(readValues(restored)).toEqual([10, 20, 30]);
    });

    test("the factory rejects invalid payloads with a specific error", () => {
      const factory = new DoubledLinkedListFactory();
      expect(() => factory.loadDoubledLinkedList(new Uint8Array([1, 2, 3])))
        .toThrow(DoubledLinkedListDeserializationError);
    });
  });

  describe("9. Metamorphic tests and sequences", () => {
    test("a deterministic sequence of insertions and deletions preserves the external model", () => {
      const list = new DoubledLinkedList();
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

    test("dump/load is an observationally equivalent transformation", () => {
      const original = makeList([3, 6, 9, 12, 15], true);
      const restored = DoubledLinkedList.load(original.dump());

      expect(readValues(restored)).toEqual(readValues(original));
      expect(restored.length).toBe(original.length);
      expect(restored.tail).toBe(original.tail);
      expect(restored.isCyclic).toBe(original.isCyclic);

      for (let i = 0; i < 12; i++) {
        expect(restored.next()).toBe(original.next());
        expect(restored.current).toBe(original.current);
      }
    });

    test("the number of elements tracks insertions and deletions exactly", () => {
      const list = new DoubledLinkedList();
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

    test("reuse after deletions does not change the values that remain active", () => {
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

  describe("DoubledLinkedList — Adversarial integrity suite", () => {
    const createList = (values, cyclic = false) => {
      const list = new DoubledLinkedList(cyclic);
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

    describe("1. Index recycling", () => {
      test("reuses an intermediate index after removing the physical tail", () => {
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

      test("compacts free gaps at the end after removing the physical tail", () => {
        const list = createList([10, 20, 30, 40, 50, 60]);

        list.next();
        list.next();
        list.next();
        list.next();
        list.next();
        expect(list.delete()).toBe(50);
        expect(list.deleteTail()).toBe(60);

        list.insertTail(70);

        expect(collectValues(list)).toEqual([10, 20, 30, 40, 70]);
        expect(list.length).toBe(5);
      });

      test("reuses indexes after multiple non-contiguous removals", () => {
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

      test("maintains integrity when alternating physical removal and recycling", () => {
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

      test("maintains order after recycling indexes removed from the head", () => {
        const list = createList([10, 20, 30, 40]);

        expect(list.deleteHead()).toBe(10);
        expect(list.deleteHead()).toBe(20);

        list.insertHead(5);
        list.insertHead(1);

        expect(collectValues(list)).toEqual([1, 5, 30, 40]);
      });
    });

    describe("2. Integridade dos cursors during recycling", () => {
      test("a secondary cursor redirected by deleteAfter does not point to the recycled node", () => {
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

      test("a secondary cursor redirected by deleteBefore does not point to the recycled node", () => {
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

      test("independent cursors remain valid after successive deletions", () => {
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

    describe("3. Memory growth and reuse", () => {
      test("preserves data after exceeding the initial capacity", () => {
        const list = new DoubledLinkedList(false);
        const values = Array.from({ length: 512 }, (_, i) => i);

        for (const value of values) list.insertTail(value);

        expect(list.length).toBe(512);
        expect(collectValues(list)).toEqual(values);
      });

      test("preserves the structure after growth, bulk removal, and recycling", () => {
        const list = new DoubledLinkedList(false);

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

      test("maintains navigability after repeated allocation and release cycles", () => {
        const list = new DoubledLinkedList(false);
        const expected = [];

        for (let round = 0; round < 20; round++) {
          const based = round * 100;

          for (let i = 0; i < 100; i++) {
            list.insertTail(based + i);
            expected.push(based + i);
          }

          for (let i = 0; i < 50; i++) {
            expect(list.deleteHead()).toBe(expected.shift());
          }

          expect(collectValues(list)).toEqual(expected);
        }

        expect(list.length).toBe(1000);
      });
    });

    describe("4. Limpeza e state dos cursors", () => {
      test("clear invalidates previously created secondary cursors", () => {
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

      test("clear allows the list to be fully rebuilt", () => {
        const list = createList([10, 20, 30], true);

        list.createCursor();
        list.clear(false);

        expect(list.isCyclic).toBe(false);
        expect(list.length).toBe(0);

        list.insertTail(40);
        list.insertTail(50);

        expect(collectValues(list)).toEqual([40, 50]);
      });

      test("dump preserves the observable position of the active cursor", () => {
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


  });

});