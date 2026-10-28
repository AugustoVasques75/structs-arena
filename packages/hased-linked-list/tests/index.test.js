
import Balloc from "balloc";
import { HashedLinkedList, HashedLinkedListFactory } from "../src/index";

const UNKNOWN = 0xFFFFFFFF >>> 0;

describe("HashedLinkedList", () => {
    const createList = (cyclic = false) => new HashedLinkedList(cyclic, 128, "32u", 64);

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
            const list = new HashedLinkedList(false, 128, "32u", 64, memory);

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

            expect(list.next()).toBe(true);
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
            expect([list.next(), list.next(), list.next(), list.next()]).toEqual([true, true, true, true]);
        });
    });

    describe("Navegação não cíclica", () => {
        test("next deve iniciar em head quando o cursor é inválido", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);

            expect(list.current).toBeUndefined();
            expect(list.next()).toBe(true);
            expect(list.current).toBe(10);
            expect(list.next()).toBe(true);
            expect(list.current).toBe(20);
        });

        test("next após tail deve retornar undefined sem mover o cursor", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(true);
            expect(list.next()).toBe(true);
            expect(list.next()).toBe(false);
            expect(list.current).toBe(20);
        });

        test("peek deve consultar o próximo valor sem avançar", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);

            expect(list.peek()).toBe(10);
            expect(list.current).toBeUndefined();
            expect(list.next()).toBe(true);
            expect(list.peek()).toBe(20);
            expect(list.current).toBe(10);
            expect(list.peek()).toBe(20);
            expect(list.current).toBe(10);
        });

        test("peek em tail deve retornar undefined", () => {
            const list = createList();
            list.insert(10);

            expect(list.next()).toBe(true);
            expect(list.peek()).toBeUndefined();
            expect(list.current).toBe(10);
        });

        test("reset deve invalidar o cursor ativo", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(true);
            list.reset();

            expect(list.current).toBeUndefined();
            expect(list.next()).toBe(true);
        });

        test("next e peek devem retornar undefined em lista vazia", () => {
            const list = createList();

            expect(list.next()).toBe(false);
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

            expect(list.next()).toBe(true);
            expect(list.next()).toBe(true);
            expect(list.next()).toBe(true);
            expect(list.current).toBe(10);
        });

        test("peek em tail deve retornar head sem mover o cursor", () => {
            const list = createList(true);
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(true);
            expect(list.next()).toBe(true);
            expect(list.peek()).toBe(10);
            expect(list.current).toBe(20);
        });

        test("reset deve reiniciar a navegação pela head", () => {
            const list = createList(true);
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(true);
            expect(list.next()).toBe(true);
            list.reset();

            expect(list.current).toBeUndefined();
            expect(list.next()).toBe(true);
        });

        test("lista cíclica vazia não deve selecionar valores", () => {
            const list = createList(true);

            expect(list.next()).toBe(false);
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

            expect(list.next()).toBe(true);
            expect(list.delete()).toBe(20);
            expect(list.length).toBe(2);
            expect(list.head).toBe(10);
            expect(list.tail).toBe(30);
            expect(list.current).toBe(10);
            expect(list.next()).toBe(true);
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

            expect(list.next()).toBe(true);
            expect(list.next()).toBe(true);
            expect(list.delete()).toBeUndefined();
            expect(list.length).toBe(2);
            expect(list.current).toBe(20);
        });

        test("deve remover o último nó restante após posicionar o cursor", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(true);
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
            expect(list.next()).toBe(true);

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

            expect(list.next()).toBe(true);
            expect(list.next()).toBe(true);

            expect(list.setCursor(cursor)).toBe(true);
            expect(list.current).toBeUndefined();
            expect(list.next()).toBe(true);

            expect(list.setCursor(0)).toBe(true);
            expect(list.current).toBe(20);
            expect(list.next()).toBe(true);

            expect(list.setCursor(cursor)).toBe(true);
            expect(list.current).toBe(10);
            expect(list.next()).toBe(true);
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

            expect(list.next()).toBe(true);
            expect(list.setCursor(UNKNOWN)).toBe(false);
            expect(list.current).toBe(10);
            expect(list.setCursor(-1)).toBe(false);
            expect(list.current).toBe(10);
        });

        test("ao excluir o cursor ativo, deve restaurar o cursor padrão", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(true);
            const cursor = list.createCursor();
            expect(list.setCursor(cursor)).toBe(true);
            expect(list.next()).toBe(true);
            expect(list.next()).toBe(true);

            expect(list.deleteCursor(cursor)).toBe(true);
            expect(list.current).toBe(10);
            expect(list.next()).toBe(true);
        });

        test("deve preservar a posição do cursor padrão ao excluir outro cursor", () => {
            const list = createList();
            list.insert(10);
            list.insert(20);

            expect(list.next()).toBe(true);
            const cursor = list.createCursor();
            expect(list.setCursor(cursor)).toBe(true);
            expect(list.next()).toBe(true);
            expect(list.next()).toBe(true);

            expect(list.deleteCursor(cursor)).toBe(true);
            expect(list.current).toBe(10);
        });
    });
});

describe("HashedLinkedListFactory", () => {
    test("deve manter uma instância de Balloc", () => {
        const factory = new HashedLinkedListFactory(128, 64);

        expect(factory.memory).toBeInstanceOf(Balloc);
    });

    test("deve criar listas distintas com a mesma memória compartilhada", () => {
        const factory = new HashedLinkedListFactory(128, 64);
        const first = factory.createHashedLinkedList();
        const second = factory.createHashedLinkedList();

        expect(first).not.toBe(second);
        expect(factory.memory).toBeInstanceOf(Balloc);
        expect(first.length).toBe(0);
        expect(second.length).toBe(0);
    });

    test("deve respeitar o parâmetro cyclic", () => {
        const factory = new HashedLinkedListFactory(128, 64);
        const linear = factory.createHashedLinkedList();
        const cyclic = factory.createHashedLinkedList(true);

        expect(linear.isCyclic).toBe(false);
        expect(cyclic.isCyclic).toBe(true);
    });

    test("listas criadas pela fábrica devem manter estados lógicos independentes", () => {
        const factory = new HashedLinkedListFactory(128, 64);
        const first = factory.createHashedLinkedList();
        const second = factory.createHashedLinkedList();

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

    describe("HashedLinkedList — testes adversariais cegos", () => {
        const createList = (cyclic = false) => new HashedLinkedList(cyclic, 128, "32u", 64);
        describe("Invariantes estruturais", () => {
            test("deve preservar a ordem após 10.000 inserções e travessia completa", () => {
                const list = createList();
                const size = 10_000;

                for (let i = 0; i < size; i++) list.insert(i);

                expect(list.length).toBe(size);
                expect(list.head).toBe(0);
                expect(list.tail).toBe(size - 1);

                for (let i = 0; i < size; i++) {
                    expect(list.next()).toBe(true);
                    expect(list.current).toBe(i);
                }

                expect(list.next()).toBe(false);
                expect(list.current).toBe(size - 1);
                expect(list.length).toBe(size);
            });

            test("deve manter a estrutura após remover sucessivamente todos os sucessores do cursor", () => {
                const list = createList();

                for (let i = 1; i <= 6; i++) list.insert(i);

                expect(list.next()).toBe(true);
                for (let value = 2; value <= 6; value++) {
                    expect(list.delete()).toBe(value);
                    expect(list.current).toBe(1);
                    expect(list.head).toBe(1);
                    expect(list.length).toBe(7 - value);
                }

                expect(list.tail).toBe(1);
                expect(list.delete()).toBeUndefined();
                expect(list.length).toBe(1);
                expect(list.next()).toBe(false);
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
                expect([list.next(), list.next(), list.next()]).toEqual([true, true, true]);
            });

            test("deve distinguir comprimento lógico de valores repetidos", () => {
                const list = createList();

                list.insert(7);
                list.insert(7);
                list.insert(7);

                expect(list.length).toBe(3);
                expect(list.head).toBe(7);
                expect(list.tail).toBe(7);

                expect(list.next()).toBe(true);
                expect(list.delete()).toBe(7);
                expect(list.length).toBe(2);
                expect(list.current).toBe(7);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(false);
            });

            test("deve preservar valores de fronteira representáveis em 32u", () => {
                const list = createList();

                list.insert(0);
                list.insert(1);
                list.insert(UNKNOWN);

                expect(list.length).toBe(3);
                expect(list.head).toBe(0);
                expect(list.tail).toBe(UNKNOWN);
                expect([list.next(), list.next(), list.next()]).toEqual([true, true, true]);
            });
        });

        describe("Interação entre inserção e cursor", () => {
            test("inserir no final após alcançar tail deve tornar o novo nó alcançável", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);

                list.insert(30);

                expect(list.current).toBe(20);
                expect(list.peek()).toBe(30);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(false);
            });

            test("insertFirst não deve deslocar o cursor do nó em que estava posicionado", () => {
                const list = createList();

                list.insert(20);
                list.insert(30);
                expect(list.next()).toBe(true);

                list.insertFirst(10);

                expect(list.current).toBe(20);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
                expect(list.next()).toBe(true);
            });

            test("inserções não devem modificar a posição de um cursor adicional", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);

                const cursor = list.createCursor();
                expect(list.setCursor(cursor)).toBe(true);
                expect(list.next()).toBe(true);

                expect(list.setCursor(0)).toBe(true);
                expect(list.next()).toBe(true);

                list.insertFirst(5);
                list.insert(30);

                expect(list.setCursor(cursor)).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(false);
            });
        });

        describe("Remoção e recuperação de estado", () => {
            test("deleteFirst não deve invalidar um cursor posicionado em outro nó", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);

                expect(list.deleteFirst()).toBe(10);
                expect(list.current).toBe(20);
                expect(list.head).toBe(20);
                expect(list.tail).toBe(30);
                expect(list.length).toBe(2);
                expect(list.next()).toBe(true);
            });

            test("remoções completas devem deixar a lista reutilizável sem valores residuais", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                expect(list.next()).toBe(true);
                expect(list.delete()).toBe(20);
                expect(list.deleteFirst()).toBe(10);

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();

                list.reset();
                expect(list.current).toBeUndefined();
                expect(list.peek()).toBeUndefined();
                expect(list.next()).toBe(false);

                list.insert(99);
                expect(list.length).toBe(1);
                expect(list.head).toBe(99);
                expect(list.tail).toBe(99);
                expect(list.next()).toBe(true);
            });
        });

        describe("Cursores — sequências adversariais", () => {
            test("reset deve invalidar somente o cursor ativo", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                const cursor = list.createCursor();

                expect(list.next()).toBe(true);
                expect(list.setCursor(cursor)).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);

                list.reset();

                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(true);

                expect(list.setCursor(0)).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
            });

            test.each([-1, UNKNOWN, 1.5, NaN, Infinity, -Infinity, "0", null, undefined])(
                "setCursor(%p) deve rejeitar identificadores inválidos sem alterar o cursor ativo",
                (invalidCursor) => {
                    const list = createList();
                    list.insert(10);
                    list.insert(20);

                    expect(list.next()).toBe(true);
                    expect(list.setCursor(invalidCursor)).toBe(false);
                    expect(list.current).toBe(10);
                    expect(list.next()).toBe(true);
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
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);

                expect(list.setCursor(second)).toBe(true);
                expect(list.next()).toBe(true);

                expect(list.deleteCursor(first)).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);

                expect(list.setCursor(0)).toBe(true);
                expect(list.next()).toBe(true);

                expect(list.setCursor(second)).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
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
                expect(list.next()).toBe(true);

                for (let i = 0; i < 100; i++) {
                    const cursor = list.createCursor();

                    expect(list.setCursor(cursor)).toBe(true);
                    expect(list.next()).toBe(true);
                    expect(list.deleteCursor(cursor)).toBe(true);
                    expect(list.setCursor(cursor)).toBe(false);

                    expect(list.setCursor(0)).toBe(true);
                    expect(list.current).toBe(10);
                }

                expect(list.next()).toBe(true);
            });
        });

        describe("Modo cíclico — fronteiras", () => {
            test("lista cíclica com um único nó deve permanecer nesse nó", () => {
                const list = createList(true);
                list.insert(42);

                for (let i = 0; i < 100; i++) {
                    expect(list.next()).toBe(true);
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

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);

                list.reset();

                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
                expect(list.current).toBeUndefined();

                expect([list.next(), list.next(), list.next(), list.next()]).toEqual([true, true, true, true]);
            });

            test("deve preservar a navegação cíclica após insertFirst e insert", () => {
                const list = createList(true);

                list.insert(20);
                list.insert(30);
                list.insertFirst(10);

                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);

                expect([list.next(), list.next(), list.next(), list.next()]).toEqual([true, true, true, true]);

                list.insert(40);

                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
            });
        });

        describe("HashedLinkedListFactory — isolamento sob uso intercalado", () => {
            test("operações em uma lista não devem alterar o estado lógico de outra", () => {
                const factory = new HashedLinkedListFactory(128, 64);
                const a = factory.createHashedLinkedList();
                const b = factory.createHashedLinkedList(true);
                const c = factory.createHashedLinkedList();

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

                a.next()
                expect(a.current).toBe(10);
                b.next()
                expect(b.current).toBe(100);
                c.next()
                expect(c.current).toBe(900);

                expect(a.deleteFirst()).toBe(10);
                b.next()
                expect(b.current).toBe(200);
                b.next()
                expect(b.current).toBe(100);

                expect(c.current).toBe(900);
                expect(c.length).toBe(2);
                expect(a.length).toBe(1);
            });

            test("listas distintas devem manter seus cursores independentes", () => {
                const factory = new HashedLinkedListFactory(128, 64);
                const a = factory.createHashedLinkedList();
                const b = factory.createHashedLinkedList();

                for (const value of [1, 2, 3]) a.insert(value);
                for (const value of [7, 8, 9]) b.insert(value);

                a.next();
                expect(a.current).toBe(1);
                a.next();
                expect(a.current).toBe(2);
                b.next();
                expect(b.current).toBe(7);

                a.reset();

                expect(a.current).toBeUndefined();
                expect(b.current).toBe(7);
                b.next();
                expect(b.current).toBe(8);
                a.next();
                expect(a.current).toBe(1);
            });
            test("listas distintas devem se manter independentes", () => {
                const factory = new HashedLinkedListFactory(128, 64);
                const a = factory.createHashedLinkedList();
                const b = factory.createHashedLinkedList();

                for (const value of [1, 2, 3]) a.insert(value);
                for (const value of [7, 8, 9]) b.insert(value);

                a.next()
                expect(a.current).toBe(1);
                a.next()
                expect(a.current).toBe(2);
                b.next()
                expect(b.current).toBe(7);

                a.clear();

                expect(a.current).toBeUndefined();
                expect(b.current).toBe(7);
                b.next()
                expect(b.current).toBe(8);
                a.next()
                expect(a.current).toBeUndefined();
            });

        });
    });

    describe("HashedLinkedList", () => {
        describe("constructor e getters", () => {
            test("inicia vazia", () => {
                const list = new HashedLinkedList();

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.current).toBeUndefined();
                expect(list.isCyclic).toBe(false);
            });

            test("configura a ciclicidade inicial", () => {
                expect(new HashedLinkedList(true).isCyclic).toBe(true);
                expect(new HashedLinkedList(false).isCyclic).toBe(false);
            });

            test("head, tail e length refletem inserções", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(10);
                expect(list.length).toBe(1);

                list.insert(20);
                list.insert(30);

                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
                expect(list.length).toBe(3);
            });
        });

        describe("insert e insertFirst", () => {
            test("insert retorna o valor e acrescenta ao final", () => {
                const list = new HashedLinkedList();

                expect(list.insert(10)).toBe(10);
                expect(list.insert(20)).toBe(20);
                expect(list.insert(30)).toBe(30);

                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
                expect(list.length).toBe(3);
            });

            test("insertFirst retorna o valor e acrescenta no início", () => {
                const list = new HashedLinkedList();

                list.insert(20);
                list.insert(30);

                expect(list.insertFirst(10)).toBe(10);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
                expect(list.length).toBe(3);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
            });

            test("inserções não reposicionam um cursor já posicionado", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.next();

                expect(list.current).toBe(10);

                list.insert(30);
                expect(list.current).toBe(10);

                list.insertFirst(5);
                expect(list.current).toBe(10);
            });
        });

        describe("next, peek e reset", () => {
            test("next percorre a lista não cíclica", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(false);
                expect(list.current).toBe(30);
            });

            test("next em lista vazia retorna undefined", () => {
                const list = new HashedLinkedList();

                expect(list.next()).toBe(false);
                expect(list.current).toBeUndefined();
            });

            test("peek consulta o próximo valor sem mover o cursor", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);

                expect(list.peek()).toBe(10);
                expect(list.current).toBeUndefined();

                expect(list.next()).toBe(true);
                expect(list.peek()).toBe(20);
                expect(list.current).toBe(10);
            });

            test("peek no final de lista não cíclica retorna undefined", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.next();

                expect(list.peek()).toBeUndefined();
                expect(list.current).toBe(10);
            });

            test("reset invalida o cursor sem remover elementos", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.next();

                list.reset();

                expect(list.current).toBeUndefined();
                expect(list.length).toBe(2);
                expect(list.next()).toBe(true);
            });

            test("lista cíclica retorna ao head após o tail", () => {
                const list = new HashedLinkedList(true);

                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
            });

            test("peek no tail de lista cíclica retorna o head", () => {
                const list = new HashedLinkedList(true);

                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);

                expect(list.peek()).toBe(10);
                expect(list.current).toBe(20);
            });

            test("lista cíclica com um elemento permanece nesse elemento", () => {
                const list = new HashedLinkedList(true);
                list.insert(42);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.peek()).toBe(42);
                expect(list.length).toBe(1);
            });
        });

        describe("delete", () => {
            test("remove o elemento imediatamente após o cursor", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.delete()).toBe(20);

                expect(list.current).toBe(10);
                expect(list.length).toBe(2);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(false);
            });

            test("retorna undefined quando o cursor não está posicionado", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);

                expect(list.delete()).toBeUndefined();
                expect(list.length).toBe(2);
            });

            test("retorna undefined quando o cursor está no tail", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);

                list.next();
                list.next();

                expect(list.delete()).toBeUndefined();
                expect(list.current).toBe(20);
                expect(list.length).toBe(2);
            });

            test("remove o tail quando ele é o sucessor do cursor", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.next();

                expect(list.delete()).toBe(20);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(10);
                expect(list.length).toBe(1);
                expect(list.current).toBe(10);
            });

            test("remove o único sucessor restante", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.next();

                expect(list.delete()).toBe(20);
                expect(list.length).toBe(1);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(10);
            });
        });

        describe("deleteFirst", () => {
            test("remove e retorna o head", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.deleteFirst()).toBe(10);
                expect(list.head).toBe(20);
                expect(list.tail).toBe(30);
                expect(list.length).toBe(2);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
            });

            test("retorna undefined quando a lista está vazia", () => {
                const list = new HashedLinkedList();

                expect(list.deleteFirst()).toBeUndefined();
                expect(list.length).toBe(0);
            });

            test("remove o único elemento e limpa head e tail", () => {
                const list = new HashedLinkedList();
                list.insert(10);

                expect(list.deleteFirst()).toBe(10);
                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.current).toBeUndefined();
            });

            test("invalida o cursor ativo se ele apontava para o head removido", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.next();

                expect(list.deleteFirst()).toBe(10);
                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(true);
            });
        });

        describe("clear", () => {
            test("limpa a lista e reinicializa o estado observável", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.next();
                list.clear();

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(false);
            });

            test("altera a ciclicidade quando recebe argumento", () => {
                const list = new HashedLinkedList(false);
                list.insert(10);

                list.clear(true);

                expect(list.isCyclic).toBe(true);
                expect(list.length).toBe(0);

                list.insert(10);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
            });

            test("sem argumento preserva a ciclicidade atual", () => {
                const list = new HashedLinkedList(true);

                list.insert(10);
                list.clear();

                expect(list.isCyclic).toBe(true);
                expect(list.length).toBe(0);
            });
        });

        describe("set", () => {
            test("deve atualizar o valor do nó selecionado", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.set(99)).toBe(true);

                expect(list.current).toBe(99);
                expect(list.head).toBe(99);
                expect(list.tail).toBe(30);
                expect(list.length).toBe(3);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(false);
            });

            test("deve retornar false quando o cursor está desposicionado", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);

                expect(list.current).toBeUndefined();
                expect(list.set(99)).toBe(false);

                expect(list.length).toBe(2);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(20);
                expect(list.current).toBeUndefined();

                expect(list.next()).toBe(true);
            });

            test("deve retornar false quando a lista está vazia", () => {
                const list = new HashedLinkedList();

                expect(list.set(99)).toBe(false);

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.current).toBeUndefined();
            });

            test.each([
                ["null", null],
                ["false", false],
                ["zero", 0],
                ["string vazia", ""],
                ["undefined", undefined],
                ["NaN", NaN],
            ])("deve armazenar corretamente o valor %s", (_, value) => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.set(value)).toBe(true);

                expect(list.current).toEqual(value);

                // Reposiciona o cursor para confirmar o valor armazenado no nó.
                list.reset();

                if (Number.isNaN(value)) {
                    list.next();
                    expect(Number.isNaN(list.current)).toBe(true);
                } else {
                    list.next()
                    expect(list.current).toBe(value);
                }

                expect(list.next()).toBe(true);
                expect(list.length).toBe(2);
            });

            test("deve preservar a posição dos demais cursores", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);

                const other = list.createCursor();

                expect(list.setCursor(other)).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);

                expect(list.setCursor(0)).toBe(true);
                expect(list.current).toBe(10);

                expect(list.set(99)).toBe(true);
                expect(list.current).toBe(99);

                expect(list.setCursor(other)).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
            });

            test("deve permitir atualizar repetidamente o mesmo nó", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);

                expect(list.set(100)).toBe(true);
                expect(list.current).toBe(100);

                expect(list.set(200)).toBe(true);
                expect(list.current).toBe(200);

                expect(list.length).toBe(2);
                expect(list.tail).toBe(20);

                expect(list.next()).toBe(true);
            });

            test("deve atualizar o nó correto quando o cursor está no meio da lista", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);

                expect(list.set(200)).toBe(true);

                expect(list.current).toBe(200);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);

                list.reset();

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
            });

            test("deve atualizar o último nó sem alterar a estrutura da lista", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);

                expect(list.set(300)).toBe(true);

                expect(list.current).toBe(300);
                expect(list.tail).toBe(300);
                expect(list.length).toBe(3);
                expect(list.next()).toBe(false);

                list.reset();

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
            });
        });
        describe("cursores", () => {
            test("createCursor cria cursor independente inicialmente não posicionado", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.next();

                const cursor = list.createCursor();

                expect(cursor).toBeGreaterThan(0);
                expect(list.current).toBe(10);

                expect(list.setCursor(cursor)).toBe(true);
                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(true);
            });

            test("setCursor restaura a posição previamente salva", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                const cursor = list.createCursor();

                list.next();
                list.next();

                expect(list.setCursor(cursor)).toBe(true);
                expect(list.next()).toBe(true);

                expect(list.setCursor(0)).toBe(true);
                expect(list.current).toBe(20);
            });

            test("setCursor rejeita identificadores inválidos", () => {
                const list = new HashedLinkedList();

                expect(list.setCursor(-1)).toBe(false);
                expect(list.setCursor(1.5)).toBe(false);
                expect(list.setCursor(999)).toBe(false);
                expect(list.setCursor("1")).toBe(false);
            });

            test("deleteCursor não permite excluir o cursor padrão", () => {
                const list = new HashedLinkedList();

                expect(list.deleteCursor(0)).toBe(false);
                expect(list.setCursor(0)).toBe(true);
            });

            test("deleteCursor remove cursor válido e rejeita repetição", () => {
                const list = new HashedLinkedList();
                const cursor = list.createCursor();

                expect(list.deleteCursor(cursor)).toBe(true);
                expect(list.deleteCursor(cursor)).toBe(false);
                expect(list.setCursor(cursor)).toBe(false);
            });

            test("excluir cursor ativo seleciona o cursor padrão", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);

                const cursor = list.createCursor();
                list.setCursor(cursor);
                list.next();

                expect(list.current).toBe(10);
                expect(list.deleteCursor(cursor)).toBe(true);

                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(true);
            });

            test("cloneCursor copia a posição do cursor de origem", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                list.next();
                list.next();

                const clone = list.cloneCursor(0);

                expect(clone).toBeGreaterThan(0);
                expect(list.current).toBe(20);

                expect(list.setCursor(clone)).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
            });

            test("cloneCursor copia estado não posicionado", () => {
                const list = new HashedLinkedList();
                list.insert(10);

                const clone = list.cloneCursor(0);

                expect(list.setCursor(clone)).toBe(true);
                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(true);
            });

            test("cloneCursor retorna undefined para cursor inexistente", () => {
                const list = new HashedLinkedList();

                expect(list.cloneCursor(999)).toBeUndefined();
            });

            test("IDs de cursores removidos podem ser reutilizados", () => {
                const list = new HashedLinkedList();
                const first = list.createCursor();

                expect(list.deleteCursor(first)).toBe(true);

                const second = list.createCursor();
                expect(second).toBe(first);
            });

            test("reset afeta somente o cursor ativo", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);

                list.next();

                const other = list.createCursor();
                list.setCursor(other);
                list.next();

                list.reset();

                expect(list.current).toBeUndefined();

                list.setCursor(0);
                expect(list.current).toBe(10);
            });
        });

        describe("dump e load", () => {
            test("dump retorna Uint8Array", () => {
                const list = new HashedLinkedList();
                list.insert(10);

                expect(list.dump()).toBeInstanceOf(Uint8Array);
            });

            test("dump e load preservam conteúdo e ciclicidade", () => {
                const list = new HashedLinkedList(true);

                list.insert(10);
                list.insert(20);
                list.insert(30);

                const restored = HashedLinkedList.load(list.dump());

                expect(restored).toBeInstanceOf(HashedLinkedList);
                expect(restored.isCyclic).toBe(true);
                expect(restored.length).toBe(3);
                expect(restored.head).toBe(10);
                expect(restored.tail).toBe(30);

                expect(restored.next()).toBe(true);
                expect(restored.next()).toBe(true);
                expect(restored.next()).toBe(true);
                expect(restored.next()).toBe(true);
            });

            test("dump e load preservam posição quando cursors está habilitado", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                list.next();
                list.next();

                const restored = HashedLinkedList.load(
                    list.dump({ cursors: true }),
                    { cursors: true }
                );

                expect(restored.current).toBe(20);
                expect(restored.next()).toBe(true);
            });

            test("sem dados de cursores, load começa com cursor padrão não posicionado", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.next();

                const restored = HashedLinkedList.load(list.dump(), { cursors: false });

                expect(restored.current).toBeUndefined();
                expect(restored.next()).toBe(true);
            });

            test("load aceita Buffer", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);

                const restored = HashedLinkedList.load(Buffer.from(list.dump()));

                expect(restored.length).toBe(2);
                expect(restored.next()).toBe(true);
                expect(restored.next()).toBe(true);
            });

            test("load rejeita pacote inválido", () => {
                expect(() => HashedLinkedList.load(new Uint8Array())).toThrow(Error);
                expect(() => HashedLinkedList.load(new Uint8Array([1, 2, 3]))).toThrow(Error);
            });

            test("serialização preserva conteúdo após remoções", () => {
                const list = new HashedLinkedList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                list.next();
                expect(list.delete()).toBe(20);
                list.insert(40);

                const restored = HashedLinkedList.load(list.dump());

                expect(restored.length).toBe(3);
                expect(restored.next()).toBe(true);
                expect(restored.next()).toBe(true);
                expect(restored.next()).toBe(true);
            });

            test("serialização preserva lista vazia", () => {
                const restored = HashedLinkedList.load(new HashedLinkedList().dump());

                expect(restored.length).toBe(0);
                expect(restored.head).toBeUndefined();
                expect(restored.tail).toBeUndefined();
                expect(restored.next()).toBe(false);
            });
        });
    });

    describe("HashedLinkedListFactory", () => {
        test("expõe a instância de memória compartilhada", () => {
            const factory = new HashedLinkedListFactory();

            expect(factory.memory).toBeDefined();
        });

        test("createHashedLinkedList cria uma lista vazia", () => {
            const factory = new HashedLinkedListFactory();
            const list = factory.createHashedLinkedList();

            expect(list).toBeInstanceOf(HashedLinkedList);
            expect(list.length).toBe(0);
            expect(list.head).toBeUndefined();
            expect(list.tail).toBeUndefined();
            expect(list.isCyclic).toBe(false);
        });

        test("createHashedLinkedList respeita o modo cíclico", () => {
            const factory = new HashedLinkedListFactory();

            expect(factory.createHashedLinkedList(true).isCyclic).toBe(true);
            expect(factory.createHashedLinkedList(false).isCyclic).toBe(false);
        });

        test("listas da mesma fábrica mantêm conteúdos lógicos independentes", () => {
            const factory = new HashedLinkedListFactory();

            const first = factory.createHashedLinkedList();
            const second = factory.createHashedLinkedList();

            first.insert(10);
            first.insert(20);
            second.insert(90);

            expect(first.length).toBe(2);
            expect(second.length).toBe(1);

            first.next()
            expect(first.current).toBe(10);
            first.next()
            expect(first.current).toBe(20);
            second.next()
            expect(second.current).toBe(90);
        });

        test("loadHashedLinkedList restaura conteúdo e ciclicidade", () => {
            const factory = new HashedLinkedListFactory();
            const original = factory.createHashedLinkedList(true);

            original.insert(10);
            original.insert(20);

            const restored = factory.loadHashedLinkedList(original.dump());

            expect(restored).toBeInstanceOf(HashedLinkedList);
            expect(restored.isCyclic).toBe(true);
            expect(restored.length).toBe(2);
            expect(restored.next()).toBe(true);
            expect(restored.next()).toBe(true);
            expect(restored.next()).toBe(true);
        });

        test("loadHashedLinkedList encaminha opções de restauração de cursores", () => {
            const factory = new HashedLinkedListFactory();
            const original = factory.createHashedLinkedList();

            original.insert(10);
            original.insert(20);
            original.next();
            original.next();

            const restored = factory.loadHashedLinkedList(
                original.dump({ cursors: true }),
                { cursors: true }
            );

            expect(restored.current).toBe(20);
            expect(restored.next()).toBe(false);
        });
    });

    describe("HashedLinkedList: regressões estruturais", () => {
        test("delete atualiza tail ao remover um nó reciclado que é o último lógico", () => {
            const list = new HashedLinkedList(false, 128, "32u", 64);

            list.insert(10);
            list.insert(20);
            list.insert(30);

            // Índices físicos iniciais:
            // 0 -> 1 -> 2
            // 10 -> 20 -> 30
            expect(list.next()).toBe(true);
            expect(list.delete()).toBe(20);

            // O índice físico 1 fica livre.
            // A inserção de 40 reutiliza esse índice.
            // Sequência lógica: 10 -> 30 -> 40
            list.insert(40);
            expect(list.tail).toBe(40);
            expect(list.length).toBe(3);

            // O cursor está em 10; avança para 30.
            expect(list.next()).toBe(true);

            // Remove o sucessor de 30: o nó 40.
            expect(list.delete()).toBe(40);

            // A sequência lógica agora é 10 -> 30.
            expect(list.length).toBe(2);
            expect(list.tail).toBe(30);
        });
        test("deleteFirst reposiciona cursor independente cujo nó foi removido", () => {
            const list = new HashedLinkedList(true, 128, "32u", 64);

            list.insert(10);
            list.insert(20);

            const cursor = list.createCursor();

            expect(list.setCursor(cursor)).toBe(true);
            expect(list.next()).toBe(true);

            // Salva a posição do cursor independente e ativa o cursor padrão.
            expect(list.setCursor(0)).toBe(true);

            expect(list.deleteFirst()).toBe(10);

            expect(list.head).toBe(20);
            expect(list.tail).toBe(20);
            expect(list.length).toBe(1);

            expect(list.setCursor(cursor)).toBe(true);
            expect(list.current).toBe(20);
        });
    });


    function readLogicalValues(list) {
        const length = list.length;
        const cursor = list.createCursor();

        expect(list.setCursor(cursor)).toBe(true);

        const values = [];
        for (let i = 0; i < length; i++) {
            if (list.next()) values.push(list.current);
        }

        expect(list.setCursor(0)).toBe(true);
        expect(list.deleteCursor(cursor)).toBe(true);

        return values;
    }

    function createRandom(seed) {
        let state = seed >>> 0;

        return function random(max) {
            state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
            return state % max;
        };
    }

    describe("HashedLinkedList — testes adversariais", () => {
        describe("Reciclagem de índices físicos", () => {
            test("preserva a ordem lógica ao reutilizar um índice intermediário", () => {
                const list = new HashedLinkedList(false, 128, "32u", 64);

                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.delete()).toBe(20);

                list.insert(40);

                expect(readLogicalValues(list)).toEqual([10, 30, 40]);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(40);
                expect(list.length).toBe(3);

                expect(list.next()).toBe(true);
                expect(list.delete()).toBe(40);

                expect(readLogicalValues(list)).toEqual([10, 30]);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
                expect(list.length).toBe(2);
            });

            test("mantém a estrutura após reciclar índices em ordem diferente da inserção", () => {
                const list = new HashedLinkedList(false, 128, "32u", 64);

                for (const value of [10, 20, 30, 40, 50, 60]) {
                    list.insert(value);
                }

                expect(list.next()).toBe(true);
                expect(list.delete()).toBe(20);
                expect(list.delete()).toBe(30);

                list.insert(70);
                list.insert(80);

                expect(readLogicalValues(list)).toEqual([
                    10, 40, 50, 60, 70, 80
                ]);

                list.reset();
                expect(list.next()).toBe(true);
                expect(list.delete()).toBe(40);
                expect(list.delete()).toBe(50);

                list.insertFirst(5);
                list.insert(90);

                expect(readLogicalValues(list)).toEqual([
                    5, 10, 60, 70, 80, 90
                ]);

                expect(list.head).toBe(5);
                expect(list.tail).toBe(90);
                expect(list.length).toBe(6);
            });

            test("mantém head e tail após alternar remoções e inserções", () => {
                const list = new HashedLinkedList(false, 128, "32u", 64);

                list.insert(10);
                list.insert(20);
                list.insert(30);
                list.insert(40);

                expect(list.next()).toBe(true);
                expect(list.delete()).toBe(20);

                expect(list.deleteFirst()).toBe(10);
                expect(list.insertFirst(5)).toBe(5);
                expect(list.insert(50)).toBe(50);

                expect(readLogicalValues(list)).toEqual([5, 30, 40, 50]);
                expect(list.head).toBe(5);
                expect(list.tail).toBe(50);
                expect(list.length).toBe(4);
            });
        });

        describe("Transições de estado e remoção", () => {
            test("permite esvaziar e reutilizar a lista após reciclagem", () => {
                const list = new HashedLinkedList(false, 128, "32u", 64);

                for (const value of [10, 20, 30, 40, 50]) {
                    list.insert(value);
                }

                expect(list.next()).toBe(true);
                expect(list.delete()).toBe(20);
                expect(list.delete()).toBe(30);

                expect(list.deleteFirst()).toBe(10);
                expect(list.deleteFirst()).toBe(40);
                expect(list.deleteFirst()).toBe(50);

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.next()).toBe(false);
                expect(list.deleteFirst()).toBeUndefined();

                list.insert(100);
                list.insertFirst(90);
                list.insert(110);

                expect(readLogicalValues(list)).toEqual([90, 100, 110]);
                expect(list.head).toBe(90);
                expect(list.tail).toBe(110);
                expect(list.length).toBe(3);
            });

            test("atualiza tail somente quando o último nó lógico é removido", () => {
                const list = new HashedLinkedList(false, 128, "32u", 64);

                for (let value = 10; value <= 100; value += 10) {
                    list.insert(value);
                }

                expect(list.next()).toBe(true);

                for (let value = 20; value <= 100; value += 10) {
                    expect(list.delete()).toBe(value);
                    expect(list.current).toBe(10);
                    expect(list.head).toBe(10);

                    const expectedTail = value === 100 ? 10 : 100;
                    expect(list.tail).toBe(expectedTail);
                    expect(list.length).toBe((100 - value) / 10 + 1);
                }

                expect(list.length).toBe(1);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(10);
                expect(list.delete()).toBeUndefined();
            });

            test("preserva o cursor ativo quando delete remove outro nó", () => {
                const list = new HashedLinkedList(false, 128, "32u", 64);

                for (const value of [10, 20, 30, 40]) {
                    list.insert(value);
                }

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);

                expect(list.delete()).toBe(30);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);

                expect(readLogicalValues(list)).toEqual([10, 20, 40]);
            });
        });

        describe("Cursores independentes", () => {
            test("reposiciona cursores que apontam para a cabeça removida", () => {
                const list = new HashedLinkedList(false, 128, "32u", 64);

                list.insert(10);
                list.insert(20);
                list.insert(30);

                const cursor = list.createCursor();

                expect(list.setCursor(cursor)).toBe(true);
                expect(list.next()).toBe(true);

                expect(list.setCursor(0)).toBe(true);
                expect(list.deleteFirst()).toBe(10);

                expect(list.setCursor(cursor)).toBe(true);
                expect(list.current).toBe(20);

                expect(readLogicalValues(list)).toEqual([20, 30]);
                expect(list.deleteCursor(cursor)).toBe(true);
            });

            test("não deixa um cursor apontar para um valor novo após reciclagem", () => {
                const list = new HashedLinkedList(false, 128, "32u", 64);

                list.insert(10);
                list.insert(20);
                list.insert(30);
                list.insert(40);

                const cursor = list.createCursor();

                expect(list.setCursor(cursor)).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);

                expect(list.setCursor(0)).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.delete()).toBe(20);

                list.insert(50);

                expect(list.setCursor(cursor)).toBe(true);
                expect(list.current).toBe(30);

                expect(list.deleteCursor(cursor)).toBe(true);
                expect(readLogicalValues(list)).toEqual([10, 30, 40, 50]);
            });

            test("mantém posições independentes durante remoções e inserções", () => {
                const list = new HashedLinkedList(false, 128, "32u", 64);

                for (const value of [10, 20, 30, 40, 50]) {
                    list.insert(value);
                }

                const cursorA = list.createCursor();
                const cursorB = list.createCursor();

                expect(list.setCursor(cursorA)).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);

                expect(list.setCursor(cursorB)).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);

                expect(list.setCursor(0)).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.delete()).toBe(20);
                list.insert(60);

                expect(list.setCursor(cursorA)).toBe(true);
                expect(list.current).toBe(30);

                expect(list.setCursor(cursorB)).toBe(true);
                expect(list.current).toBe(30);

                expect(readLogicalValues(list)).toEqual([
                    10, 30, 40, 50, 60
                ]);

                expect(list.deleteCursor(cursorA)).toBe(true);
                expect(list.deleteCursor(cursorB)).toBe(true);
            });
        });

        describe("Listas cíclicas", () => {
            test("preserva a ordem cíclica após remover e reciclar nós", () => {
                const list = new HashedLinkedList(true, 128, "32u", 64);

                for (const value of [10, 20, 30, 40]) {
                    list.insert(value);
                }

                expect(list.next()).toBe(true);
                expect(list.delete()).toBe(20);

                list.insert(50);

                expect(readLogicalValues(list)).toEqual([10, 30, 40, 50]);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(50);

                list.reset();

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);

                expect(list.deleteFirst()).toBe(10);

                expect(readLogicalValues(list)).toEqual([30, 40, 50]);
                expect(list.head).toBe(30);
                expect(list.tail).toBe(50);
            });

            test("mantém a lista cíclica reutilizável depois de esvaziá-la", () => {
                const list = new HashedLinkedList(true, 128, "32u", 64);

                list.insert(10);
                list.insert(20);

                expect(list.deleteFirst()).toBe(10);
                expect(list.deleteFirst()).toBe(20);

                expect(list.length).toBe(0);
                expect(list.next()).toBe(false);

                list.insert(30);
                list.insertFirst(20);
                list.insert(40);

                expect(readLogicalValues(list)).toEqual([20, 30, 40]);

                list.reset();
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
            });
            test("delete() atualiza cursores que apontam para o nó removido", () => {
                const list = new HashedLinkedList();

                list.insert("A");
                list.insert("B");
                list.insert("C");

                // Cursor padrão -> A
                list.next()
                expect(list.current).toBe("A");

                // Cria cursor 1 e posiciona em B
                const cursor1 = list.createCursor();
                list.setCursor(cursor1);

                list.next()
                expect(list.current).toBe("A");
                list.next()
                expect(list.current).toBe("B");

                // Volta para o cursor padrão, que está em A.
                list.setCursor(0);
                expect(list.current).toBe("A");

                // Cursor 1 continua em B.
                list.setCursor(cursor1);
                expect(list.current).toBe("B");

                // Cursor padrão precisa ser o cursor que executará delete().
                list.setCursor(0);
                expect(list.current).toBe("A");

                // Remove B.
                expect(list.delete()).toBe("B");

                // O cursor 1 estava em B e deve passar para C.
                list.setCursor(cursor1);
                expect(list.current).toBe("C");
            });
        });

        describe("Dump e load após operações adversariais", () => {
            test("restaura a ordem lógica após reciclar índices", () => {
                const list = new HashedLinkedList(false, 128, "32u", 64);

                for (const value of [10, 20, 30, 40, 50, 60]) {
                    list.insert(value);
                }

                expect(list.next()).toBe(true);
                expect(list.delete()).toBe(20);
                expect(list.delete()).toBe(30);
                list.insert(70);
                list.insertFirst(5);

                const before = readLogicalValues(list);
                const restored = HashedLinkedList.load(list.dump());

                expect(readLogicalValues(restored)).toEqual(before);
                expect(restored.head).toBe(5);
                expect(restored.tail).toBe(70);
                expect(restored.length).toBe(before.length);
            });

            test("preserva a estrutura cíclica após dump e load", () => {
                const list = new HashedLinkedList(true, 128, "32u", 64);

                for (const value of [10, 20, 30, 40]) {
                    list.insert(value);
                }

                expect(list.next()).toBe(true);
                expect(list.delete()).toBe(20);
                list.insert(50);

                const restored = HashedLinkedList.load(list.dump());

                expect(restored.isCyclic).toBe(true);
                expect(readLogicalValues(restored)).toEqual([10, 30, 40, 50]);

                restored.reset();
                expect(restored.next()).toBe(true);
                expect(restored.next()).toBe(true);
                expect(restored.next()).toBe(true);
                expect(restored.next()).toBe(true);
                expect(restored.next()).toBe(true);
            });
        });

        describe("Teste diferencial determinístico", () => {
            test.each([false, true])(
                "compara 1.500 operações contra um modelo de referência (cyclic=%s)",
                cyclic => {
                    const list = new HashedLinkedList(cyclic, 128, "32u", 64);
                    const model = [];
                    const random = createRandom(cyclic ? 0xC1C1C : 0xA11CE);

                    let cursor;
                    let nextValue = 1;

                    for (let step = 0; step < 1500; step++) {
                        let operation = random(8);

                        if (model.length > 40) {
                            operation = 5; // Evita crescimento ilimitado.
                        }

                        switch (operation) {
                            case 0: {
                                const value = nextValue++;
                                expect(list.insert(value)).toBe(value);
                                model.push(value);
                                break;
                            }

                            case 1: {
                                const value = nextValue++;
                                expect(list.insertFirst(value)).toBe(value);
                                model.unshift(value);
                                break;
                            }

                            case 2: {
                                let expected;

                                if (model.length === 0) {
                                    expected = undefined;
                                } else if (cursor === undefined) {
                                    cursor = model[0];
                                    expected = cursor;
                                } else {
                                    const index = model.indexOf(cursor);

                                    if (index === model.length - 1) {
                                        if (cyclic) {
                                            cursor = model[0];
                                            expected = cursor;
                                        } else {
                                            expected = undefined;
                                        }
                                    } else {
                                        cursor = model[index + 1];
                                        expected = cursor;
                                    }
                                }

                                list.next()
                                expect(list.current).toBe(expected);
                                break;
                            }

                            case 3: {
                                let expected;

                                if (model.length === 0) {
                                    expected = undefined;
                                } else if (cursor === undefined) {
                                    expected = model[0];
                                } else {
                                    const index = model.indexOf(cursor);

                                    expected =
                                        index === model.length - 1
                                            ? (cyclic ? model[0] : undefined)
                                            : model[index + 1];
                                }

                                expect(list.peek()).toBe(expected);
                                break;
                            }

                            case 4: {
                                let expected;

                                if (
                                    cursor === undefined ||
                                    cursor === model[model.length - 1]
                                ) {
                                    expected = undefined;
                                } else {
                                    const index = model.indexOf(cursor);
                                    expected = model.splice(index + 1, 1)[0];
                                }

                                expect(list.delete()).toBe(expected);
                                break;
                            }

                            case 5: {
                                const expected = model.shift();

                                expect(list.deleteFirst()).toBe(expected);

                                if (cursor === expected) {
                                    cursor = undefined;
                                }

                                break;
                            }

                            case 6: {
                                list.reset();
                                cursor = undefined;
                                break;
                            }

                            case 7: {
                                list.clear(cyclic);
                                model.length = 0;
                                cursor = undefined;
                                break;
                            }
                        }

                        // Verifica os invariantes públicos depois de cada operação.
                        expect(list.length).toBe(model.length);
                        expect(list.head).toBe(model[0]);
                        expect(list.tail).toBe(model[model.length - 1]);
                        expect(list.current).toBe(cursor);
                        expect(readLogicalValues(list)).toEqual(model);
                    }
                }
            );
        });
    });
});
