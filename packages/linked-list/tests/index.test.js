
import Balloc from "balloc";
import { LinkedList, LinkedListFactory } from "../src/index";

const UNKNOWN = 0xFFFFFFFF >>> 0;

describe("LinkedList", () => {
    const createList = (cyclic = false) => new LinkedList(cyclic, 128, "32u", 64);

    describe("Construtor e getters", () => {
        test("deve iniciar vazia e com cursor inválido", () => {
            const list = createList();

            expect(list.length).toBe(0);
            expect(list.head).toBeUndefined();
            expect(list.tail).toBeUndefined();
            expect(list.current).toBeUndefined();
            expect(list.isCyclic).toBe(false);
        });

        test("deve respeitar o modo cíclico", () => {
            expect(createList(true).isCyclic).toBe(true);
            expect(createList(false).isCyclic).toBe(false);
        });

        test("deve aceitar uma instância externa de Balloc", () => {
            const memory = new Balloc(128, "32u", 64);
            const list = new LinkedList(false, 128, "32u", 64, memory);

            expect(list.length).toBe(0);
            expect(list.insert(10)).toBe(10);
            expect(list.head).toBe(10);
            expect(list.tail).toBe(10);
        });
    });

    describe("Inserção", () => {
        test("deve inserir elementos no final", () => {
            const list = createList();

            expect(list.insert(10)).toBe(10);
            expect(list.insert(20)).toBe(20);
            expect(list.insert(30)).toBe(30);

            expect(list.length).toBe(3);
            expect(list.head).toBe(10);
            expect(list.tail).toBe(30);
        });

        test("deve inserir elementos no início", () => {
            const list = createList();

            expect(list.insertFirst(10)).toBe(10);
            expect(list.insertFirst(20)).toBe(20);
            expect(list.insertFirst(30)).toBe(30);

            expect(list.length).toBe(3);
            expect(list.head).toBe(30);
            expect(list.tail).toBe(10);
        });

        test("insertFirst em lista vazia deve definir head e tail", () => {
            const list = createList();

            list.insertFirst(42);

            expect(list.length).toBe(1);
            expect(list.head).toBe(42);
            expect(list.tail).toBe(42);
        });

        test("insert e insertFirst devem preservar o cursor ativo", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(10);
            list.insert(30);
            expect(list.current).toBe(10);

            list.insertFirst(5);
            expect(list.current).toBe(10);
            expect(list.head).toBe(5);
            expect(list.tail).toBe(30);
        });

        test("deve manter a ordem em inserções combinadas", () => {
            const list = createList();
            list.insert(20);
            list.insertFirst(10);
            list.insert(30);
            list.insertFirst(5);

            expect(list.length).toBe(4);
            expect(list.head).toBe(5);
            expect(list.tail).toBe(30);
            expect([list.next(), list.next(), list.next(), list.next()]).toEqual([5, 10, 20, 30]);
        });
    });

    describe("Navegação não cíclica", () => {
        test("next deve iniciar em head quando o cursor é inválido", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);

            expect(list.current).toBeUndefined();
            expect(list.next()).toBe(10);
            expect(list.current).toBe(10);
            expect(list.next()).toBe(20);
            expect(list.current).toBe(20);
        });

        test("next após tail deve retornar undefined sem mover o cursor", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(10);
            expect(list.next()).toBe(20);
            expect(list.next()).toBeUndefined();
            expect(list.current).toBe(20);
        });

        test("peek deve consultar o próximo valor sem avançar", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);

            expect(list.peek()).toBe(10);
            expect(list.current).toBeUndefined();
            expect(list.next()).toBe(10);
            expect(list.peek()).toBe(20);
            expect(list.current).toBe(10);
            expect(list.peek()).toBe(20);
            expect(list.current).toBe(10);
        });

        test("peek em tail deve retornar undefined", () => {
            const list = createList();
            list.insert(10);

            expect(list.next()).toBe(10);
            expect(list.peek()).toBeUndefined();
            expect(list.current).toBe(10);
        });

        test("reset deve invalidar o cursor ativo", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(10);
            list.reset();

            expect(list.current).toBeUndefined();
            expect(list.next()).toBe(10);
        });

        test("next e peek devem retornar undefined em lista vazia", () => {
            const list = createList();

            expect(list.next()).toBeUndefined();
            expect(list.peek()).toBeUndefined();
            expect(list.current).toBeUndefined();
            expect(list.length).toBe(0);
        });
    });

    describe("Navegação cíclica", () => {
        test("next deve retornar a head após tail", () => {
            const list = createList(true);
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(10);
            expect(list.next()).toBe(20);
            expect(list.next()).toBe(10);
            expect(list.current).toBe(10);
        });

        test("peek em tail deve retornar head sem mover o cursor", () => {
            const list = createList(true);
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(10);
            expect(list.next()).toBe(20);
            expect(list.peek()).toBe(10);
            expect(list.current).toBe(20);
        });

        test("reset deve reiniciar a navegação pela head", () => {
            const list = createList(true);
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(10);
            expect(list.next()).toBe(20);
            list.reset();

            expect(list.current).toBeUndefined();
            expect(list.next()).toBe(10);
        });

        test("lista cíclica vazia não deve selecionar valores", () => {
            const list = createList(true);

            expect(list.next()).toBeUndefined();
            expect(list.peek()).toBeUndefined();
            expect(list.current).toBeUndefined();
        });
    });

    describe("delete", () => {
        test("deve remover o nó seguinte ao cursor", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);
            list.insert(30);

            expect(list.next()).toBe(10);
            expect(list.delete()).toBe(20);
            expect(list.length).toBe(2);
            expect(list.head).toBe(10);
            expect(list.tail).toBe(30);
            expect(list.current).toBe(10);
            expect(list.next()).toBe(30);
        });

        test("deve retornar undefined quando o cursor é inválido", () => {
            const list = createList();
            list.insert(10);

            expect(list.delete()).toBeUndefined();
            expect(list.length).toBe(1);
            expect(list.head).toBe(10);
        });

        test("deve retornar undefined quando o cursor está em tail", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(10);
            expect(list.next()).toBe(20);
            expect(list.delete()).toBeUndefined();
            expect(list.length).toBe(2);
            expect(list.current).toBe(20);
        });

        test("deve remover o último nó restante após posicionar o cursor", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(10);
            expect(list.delete()).toBe(20);
            expect(list.length).toBe(1);
            expect(list.head).toBe(10);
            expect(list.tail).toBe(10);
            expect(list.current).toBe(10);
            expect(list.delete()).toBeUndefined();
        });

        test("delete não deve alterar a lista quando ela está vazia", () => {
            const list = createList();

            expect(list.delete()).toBeUndefined();
            expect(list.length).toBe(0);
            expect(list.head).toBeUndefined();
            expect(list.tail).toBeUndefined();
        });
    });

    describe("deleteFirst", () => {
        test("deve remover head e atualizar o comprimento", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);
            list.insert(30);

            expect(list.deleteFirst()).toBe(10);
            expect(list.length).toBe(2);
            expect(list.head).toBe(20);
            expect(list.tail).toBe(30);
        });

        test("deve retornar undefined quando a lista está vazia", () => {
            const list = createList();

            expect(list.deleteFirst()).toBeUndefined();
            expect(list.length).toBe(0);
            expect(list.head).toBeUndefined();
            expect(list.tail).toBeUndefined();
        });

        test("deve esvaziar a lista ao remover seu único nó", () => {
            const list = createList();
            list.insert(10);
            expect(list.next()).toBe(10);

            expect(list.deleteFirst()).toBe(10);
            expect(list.length).toBe(0);
            expect(list.head).toBeUndefined();
            expect(list.tail).toBeUndefined();
            expect(list.current).toBeUndefined();
        });

        test("deve manter head e tail coerentes após remoções sucessivas", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);
            list.insert(30);

            expect(list.deleteFirst()).toBe(10);
            expect(list.deleteFirst()).toBe(20);
            expect(list.head).toBe(30);
            expect(list.tail).toBe(30);
            expect(list.length).toBe(1);

            expect(list.deleteFirst()).toBe(30);
            expect(list.length).toBe(0);
            expect(list.head).toBeUndefined();
            expect(list.tail).toBeUndefined();
        });
    });

    describe("Cursores adicionais", () => {
        test("deve criar cursores inválidos com identificadores numéricos", () => {
            const list = createList();
            const cursor = list.createCursor();

            expect(typeof cursor).toBe("number");
            expect(list.setCursor(cursor)).toBe(true);
            expect(list.current).toBeUndefined();
        });

        test("cada cursor deve preservar sua própria posição", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);
            list.insert(30);

            const cursor = list.createCursor();

            expect(list.next()).toBe(10);
            expect(list.next()).toBe(20);

            expect(list.setCursor(cursor)).toBe(true);
            expect(list.current).toBeUndefined();
            expect(list.next()).toBe(10);

            expect(list.setCursor(0)).toBe(true);
            expect(list.current).toBe(20);
            expect(list.next()).toBe(30);

            expect(list.setCursor(cursor)).toBe(true);
            expect(list.current).toBe(10);
            expect(list.next()).toBe(20);
        });

        test("não deve permitir remover o cursor padrão", () => {
            const list = createList();

            expect(list.deleteCursor(0)).toBe(false);
            expect(list.setCursor(0)).toBe(true);
        });

        test("deve remover cursores adicionais e rejeitar sua reutilização", () => {
            const list = createList();
            const cursor = list.createCursor();

            expect(list.deleteCursor(cursor)).toBe(true);
            expect(list.deleteCursor(cursor)).toBe(false);
            expect(list.setCursor(cursor)).toBe(false);
        });

        test("deve rejeitar identificadores inválidos sem alterar o cursor ativo", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(10);
            expect(list.setCursor(UNKNOWN)).toBe(false);
            expect(list.current).toBe(10);
            expect(list.setCursor(-1)).toBe(false);
            expect(list.current).toBe(10);
        });

        test("ao excluir o cursor ativo, deve restaurar o cursor padrão", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(10);
            const cursor = list.createCursor();
            expect(list.setCursor(cursor)).toBe(true);
            expect(list.next()).toBe(10);
            expect(list.next()).toBe(20);

            expect(list.deleteCursor(cursor)).toBe(true);
            expect(list.current).toBe(10);
            expect(list.next()).toBe(20);
        });

        test("deve preservar a posição do cursor padrão ao excluir outro cursor", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(10);
            const cursor = list.createCursor();
            expect(list.setCursor(cursor)).toBe(true);
            expect(list.next()).toBe(10);
            expect(list.next()).toBe(20);

            expect(list.deleteCursor(cursor)).toBe(true);
            expect(list.current).toBe(10);
        });
    });
});

describe("LinkedListFactory", () => {
    test("deve manter uma instância de Balloc", () => {
        const factory = new LinkedListFactory(128, "32u", 64);

        expect(factory.memory).toBeInstanceOf(Balloc);
    });

    test("deve criar listas distintas com a mesma memória compartilhada", () => {
        const factory = new LinkedListFactory(128, "32u", 64);
        const first = factory.createLinkedList();
        const second = factory.createLinkedList();

        expect(first).not.toBe(second);
        expect(factory.memory).toBeInstanceOf(Balloc);
        expect(first.length).toBe(0);
        expect(second.length).toBe(0);
    });

    test("deve respeitar o parâmetro cyclic", () => {
        const factory = new LinkedListFactory(128, "32u", 64);
        const linear = factory.createLinkedList();
        const cyclic = factory.createLinkedList(true);

        expect(linear.isCyclic).toBe(false);
        expect(cyclic.isCyclic).toBe(true);
    });

    test("listas criadas pela fábrica devem manter estados lógicos independentes", () => {
        const factory = new LinkedListFactory(128, "32u", 64);
        const first = factory.createLinkedList();
        const second = factory.createLinkedList();

        first.insert(10);
        first.insert(20);
        second.insert(99);

        expect(first.length).toBe(2);
        expect(first.head).toBe(10);
        expect(first.tail).toBe(20);
        expect(second.length).toBe(1);
        expect(second.head).toBe(99);
        expect(second.tail).toBe(99);
    });

    describe("LinkedList — testes adversariais cegos", () => {
        const createList = (cyclic = false) => new LinkedList(cyclic, 128, "32u", 64);
        describe("Invariantes estruturais", () => {
            test("deve preservar a ordem após 10.000 inserções e travessia completa", () => {
                const list = createList();
                const size = 10_000;

                for (let i = 0; i < size; i++) list.insert(i);

                expect(list.length).toBe(size);
                expect(list.head).toBe(0);
                expect(list.tail).toBe(size - 1);

                for (let i = 0; i < size; i++) {
                    expect(list.next()).toBe(i);
                    expect(list.current).toBe(i);
                }

                expect(list.next()).toBeUndefined();
                expect(list.current).toBe(size - 1);
                expect(list.length).toBe(size);
            });

            test("deve manter a estrutura após remover sucessivamente todos os sucessores do cursor", () => {
                const list = createList();

                for (let i = 1; i <= 6; i++) list.insert(i);

                expect(list.next()).toBe(1);
                for (let value = 2; value <= 6; value++) {
                    expect(list.delete()).toBe(value);
                    expect(list.current).toBe(1);
                    expect(list.head).toBe(1);
                    expect(list.length).toBe(7 - value);
                }

                expect(list.tail).toBe(1);
                expect(list.delete()).toBeUndefined();
                expect(list.length).toBe(1);
                expect(list.next()).toBeUndefined();
            });

            test("deve permitir reutilizar uma lista depois de esvaziá-la", () => {
                const list = createList();

                list.insert(10);
                expect(list.deleteFirst()).toBe(10);
                expect(list.length).toBe(0);

                list.insert(20);
                list.insertFirst(5);
                list.insert(30);

                expect(list.length).toBe(3);
                expect(list.head).toBe(5);
                expect(list.tail).toBe(30);
                expect([list.next(), list.next(), list.next()]).toEqual([5, 20, 30]);
            });

            test("deve distinguir comprimento lógico de valores repetidos", () => {
                const list = createList();

                list.insert(7);
                list.insert(7);
                list.insert(7);

                expect(list.length).toBe(3);
                expect(list.head).toBe(7);
                expect(list.tail).toBe(7);

                expect(list.next()).toBe(7);
                expect(list.delete()).toBe(7);
                expect(list.length).toBe(2);
                expect(list.current).toBe(7);
                expect(list.next()).toBe(7);
                expect(list.next()).toBeUndefined();
            });

            test("deve preservar valores de fronteira representáveis em 32u", () => {
                const list = createList();

                list.insert(0);
                list.insert(1);
                list.insert(UNKNOWN);

                expect(list.length).toBe(3);
                expect(list.head).toBe(0);
                expect(list.tail).toBe(UNKNOWN);
                expect([list.next(), list.next(), list.next()]).toEqual([0, 1, UNKNOWN]);
            });
        });

        describe("Interação entre inserção e cursor", () => {
            test("inserir no final após alcançar tail deve tornar o novo nó alcançável", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(10);
                expect(list.next()).toBe(20);

                list.insert(30);

                expect(list.current).toBe(20);
                expect(list.peek()).toBe(30);
                expect(list.next()).toBe(30);
                expect(list.next()).toBeUndefined();
            });

            test("insertFirst não deve deslocar o cursor do nó em que estava posicionado", () => {
                const list = createList();

                list.insert(20);
                list.insert(30);
                expect(list.next()).toBe(20);

                list.insertFirst(10);

                expect(list.current).toBe(20);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
                expect(list.next()).toBe(30);
            });

            test("inserções não devem modificar a posição de um cursor adicional", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);

                const cursor = list.createCursor();
                expect(list.setCursor(cursor)).toBe(true);
                expect(list.next()).toBe(10);

                expect(list.setCursor(0)).toBe(true);
                expect(list.next()).toBe(10);

                list.insertFirst(5);
                list.insert(30);

                expect(list.setCursor(cursor)).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(20);
                expect(list.next()).toBe(30);
                expect(list.next()).toBeUndefined();
            });
        });

        describe("Remoção e recuperação de estado", () => {
            test("deleteFirst não deve invalidar um cursor posicionado em outro nó", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(10);
                expect(list.next()).toBe(20);

                expect(list.deleteFirst()).toBe(10);
                expect(list.current).toBe(20);
                expect(list.head).toBe(20);
                expect(list.tail).toBe(30);
                expect(list.length).toBe(2);
                expect(list.next()).toBe(30);
            });

            test("remoções completas devem deixar a lista reutilizável sem valores residuais", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                expect(list.next()).toBe(10);
                expect(list.delete()).toBe(20);
                expect(list.deleteFirst()).toBe(10);

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();

                list.reset();
                expect(list.current).toBeUndefined();
                expect(list.peek()).toBeUndefined();
                expect(list.next()).toBeUndefined();

                list.insert(99);
                expect(list.length).toBe(1);
                expect(list.head).toBe(99);
                expect(list.tail).toBe(99);
                expect(list.next()).toBe(99);
            });
        });

        describe("Cursores — sequências adversariais", () => {
            test("reset deve invalidar somente o cursor ativo", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                const cursor = list.createCursor();

                expect(list.next()).toBe(10);
                expect(list.setCursor(cursor)).toBe(true);
                expect(list.next()).toBe(10);
                expect(list.next()).toBe(20);

                list.reset();

                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(10);

                expect(list.setCursor(0)).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(20);
            });

            test.each([-1, UNKNOWN, 1.5, NaN, Infinity, -Infinity, "0", null, undefined])(
                "setCursor(%p) deve rejeitar identificadores inválidos sem alterar o cursor ativo",
                (invalidCursor) => {
                    const list = createList();
                    list.insert(10);
                    list.insert(20);

                    expect(list.next()).toBe(10);
                    expect(list.setCursor(invalidCursor)).toBe(false);
                    expect(list.current).toBe(10);
                    expect(list.next()).toBe(20);
                }
            );

            test("excluir um cursor não deve invalidar os outros cursores", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                const first = list.createCursor();
                const second = list.createCursor();

                expect(list.setCursor(first)).toBe(true);
                expect(list.next()).toBe(10);
                expect(list.next()).toBe(20);

                expect(list.setCursor(second)).toBe(true);
                expect(list.next()).toBe(10);

                expect(list.deleteCursor(first)).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(20);

                expect(list.setCursor(0)).toBe(true);
                expect(list.next()).toBe(10);

                expect(list.setCursor(second)).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(30);
            });

            test("não deve permitir selecionar um cursor removido", () => {
                const list = createList();
                list.insert(10);

                const cursor = list.createCursor();

                expect(list.setCursor(cursor)).toBe(true);
                expect(list.deleteCursor(cursor)).toBe(true);
                expect(list.setCursor(cursor)).toBe(false);
                expect(list.setCursor(0)).toBe(true);
            });

            test("criação e exclusão repetidas não devem corromper o cursor padrão", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                expect(list.next()).toBe(10);

                for (let i = 0; i < 100; i++) {
                    const cursor = list.createCursor();

                    expect(list.setCursor(cursor)).toBe(true);
                    expect(list.next()).toBe(10);
                    expect(list.deleteCursor(cursor)).toBe(true);
                    expect(list.setCursor(cursor)).toBe(false);

                    expect(list.setCursor(0)).toBe(true);
                    expect(list.current).toBe(10);
                }

                expect(list.next()).toBe(20);
            });
        });

        describe("Modo cíclico — fronteiras", () => {
            test("lista cíclica com um único nó deve permanecer nesse nó", () => {
                const list = createList(true);
                list.insert(42);

                for (let i = 0; i < 100; i++) {
                    expect(list.next()).toBe(42);
                    expect(list.current).toBe(42);
                    expect(list.peek()).toBe(42);
                    expect(list.length).toBe(1);
                }
            });

            test("reset em lista cíclica não deve alterar sua estrutura", () => {
                const list = createList(true);

                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(10);
                expect(list.next()).toBe(20);

                list.reset();

                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
                expect(list.current).toBeUndefined();

                expect([list.next(), list.next(), list.next(), list.next()]).toEqual([10, 20, 30, 10]);
            });

            test("deve preservar a navegação cíclica após insertFirst e insert", () => {
                const list = createList(true);

                list.insert(20);
                list.insert(30);
                list.insertFirst(10);

                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);

                expect([list.next(), list.next(), list.next(), list.next()]).toEqual([10, 20, 30, 10]);

                list.insert(40);

                expect(list.current).toBe(10);
                expect(list.next()).toBe(20);
                expect(list.next()).toBe(30);
                expect(list.next()).toBe(40);
                expect(list.next()).toBe(10);
            });
        });

        describe("LinkedListFactory — isolamento sob uso intercalado", () => {
            test("operações em uma lista não devem alterar o estado lógico de outra", () => {
                const factory = new LinkedListFactory(128, "32u", 64);
                const a = factory.createLinkedList();
                const b = factory.createLinkedList(true);
                const c = factory.createLinkedList();

                a.insert(10);
                b.insert(100);
                c.insert(1000);
                a.insert(20);
                b.insert(200);
                c.insertFirst(900);

                expect(a.length).toBe(2);
                expect(a.head).toBe(10);
                expect(a.tail).toBe(20);

                expect(b.length).toBe(2);
                expect(b.head).toBe(100);
                expect(b.tail).toBe(200);

                expect(c.length).toBe(2);
                expect(c.head).toBe(900);
                expect(c.tail).toBe(1000);

                expect(a.next()).toBe(10);
                expect(b.next()).toBe(100);
                expect(c.next()).toBe(900);

                expect(a.deleteFirst()).toBe(10);
                expect(b.next()).toBe(200);
                expect(b.next()).toBe(100);

                expect(c.current).toBe(900);
                expect(c.length).toBe(2);
                expect(a.length).toBe(1);
            });

            test("listas distintas devem manter seus cursores independentes", () => {
                const factory = new LinkedListFactory(128, "32u", 64);
                const a = factory.createLinkedList();
                const b = factory.createLinkedList();

                for (const value of [1, 2, 3]) a.insert(value);
                for (const value of [7, 8, 9]) b.insert(value);

                expect(a.next()).toBe(1);
                expect(a.next()).toBe(2);
                expect(b.next()).toBe(7);

                a.reset();

                expect(a.current).toBeUndefined();
                expect(b.current).toBe(7);
                expect(b.next()).toBe(8);
                expect(a.next()).toBe(1);
            });
            test("listas distintas devem se manter independentes", () => {
                const factory = new LinkedListFactory(128, "32u", 64);
                const a = factory.createLinkedList();
                const b = factory.createLinkedList();

                for (const value of [1, 2, 3]) a.insert(value);
                for (const value of [7, 8, 9]) b.insert(value);

                expect(a.next()).toBe(1);
                expect(a.next()).toBe(2);
                expect(b.next()).toBe(7);

                a.clear();

                expect(a.current).toBeUndefined();
                expect(b.current).toBe(7);
                expect(b.next()).toBe(8);
                expect(a.next()).toBeUndefined();
            });

        });
    });
 
    describe("LinkedList serialização", () => {
        test("dump() retorna um payload serializado tal que load() possa restaurar", () => {
            const list = new LinkedList();
            const restored = LinkedList.load(list.dump());

            expect(restored).toBeInstanceOf(LinkedList);
        });
    });
});
