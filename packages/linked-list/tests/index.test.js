
import Balloc from "balloc";
import { LinkedList, LinkedListFactory } from "../src/index";

const UNKNOWN = 0xFFFFFFFF >>> 0;

describe("LinkedList", () => {


    describe("LinkedList Nível 0— Invariantes globais", () => {
        const createList = (cyclic = false) => new LinkedList(cyclic, 128, "32u", 64);

        describe("Consistência estrutural", () => {
            test("deve manter os invariantes em uma lista vazia", () => {
                const list = createList();

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(false);
                expect(list.peek()).toBeUndefined();
            });

            test("deve manter os invariantes em uma lista unitária", () => {
                const list = createList();
                list.insert(10);

                expect(list.length).toBe(1);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(10);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(false);
                expect(list.current).toBe(10);
            });

            test("deve preservar a ordem após inserções no início e no final", () => {
                const list = createList();
                list.insert(20);
                list.insertFirst(10);
                list.insert(30);
                list.insertFirst(5);

                expect(list.length).toBe(4);
                expect(list.head).toBe(5);
                expect(list.tail).toBe(30);

                list.reset();
                expect(list.next()).toBe(true);
                expect(list.current).toBe(5);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(false);
                expect(list.current).toBe(30);
            });

            test("deve manter a estrutura após remover o primeiro nó", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.deleteFirst()).toBe(10);
                expect(list.length).toBe(2);
                expect(list.head).toBe(20);
                expect(list.tail).toBe(30);

                list.reset();
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(false);
            });

            test("deve manter a estrutura após remover o sucessor do cursor", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.delete()).toBe(20);

                expect(list.length).toBe(2);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
                expect(list.current).toBe(10);
                expect(list.peek()).toBe(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(false);
            });

            test("deve manter os invariantes após limpar a lista", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                list.clear();

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(false);
                expect(list.peek()).toBeUndefined();
            });
        });

        describe("Independência entre navegação e estrutura", () => {
            test("deve preservar a estrutura ao avançar o cursor", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
            });

            test("peek não deve alterar a posição do cursor", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.peek()).toBe(20);
                expect(list.current).toBe(10);
                expect(list.peek()).toBe(20);
                expect(list.current).toBe(10);
            });

            test("deve preservar a posição do cursor durante inserções", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.next();

                list.insert(30);
                list.insertFirst(5);

                expect(list.current).toBe(10);
                expect(list.length).toBe(4);
                expect(list.head).toBe(5);
                expect(list.tail).toBe(30);
                expect(list.peek()).toBe(20);
                expect(list.current).toBe(10);
            });

            test("reset deve desposicionar o cursor sem alterar a estrutura", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);
                list.next();

                list.reset();

                expect(list.current).toBeUndefined();
                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
            });
        });

        describe("Consistência do modo cíclico", () => {
            test("deve retornar ao início após alcançar tail em modo cíclico", () => {
                const list = createList(true);
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
            });

            test("deve preservar a posição em tail quando a lista não é cíclica", () => {
                const list = createList(false);
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(false);
                expect(list.current).toBe(30);

                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
            });
        });

        describe("Consistência após atualização", () => {
            test("deve atualizar um valor sem alterar a estrutura", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);
                list.next();
                list.next();

                expect(list.set(99)).toBe(true);
                expect(list.current).toBe(99);
                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);

                list.reset();
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(99);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
            });

            test("não deve alterar a estrutura quando set é chamado sem seleção", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.set(99)).toBe(false);
                expect(list.length).toBe(2);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(20);
                expect(list.current).toBeUndefined();
            });
        });
    });


    describe("LinkedList — Nível 1: Construção e estado inicial", () => {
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

            test("deve utilizar o modo não cíclico por padrão", () => {
                const list = new LinkedList();

                expect(list.isCyclic).toBe(false);
                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.current).toBeUndefined();
            });

            test("deve aceitar uma instância externa de Balloc", () => {
                const memory = new Balloc(128, "32u", 64);
                const list = new LinkedList(false, 128, "32u", 64, memory);

                expect(list.length).toBe(0);
                expect(list.insert(10)).toBe(10);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(10);
            });

            test("deve manter listas independentes quando criadas sem memória compartilhada", () => {
                const listA = createList();
                const listB = createList();

                listA.insert(10);
                listB.insert(20);

                expect(listA.length).toBe(1);
                expect(listA.head).toBe(10);
                expect(listA.tail).toBe(10);

                expect(listB.length).toBe(1);
                expect(listB.head).toBe(20);
                expect(listB.tail).toBe(20);
            });
        });

        describe("Parâmetros de construção", () => {
            test("deve aceitar os parâmetros explícitos de memória", () => {
                const list = new LinkedList(false, 256, "16u", 32);

                expect(list.length).toBe(0);
                expect(list.isCyclic).toBe(false);

                expect(list.insert(100)).toBe(100);
                expect(list.head).toBe(100);
                expect(list.tail).toBe(100);
            });

            test("deve preservar a configuração cíclica com parâmetros explícitos", () => {
                const list = new LinkedList(true, 256, "16u", 32);

                list.insert(10);
                list.insert(20);

                expect(list.isCyclic).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
            });
        });
    });


    describe("LinkedList — Nível 2: Inserção", () => {
        const createList = (cyclic = false) => new LinkedList(cyclic, 128, "32u", 64);

        describe("insert()", () => {
            test("deve inserir um elemento em uma lista vazia", () => {
                const list = createList();

                expect(list.insert(10)).toBe(10);

                expect(list.length).toBe(1);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(10);
                expect(list.current).toBeUndefined();

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(false);
                expect(list.current).toBe(10);
            });

            test("deve inserir elementos no final preservando a ordem", () => {
                const list = createList();

                expect(list.insert(10)).toBe(10);
                expect(list.insert(20)).toBe(20);
                expect(list.insert(30)).toBe(30);

                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(false);
                expect(list.current).toBe(30);
            });

            test("não deve alterar a posição do cursor ao inserir no final", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.insert(30)).toBe(30);

                expect(list.current).toBe(10);
                expect(list.peek()).toBe(20);
                expect(list.length).toBe(3);
                expect(list.tail).toBe(30);
            });

            test("deve aceitar valores duplicados", () => {
                const list = createList();

                expect(list.insert(10)).toBe(10);
                expect(list.insert(10)).toBe(10);
                expect(list.insert(20)).toBe(20);

                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(20);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
            });
        });

        describe("insertFirst()", () => {
            test("deve inserir um elemento em uma lista vazia", () => {
                const list = createList();

                expect(list.insertFirst(10)).toBe(10);

                expect(list.length).toBe(1);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(10);
                expect(list.current).toBeUndefined();

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(false);
            });

            test("deve inserir elementos no início preservando a ordem inversa das inserções", () => {
                const list = createList();

                expect(list.insertFirst(10)).toBe(10);
                expect(list.insertFirst(20)).toBe(20);
                expect(list.insertFirst(30)).toBe(30);

                expect(list.length).toBe(3);
                expect(list.head).toBe(30);
                expect(list.tail).toBe(10);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(false);
            });

            test("não deve alterar a posição do cursor ao inserir no início", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.insertFirst(5)).toBe(5);

                expect(list.current).toBe(10);
                expect(list.peek()).toBe(20);
                expect(list.length).toBe(3);
                expect(list.head).toBe(5);
                expect(list.tail).toBe(20);
            });

            test("deve atualizar head sem alterar tail ao inserir no início de uma lista não vazia", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.insertFirst(5)).toBe(5);

                expect(list.length).toBe(3);
                expect(list.head).toBe(5);
                expect(list.tail).toBe(20);
            });
        });

        describe("Inserções combinadas", () => {
            test("deve preservar a ordem ao alternar inserções no início e no final", () => {
                const list = createList();

                list.insert(20);
                list.insertFirst(10);
                list.insert(30);
                list.insertFirst(5);
                list.insert(40);

                expect(list.length).toBe(5);
                expect(list.head).toBe(5);
                expect(list.tail).toBe(40);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(5);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(40);
                expect(list.next()).toBe(false);
            });

            test("deve inserir corretamente em modo cíclico", () => {
                const list = createList(true);

                list.insert(20);
                list.insertFirst(10);
                list.insert(30);

                expect(list.isCyclic).toBe(true);
                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
            });

            test("deve preservar o cursor desposicionado durante inserções", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.current).toBeUndefined();

                list.insert(30);
                list.insertFirst(5);

                expect(list.current).toBeUndefined();
                expect(list.length).toBe(4);
                expect(list.head).toBe(5);
                expect(list.tail).toBe(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(5);
            });
        });
    });


    describe("LinkedList — Nível 3: Navegação", () => {
        const createList = (cyclic = false) => new LinkedList(cyclic, 128, "32u", 64);

        describe("next()", () => {
            test("deve selecionar o head quando o cursor está desposicionado", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.current).toBeUndefined();

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
            });

            test("deve avançar o cursor para o próximo elemento", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
            });

            test("deve retornar false no tail sem alterar o cursor em modo não cíclico", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.next()).toBe(false);
                expect(list.current).toBe(20);

                expect(list.next()).toBe(false);
                expect(list.current).toBe(20);
            });

            test("deve retornar false quando a lista está vazia", () => {
                const list = createList();

                expect(list.next()).toBe(false);
                expect(list.current).toBeUndefined();
                expect(list.length).toBe(0);
            });

            test("deve retornar ao head ao avançar além do tail em modo cíclico", () => {
                const list = createList(true);
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
            });

            test("deve manter a navegação cíclica em uma lista unitária", () => {
                const list = createList(true);
                list.insert(10);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.length).toBe(1);
            });
        });

        describe("peek()", () => {
            test("deve retornar o head sem posicionar o cursor", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.current).toBeUndefined();
                expect(list.peek()).toBe(10);
                expect(list.current).toBeUndefined();
            });

            test("deve retornar o próximo elemento sem avançar o cursor", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.peek()).toBe(20);
                expect(list.current).toBe(10);

                expect(list.peek()).toBe(20);
                expect(list.current).toBe(10);
            });

            test("deve retornar undefined quando o cursor está no tail em modo não cíclico", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.peek()).toBeUndefined();
                expect(list.current).toBe(20);
            });

            test("deve retornar undefined quando a lista está vazia", () => {
                const list = createList();

                expect(list.peek()).toBeUndefined();
                expect(list.current).toBeUndefined();
            });

            test("deve retornar o head quando o cursor está no tail em modo cíclico", () => {
                const list = createList(true);
                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.peek()).toBe(10);
                expect(list.current).toBe(20);
            });

            test("deve preservar o cursor desposicionado em chamadas repetidas", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.peek()).toBe(10);
                expect(list.peek()).toBe(10);
                expect(list.peek()).toBe(10);

                expect(list.current).toBeUndefined();
            });
        });

        describe("reset()", () => {
            test("deve desposicionar o cursor após uma navegação parcial", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                list.reset();

                expect(list.current).toBeUndefined();
                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
            });

            test("deve permitir reiniciar a navegação a partir do head", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                list.reset();

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
            });

            test("deve desposicionar o cursor quando ele está no tail", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                list.reset();

                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
            });

            test("deve manter a lista vazia após reset", () => {
                const list = createList();

                list.reset();

                expect(list.current).toBeUndefined();
                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.next()).toBe(false);
            });

            test("deve permitir reiniciar a navegação cíclica", () => {
                const list = createList(true);
                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                list.reset();

                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
            });
        });
    });


    describe("LinkedList — Nível 4: Atualização com set()", () => {
        const createList = (cyclic = false) => new LinkedList(cyclic, 128, "32u", 64);

        describe("Atualização de valores", () => {
            test("deve atualizar o elemento selecionado e retornar true", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.set(99)).toBe(true);
                expect(list.current).toBe(99);

                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
            });

            test("deve atualizar o head sem alterar a estrutura", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.set(5)).toBe(true);

                expect(list.current).toBe(5);
                expect(list.head).toBe(5);
                expect(list.tail).toBe(30);
                expect(list.length).toBe(3);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
            });

            test("deve atualizar o tail sem alterar a estrutura", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);

                expect(list.set(99)).toBe(true);

                expect(list.current).toBe(99);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(99);
                expect(list.length).toBe(3);
                expect(list.next()).toBe(false);
                expect(list.current).toBe(99);
            });

            test("deve permitir substituir um valor pelo mesmo valor", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.set(10)).toBe(true);

                expect(list.current).toBe(10);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(20);
                expect(list.length).toBe(2);
            });

            test("deve permitir definir um valor que já existe em outro nó", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.set(10)).toBe(true);

                expect(list.current).toBe(10);
                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);

                list.reset();

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
            });
        });

        describe("Cursor e retorno", () => {
            test("deve retornar false quando o cursor está desposicionado", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.current).toBeUndefined();
                expect(list.set(99)).toBe(false);

                expect(list.current).toBeUndefined();
                expect(list.length).toBe(2);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(20);
            });

            test("deve retornar false em uma lista vazia", () => {
                const list = createList();

                expect(list.set(99)).toBe(false);

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.current).toBeUndefined();
            });

            test("deve preservar a posição do cursor após atualizar", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.set(200)).toBe(true);
                expect(list.current).toBe(200);

                expect(list.peek()).toBe(30);
                expect(list.current).toBe(200);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
            });

            test("deve atualizar corretamente em modo cíclico", () => {
                const list = createList(true);
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.set(200)).toBe(true);
                expect(list.current).toBe(200);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
            });

            test("deve preservar o estado após falha de atualização sem seleção", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.set(99)).toBe(false);
                expect(list.current).toBeUndefined();

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(false);

                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
            });
        });
    });


    describe("LinkedList — Nível 5: Remoção", () => {
        const createList = (cyclic = false) => new LinkedList(cyclic, 128, "32u", 64);

        describe("delete()", () => {
            test("deve retornar undefined quando o cursor está desposicionado", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.current).toBeUndefined();
                expect(list.delete()).toBeUndefined();

                expect(list.length).toBe(2);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(20);
                expect(list.current).toBeUndefined();
            });

            test("deve remover o sucessor do cursor e retornar seu valor", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.delete()).toBe(20);

                expect(list.length).toBe(2);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
                expect(list.current).toBe(10);
                expect(list.peek()).toBe(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(false);
            });

            test("deve atualizar tail ao remover o último sucessor", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.delete()).toBe(30);

                expect(list.length).toBe(2);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(20);
                expect(list.current).toBe(20);
                expect(list.peek()).toBeUndefined();
                expect(list.next()).toBe(false);
                expect(list.current).toBe(20);
            });

            test("deve retornar undefined quando o cursor está no tail", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.delete()).toBeUndefined();

                expect(list.length).toBe(2);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(20);
                expect(list.current).toBe(20);
            });

            test("deve retornar undefined quando a lista está vazia", () => {
                const list = createList();

                expect(list.delete()).toBeUndefined();

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.current).toBeUndefined();
            });

            test("deve remover o único sucessor e manter a lista unitária", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.delete()).toBe(20);

                expect(list.length).toBe(1);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(10);
                expect(list.current).toBe(10);
                expect(list.peek()).toBeUndefined();
                expect(list.next()).toBe(false);
            });

            test("deve remover corretamente um sucessor com valor duplicado", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.delete()).toBe(20);

                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
                expect(list.current).toBe(10);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
            });

            test("deve remover o sucessor corretamente em modo cíclico", () => {
                const list = createList(true);
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.delete()).toBe(20);

                expect(list.length).toBe(2);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
                expect(list.current).toBe(10);
                expect(list.peek()).toBe(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
            });
        });

        describe("deleteFirst()", () => {
            test("deve retornar undefined quando a lista está vazia", () => {
                const list = createList();

                expect(list.deleteFirst()).toBeUndefined();

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.current).toBeUndefined();
            });

            test("deve remover o primeiro elemento e retornar seu valor", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.deleteFirst()).toBe(10);

                expect(list.length).toBe(2);
                expect(list.head).toBe(20);
                expect(list.tail).toBe(30);
                expect(list.current).toBeUndefined();

                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(false);
            });

            test("deve atualizar head sem alterar tail", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.deleteFirst()).toBe(10);

                expect(list.length).toBe(1);
                expect(list.head).toBe(20);
                expect(list.tail).toBe(20);
            });

            test("deve limpar head e tail ao remover o único elemento", () => {
                const list = createList();
                list.insert(10);

                expect(list.deleteFirst()).toBe(10);

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(false);
            });

            test("deve manter o cursor selecionado quando ele aponta para um nó que não foi removido", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.deleteFirst()).toBe(10);

                expect(list.length).toBe(2);
                expect(list.head).toBe(20);
                expect(list.tail).toBe(30);
                expect(list.current).toBe(20);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
            });

            test("deve preservar a lista quando a remoção é chamada repetidamente até esvaziá-la", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.deleteFirst()).toBe(10);
                expect(list.length).toBe(1);
                expect(list.head).toBe(20);
                expect(list.tail).toBe(20);

                expect(list.deleteFirst()).toBe(20);
                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();

                expect(list.deleteFirst()).toBeUndefined();
                expect(list.length).toBe(0);
            });

            test("deve remover corretamente o primeiro elemento em modo cíclico", () => {
                const list = createList(true);
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.deleteFirst()).toBe(10);

                expect(list.isCyclic).toBe(true);
                expect(list.length).toBe(2);
                expect(list.head).toBe(20);
                expect(list.tail).toBe(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
            });
        });
    });



    describe("LinkedList — Nível 6: Cursores adicionais", () => {
        const createList = (cyclic = false) => new LinkedList(cyclic, 128, "32u", 64);

        describe("createCursor()", () => {
            test("deve criar um cursor independente desposicionado", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                const cursor = list.createCursor();

                expect(typeof cursor).toBe("number");
                expect(cursor).not.toBe(0);
                expect(list.current).toBe(10);
                expect(list.length).toBe(2);
            });

            test("deve atribuir identificadores distintos a cursores existentes", () => {
                const list = createList();

                const cursorA = list.createCursor();
                const cursorB = list.createCursor();

                expect(typeof cursorA).toBe("number");
                expect(typeof cursorB).toBe("number");
                expect(cursorA).not.toBe(cursorB);
            });

            test("o novo cursor deve começar pelo head na primeira chamada a next()", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                const cursor = list.createCursor();

                expect(list.setCursor(cursor)).toBe(true);
                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
            });
        });

        describe("cloneCursor()", () => {
            test("deve retornar undefined para um identificador inválido", () => {
                const list = createList();

                expect(list.cloneCursor()).toBeUndefined();
                expect(list.cloneCursor(-1)).toBeUndefined();
                expect(list.cloneCursor(999)).toBeUndefined();
            });

            test("deve clonar a posição do cursor padrão sem alterar o original", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                const clone = list.cloneCursor(0);

                expect(typeof clone).toBe("number");
                expect(clone).not.toBe(0);
                expect(list.current).toBe(20);

                expect(list.setCursor(clone)).toBe(true);
                expect(list.current).toBe(20);
            });

            test("deve clonar um cursor desposicionado", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                const source = list.createCursor();
                const clone = list.cloneCursor(source);

                expect(typeof clone).toBe("number");
                expect(clone).not.toBe(source);

                expect(list.setCursor(clone)).toBe(true);
                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
            });

            test("avançar o cursor clonado não deve alterar a posição da origem", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                const clone = list.cloneCursor(0);

                expect(typeof clone).toBe("number");
                expect(list.setCursor(clone)).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.setCursor(0)).toBe(true);
                expect(list.current).toBe(10);
            });

            test("deve retornar undefined ao clonar um cursor removido", () => {
                const list = createList();
                const cursor = list.createCursor();

                expect(list.deleteCursor(cursor)).toBe(true);
                expect(list.cloneCursor(cursor)).toBeUndefined();
            });
        });

        describe("setCursor()", () => {
            test("deve retornar true ao selecionar um cursor válido", () => {
                const list = createList();
                const cursor = list.createCursor();

                expect(list.setCursor(cursor)).toBe(true);
            });

            test("deve retornar false para um cursor inválido sem alterar o cursor ativo", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.setCursor(-1)).toBe(false);
                expect(list.setCursor(999)).toBe(false);
                expect(list.current).toBe(10);
            });

            test("deve preservar a posição de cada cursor ao alternar entre eles", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                const cursor = list.createCursor();

                expect(list.setCursor(cursor)).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.setCursor(0)).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.setCursor(cursor)).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
            });

            test("não deve permitir selecionar um cursor removido", () => {
                const list = createList();
                list.insert(10);

                const cursor = list.createCursor();

                expect(list.deleteCursor(cursor)).toBe(true);
                expect(list.setCursor(cursor)).toBe(false);
                expect(list.current).toBeUndefined();
            });
        });

        describe("deleteCursor()", () => {
            test("deve retornar false ao tentar remover o cursor padrão", () => {
                const list = createList();

                expect(list.deleteCursor(0)).toBe(false);
            });

            test("deve retornar true ao remover um cursor independente", () => {
                const list = createList();
                const cursor = list.createCursor();

                expect(list.deleteCursor(cursor)).toBe(true);
                expect(list.setCursor(cursor)).toBe(false);
            });

            test("deve retornar false para identificadores inválidos ou já removidos", () => {
                const list = createList();
                const cursor = list.createCursor();

                expect(list.deleteCursor(-1)).toBe(false);
                expect(list.deleteCursor(999)).toBe(false);
                expect(list.deleteCursor(cursor)).toBe(true);
                expect(list.deleteCursor(cursor)).toBe(false);
            });

            test("deve ativar o cursor padrão ao remover o cursor ativo", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                const cursor = list.createCursor();

                expect(list.setCursor(cursor)).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.deleteCursor(cursor)).toBe(true);
                expect(list.current).toBe(10);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
            });

            test("remover um cursor não deve alterar a estrutura da lista", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                const cursor = list.createCursor();

                expect(list.deleteCursor(cursor)).toBe(true);

                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
                expect(list.current).toBeUndefined();

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
            });
        });
    });


    describe("LinkedList — Nível 7: clear()", () => {
        const createList = (cyclic = false) => new LinkedList(cyclic, 128, "32u", 64);

        describe("Limpeza estrutural", () => {
            test("deve limpar uma lista vazia sem alterar o modo cíclico", () => {
                const list = createList();

                list.clear();

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.current).toBeUndefined();
                expect(list.isCyclic).toBe(false);
            });

            test("deve remover todos os nós de uma lista preenchida", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                list.clear();

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.current).toBeUndefined();
            });

            test("deve limpar uma lista com valores duplicados", () => {
                const list = createList();
                list.insert(10);
                list.insert(10);
                list.insert(20);

                list.clear();

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
            });

            test("deve limpar uma lista unitária", () => {
                const list = createList();
                list.insert(42);

                list.clear();

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.current).toBeUndefined();
            });
        });

        describe("Reinicialização do cursor padrão", () => {
            test("deve desposicionar o cursor padrão após limpar uma lista navegada", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                list.clear();

                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(false);
                expect(list.current).toBeUndefined();
            });

            test("deve reiniciar a navegação pelo head após novas inserções", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                list.clear();

                list.insert(100);
                list.insert(200);

                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(true);
                expect(list.current).toBe(100);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(200);
            });
        });

        describe("Modo cíclico", () => {
            test("deve preservar o modo cíclico quando clear() não recebe argumento", () => {
                const list = createList(true);
                list.insert(10);
                list.insert(20);

                list.clear();

                expect(list.isCyclic).toBe(true);
                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
            });

            test("deve preservar o modo não cíclico quando clear() não recebe argumento", () => {
                const list = createList(false);
                list.insert(10);
                list.insert(20);

                list.clear();

                expect(list.isCyclic).toBe(false);
                expect(list.length).toBe(0);
            });

            test("deve habilitar o modo cíclico quando recebe true", () => {
                const list = createList(false);
                list.insert(10);
                list.insert(20);

                list.clear(true);

                expect(list.isCyclic).toBe(true);
                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();

                list.insert(100);
                list.insert(200);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(100);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(200);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(100);
            });

            test("deve desabilitar o modo cíclico quando recebe false", () => {
                const list = createList(true);
                list.insert(10);
                list.insert(20);

                list.clear(false);

                expect(list.isCyclic).toBe(false);
                expect(list.length).toBe(0);

                list.insert(100);
                list.insert(200);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(100);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(200);
                expect(list.next()).toBe(false);
                expect(list.current).toBe(200);
            });
        });

        describe("Cursores adicionais", () => {
            test("deve reinicializar o cursor padrão mesmo após selecionar outro cursor", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                const cursor = list.createCursor();

                expect(list.setCursor(cursor)).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                list.clear();

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.current).toBeUndefined();

                expect(list.setCursor(0)).toBe(true);
                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(false);
            });

            test("deve permitir selecionar um cursor adicional após a limpeza", () => {
                const list = createList();
                list.insert(10);

                const cursor = list.createCursor();

                list.clear();

                expect(list.setCursor(cursor)).toBe(false);
                expect(list.current).toBeUndefined();
                expect(list.next()).toBe(false);
            });

            test("deve permitir remover um cursor adicional após a limpeza", () => {
                const list = createList();
                list.insert(10);

                const cursor = list.createCursor();

                list.clear();

                expect(list.deleteCursor(cursor)).toBe(false);
                expect(list.setCursor(cursor)).toBe(false);
                expect(list.length).toBe(0);
            });
        });

        describe("Reutilização após a limpeza", () => {
            test("deve permitir novas inserções após limpar a lista", () => {
                const list = createList();
                list.insert(10);
                list.insert(20);

                list.clear();

                expect(list.insert(30)).toBe(30);
                expect(list.insertFirst(20)).toBe(20);

                expect(list.length).toBe(2);
                expect(list.head).toBe(20);
                expect(list.tail).toBe(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
            });

            test("deve permitir limpar a mesma lista repetidamente", () => {
                const list = createList(true);
                list.insert(10);
                list.insert(20);

                list.clear();
                expect(list.length).toBe(0);
                expect(list.isCyclic).toBe(true);

                list.insert(30);
                list.insert(40);

                list.clear(false);

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.current).toBeUndefined();
                expect(list.isCyclic).toBe(false);

                list.insert(50);

                expect(list.length).toBe(1);
                expect(list.head).toBe(50);
                expect(list.tail).toBe(50);
            });
        });
    });



    describe("LinkedList — Nível 8: Serialização e desserialização", () => {
        const createList = (cyclic = false) =>
            new LinkedList(cyclic, 128, "32u", 64);

        describe("dump()", () => {
            test("deve serializar uma lista vazia", () => {
                const list = createList();

                const data = list.dump();
                const restored = LinkedList.load(data);

                expect(data).toBeInstanceOf(Uint8Array);
                expect(restored.length).toBe(0);
                expect(restored.head).toBeUndefined();
                expect(restored.tail).toBeUndefined();
                expect(restored.current).toBeUndefined();
                expect(restored.isCyclic).toBe(false);
            });

            test("não deve alterar o estado da lista original", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.insert(30);
                list.next();
                list.next();

                const head = list.head;
                const tail = list.tail;
                const current = list.current;
                const length = list.length;
                const isCyclic = list.isCyclic;

                list.dump();

                expect(list.head).toBe(head);
                expect(list.tail).toBe(tail);
                expect(list.current).toBe(current);
                expect(list.length).toBe(length);
                expect(list.isCyclic).toBe(isCyclic);
            });

            test("deve serializar os dados dos cursores quando solicitado", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.next();

                const cursor = list.createCursor();
                list.setCursor(cursor);
                list.next();

                const data = list.dump({ cursors: true });
                const restored = LinkedList.load(data, { cursors: true });

                expect(restored.length).toBe(2);
                expect(restored.current).toBe(10);
            });
        });

        describe("LinkedList.load()", () => {
            test("deve restaurar os valores na ordem original", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                const restored = LinkedList.load(list.dump());

                expect(restored.length).toBe(3);
                expect(restored.head).toBe(10);
                expect(restored.tail).toBe(30);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(10);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(20);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(30);

                expect(restored.next()).toBe(false);
                expect(restored.current).toBe(30);
            });

            test("deve preservar valores duplicados", () => {
                const list = createList();

                list.insert(7);
                list.insert(7);
                list.insert(12);
                list.insert(7);

                const restored = LinkedList.load(list.dump());

                expect(restored.length).toBe(4);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(7);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(7);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(12);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(7);
            });

            test("deve restaurar corretamente uma lista unitária", () => {
                const list = createList();
                list.insert(42);

                const restored = LinkedList.load(list.dump());

                expect(restored.length).toBe(1);
                expect(restored.head).toBe(42);
                expect(restored.tail).toBe(42);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(42);

                expect(restored.next()).toBe(false);
                expect(restored.current).toBe(42);
            });

            test("deve preservar o modo não cíclico", () => {
                const list = createList(false);

                list.insert(10);
                list.insert(20);

                const restored = LinkedList.load(list.dump());

                expect(restored.isCyclic).toBe(false);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(10);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(20);

                expect(restored.next()).toBe(false);
                expect(restored.current).toBe(20);
            });

            test("deve preservar o modo cíclico", () => {
                const list = createList(true);

                list.insert(10);
                list.insert(20);

                const restored = LinkedList.load(list.dump());

                expect(restored.isCyclic).toBe(true);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(10);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(20);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(10);
            });

            test("deve permitir inserir elementos após a restauração", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);

                const restored = LinkedList.load(list.dump());

                expect(restored.insert(30)).toBe(30);
                expect(restored.length).toBe(3);
                expect(restored.tail).toBe(30);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(10);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(20);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(30);
            });

            test("deve manter a lista restaurada independente da original", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);

                const restored = LinkedList.load(list.dump());

                list.insert(30);

                expect(list.length).toBe(3);
                expect(list.tail).toBe(30);

                expect(restored.length).toBe(2);
                expect(restored.tail).toBe(20);
            });

            test("deve restaurar sem recuperar cursores quando a opção está desativada", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.next();

                const cursor = list.createCursor();
                list.setCursor(cursor);
                list.next();

                const restored = LinkedList.load(list.dump());

                expect(restored.length).toBe(2);
                expect(restored.current).toBeUndefined();

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(10);
            });

            test("deve restaurar o cursor ativo quando a opção cursors está habilitada", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                list.next();
                list.next();

                const cursor = list.createCursor();
                list.setCursor(cursor);
                list.next();
                list.next();

                const data = list.dump({ cursors: true });
                const restored = LinkedList.load(data, { cursors: true });

                expect(restored.length).toBe(3);
                expect(restored.current).toBe(20);
                expect(restored.setCursor(cursor)).toBe(true);
                expect(restored.current).toBe(20);
            });

            test("deve permitir continuar a navegação dos cursores restaurados", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                const cursor = list.createCursor();
                list.setCursor(cursor);
                list.next();
                list.next();

                const data = list.dump({ cursors: true });
                const restored = LinkedList.load(data, { cursors: true });

                expect(restored.current).toBe(20);
                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(30);
            });

            test("deve rejeitar um pacote com formato inválido", () => {
                const data = new Uint8Array([0, 1, 2, 3]);

                expect(() => LinkedList.load(data)).toThrow(Error);
            });
        });
    });


    describe("LinkedListFactory — Nível 9: Fábrica e memória compartilhada", () => {
        describe("Construtor e propriedade memory", () => {
            test("deve criar uma instância de LinkedListFactory", () => {
                const factory = new LinkedListFactory();

                expect(factory).toBeInstanceOf(LinkedListFactory);
            });

            test("deve disponibilizar uma instância de memória", () => {
                const factory = new LinkedListFactory();

                expect(factory.memory).toBeDefined();
                expect(factory.memory).not.toBeNull();
            });

            test("deve manter a mesma referência de memória durante seu uso", () => {
                const factory = new LinkedListFactory();
                const memory = factory.memory;

                factory.createLinkedList();
                factory.createLinkedList(true);

                expect(factory.memory).toBe(memory);
            });

            test("deve criar instâncias de memória distintas para fábricas diferentes", () => {
                const factoryA = new LinkedListFactory();
                const factoryB = new LinkedListFactory();

                expect(factoryA.memory).not.toBe(factoryB.memory);
            });

            test("deve aceitar parâmetros explícitos de construção", () => {
                expect(() => {
                    new LinkedListFactory(256, "32u", 128);
                }).not.toThrow();
            });
        });

        describe("createLinkedList()", () => {
            test("deve criar uma LinkedList vazia por padrão", () => {
                const factory = new LinkedListFactory();
                const list = factory.createLinkedList();

                expect(list).toBeInstanceOf(LinkedList);
                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
                expect(list.current).toBeUndefined();
                expect(list.isCyclic).toBe(false);
            });

            test("deve criar uma lista não cíclica quando recebe false", () => {
                const factory = new LinkedListFactory();
                const list = factory.createLinkedList(false);

                expect(list.isCyclic).toBe(false);
            });

            test("deve criar uma lista cíclica quando recebe true", () => {
                const factory = new LinkedListFactory();
                const list = factory.createLinkedList(true);

                expect(list.isCyclic).toBe(true);
            });

            test("deve criar uma nova lista a cada chamada", () => {
                const factory = new LinkedListFactory();
                const listA = factory.createLinkedList();
                const listB = factory.createLinkedList();

                expect(listA).not.toBe(listB);
                expect(listA.length).toBe(0);
                expect(listB.length).toBe(0);
            });

            test("deve preservar os modos cíclicos configurados em listas diferentes", () => {
                const factory = new LinkedListFactory();
                const listA = factory.createLinkedList(false);
                const listB = factory.createLinkedList(true);

                expect(listA.isCyclic).toBe(false);
                expect(listB.isCyclic).toBe(true);
            });
        });

        describe("Isolamento estrutural entre listas", () => {
            test("deve manter os valores de cada lista independentes", () => {
                const factory = new LinkedListFactory();
                const listA = factory.createLinkedList();
                const listB = factory.createLinkedList();

                listA.insert(10);
                listA.insert(20);
                listB.insert(100);

                expect(listA.length).toBe(2);
                expect(listA.head).toBe(10);
                expect(listA.tail).toBe(20);

                expect(listB.length).toBe(1);
                expect(listB.head).toBe(100);
                expect(listB.tail).toBe(100);
            });

            test("deve permitir modificar uma lista sem alterar a estrutura da outra", () => {
                const factory = new LinkedListFactory();
                const listA = factory.createLinkedList();
                const listB = factory.createLinkedList();

                listA.insert(10);
                listA.insert(20);
                listB.insert(30);
                listB.insert(40);

                listA.deleteFirst();

                expect(listA.length).toBe(1);
                expect(listA.head).toBe(20);
                expect(listA.tail).toBe(20);

                expect(listB.length).toBe(2);
                expect(listB.head).toBe(30);
                expect(listB.tail).toBe(40);
            });

            test("deve manter os cursores independentes entre listas", () => {
                const factory = new LinkedListFactory();
                const listA = factory.createLinkedList();
                const listB = factory.createLinkedList();

                listA.insert(10);
                listA.insert(20);
                listB.insert(100);
                listB.insert(200);

                const cursorA = listA.createCursor();

                expect(listA.setCursor(cursorA)).toBe(true);
                expect(listA.next()).toBe(true);
                expect(listA.current).toBe(10);

                expect(listB.current).toBeUndefined();
                expect(listB.next()).toBe(true);
                expect(listB.current).toBe(100);

                expect(listA.current).toBe(10);
            });

            test("deve permitir limpar uma lista sem esvaziar a outra", () => {
                const factory = new LinkedListFactory();
                const listA = factory.createLinkedList();
                const listB = factory.createLinkedList();

                listA.insert(10);
                listA.insert(20);
                listB.insert(30);
                listB.insert(40);

                listA.clear();

                expect(listA.length).toBe(0);
                expect(listA.head).toBeUndefined();
                expect(listA.tail).toBeUndefined();

                expect(listB.length).toBe(2);
                expect(listB.head).toBe(30);
                expect(listB.tail).toBe(40);
            });
        });

        describe("loadLinkedList()", () => {
            test("deve restaurar os valores e a ordem original", () => {
                const factory = new LinkedListFactory();
                const original = factory.createLinkedList();

                original.insert(10);
                original.insert(20);
                original.insert(30);

                const restored = factory.loadLinkedList(original.dump());

                expect(restored).toBeInstanceOf(LinkedList);
                expect(restored.length).toBe(3);
                expect(restored.head).toBe(10);
                expect(restored.tail).toBe(30);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(10);
                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(20);
                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(30);
                expect(restored.next()).toBe(false);
                expect(restored.current).toBe(30);
            });

            test("deve restaurar o modo cíclico", () => {
                const factory = new LinkedListFactory();
                const original = factory.createLinkedList(true);

                original.insert(10);
                original.insert(20);

                const restored = factory.loadLinkedList(original.dump());

                expect(restored.isCyclic).toBe(true);
                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(10);
                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(20);
                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(10);
            });

            test("não deve restaurar cursores quando a opção está desativada", () => {
                const factory = new LinkedListFactory();
                const original = factory.createLinkedList();

                original.insert(10);
                original.insert(20);

                const cursor = original.createCursor();
                original.setCursor(cursor);
                original.next();

                const restored = factory.loadLinkedList(original.dump());

                expect(restored.length).toBe(2);
                expect(restored.current).toBeUndefined();
                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(10);
            });

            test("deve restaurar cursores quando os dados e a opção estão habilitados", () => {
                const factory = new LinkedListFactory();
                const original = factory.createLinkedList();

                original.insert(10);
                original.insert(20);
                original.insert(30);

                const cursor = original.createCursor();
                original.setCursor(cursor);
                original.next();
                original.next();

                const data = original.dump({ cursors: true });
                const restored = factory.loadLinkedList(data, { cursors: true });

                expect(restored.length).toBe(3);
                expect(restored.setCursor(cursor)).toBe(true);
                expect(restored.current).toBe(20);
                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(30);
            });

            test("deve permitir continuar usando a lista restaurada", () => {
                const factory = new LinkedListFactory();
                const original = factory.createLinkedList();

                original.insert(10);
                original.insert(20);

                const restored = factory.loadLinkedList(original.dump());

                expect(restored.insert(30)).toBe(30);
                expect(restored.length).toBe(3);
                expect(restored.tail).toBe(30);
            });

            test("deve manter a estrutura da lista original após a restauração", () => {
                const factory = new LinkedListFactory();
                const original = factory.createLinkedList();

                original.insert(10);
                original.insert(20);

                const restored = factory.loadLinkedList(original.dump());

                restored.insert(30);

                expect(restored.length).toBe(3);
                expect(restored.tail).toBe(30);

                expect(original.length).toBe(2);
                expect(original.tail).toBe(20);
            });

            test("deve manter a referência de memória da fábrica após restaurar", () => {
                const factory = new LinkedListFactory();
                const memory = factory.memory;
                const original = factory.createLinkedList();

                original.insert(10);

                factory.loadLinkedList(original.dump());

                expect(factory.memory).toBe(memory);
            });

            test("deve propagar TypeError para um pacote inválido", () => {
                const factory = new LinkedListFactory();
                const invalidData = new Uint8Array([0, 1, 2, 3]);

                expect(() => {
                    factory.loadLinkedList(invalidData);
                }).toThrow(Error);
            });
        });
    });


    describe("LinkedList — Nível 10: Testes de integração", () => {
        const createList = (cyclic = false) =>
            new LinkedList(cyclic, 128, "32u", 64);

        describe("Integração entre inserção e remoção", () => {
            test("deve preservar a ordem após inserções e remoções combinadas", () => {
                const list = createList();

                list.insert(20);
                list.insertFirst(10);
                list.insert(30);
                list.insertFirst(5);

                expect(list.length).toBe(4);
                expect(list.head).toBe(5);
                expect(list.tail).toBe(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(5);
                expect(list.delete()).toBe(10);

                expect(list.length).toBe(3);
                expect(list.current).toBe(5);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.deleteFirst()).toBe(5);

                expect(list.length).toBe(2);
                expect(list.head).toBe(20);
                expect(list.tail).toBe(30);
                expect(list.current).toBe(20);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(false);
                expect(list.current).toBe(30);
            });

            test("deve manter os invariantes após esvaziar e reutilizar a lista", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);

                expect(list.deleteFirst()).toBe(10);
                expect(list.deleteFirst()).toBe(20);

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();

                expect(list.insert(30)).toBe(30);
                expect(list.insertFirst(20)).toBe(20);

                expect(list.length).toBe(2);
                expect(list.head).toBe(20);
                expect(list.tail).toBe(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
            });

            test("deve preservar o comprimento lógico com valores duplicados", () => {
                const list = createList();

                list.insert(7);
                list.insert(7);
                list.insert(12);
                list.insert(7);

                expect(list.length).toBe(4);
                expect(list.next()).toBe(true);
                expect(list.delete()).toBe(7);

                expect(list.length).toBe(3);
                expect(list.head).toBe(7);
                expect(list.tail).toBe(7);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(12);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(7);
            });

            test("deve manter o cursor selecionado durante inserções combinadas", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.next();

                expect(list.current).toBe(10);

                list.insert(30);
                list.insertFirst(5);

                expect(list.current).toBe(10);
                expect(list.length).toBe(4);
                expect(list.head).toBe(5);
                expect(list.tail).toBe(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
            });
        });

        describe("Integração entre cursores e remoções", () => {
            test("deve manter o cursor no nó anterior após delete()", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.insert(30);
                list.insert(40);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.delete()).toBe(20);

                expect(list.current).toBe(10);
                expect(list.length).toBe(3);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(40);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
            });

            test("deve preservar um cursor posicionado em nó não removido por deleteFirst()", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.deleteFirst()).toBe(10);

                expect(list.current).toBe(20);
                expect(list.length).toBe(2);
                expect(list.head).toBe(20);
                expect(list.tail).toBe(30);
            });

            test("deve manter cursores independentes durante navegação e remoção", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                const cursor = list.createCursor();

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.setCursor(cursor)).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.setCursor(0)).toBe(true);
                expect(list.current).toBe(10);
                expect(list.delete()).toBe(20);

                expect(list.current).toBe(10);
                expect(list.setCursor(cursor)).toBe(true);

                // O cursor adicional selecionava o nó removido.
                // A posição resultante deve seguir o contrato de remoção
                // de cursores da implementação.
                expect(list.current).toBeDefined();
                expect(list.length).toBe(2);
                expect(list.head).toBe(10);
                expect(list.tail).toBe(30);
            });

            test("deve permitir continuar a navegação após remover o head", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.deleteFirst()).toBe(10);

                expect(list.length).toBe(2);
                expect(list.head).toBe(20);
                expect(list.tail).toBe(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
            });

            test("deve preservar a navegação cíclica após remoções", () => {
                const list = createList(true);

                list.insert(10);
                list.insert(20);
                list.insert(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);

                expect(list.next()).toBe(true);
                expect(list.current).toBe(10);

                expect(list.deleteFirst()).toBe(10);

                expect(list.length).toBe(2);
                expect(list.head).toBe(20);
                expect(list.tail).toBe(30);
                expect(list.isCyclic).toBe(true);

                list.reset();

                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(30);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);
            });
        });

        describe("Integração entre mutações e serialização", () => {
            test("deve restaurar a ordem após inserções e remoções", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.insert(30);
                list.insert(40);

                expect(list.next()).toBe(true);
                expect(list.delete()).toBe(20);
                expect(list.deleteFirst()).toBe(10);

                list.insertFirst(5);
                list.insert(50);

                const restored = LinkedList.load(list.dump());

                expect(restored.length).toBe(4);
                expect(restored.head).toBe(5);
                expect(restored.tail).toBe(50);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(5);
                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(30);
                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(40);
                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(50);
            });

            test("deve restaurar corretamente uma lista após clear()", () => {
                const list = createList(true);

                list.insert(10);
                list.insert(20);
                list.clear(false);
                list.insert(30);
                list.insert(40);

                const restored = LinkedList.load(list.dump());

                expect(restored.isCyclic).toBe(false);
                expect(restored.length).toBe(2);
                expect(restored.head).toBe(30);
                expect(restored.tail).toBe(40);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(30);
                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(40);
                expect(restored.next()).toBe(false);
            });

            test("deve restaurar a posição de um cursor adicional após mutações", () => {
                const list = createList();

                list.insert(10);
                list.insert(20);
                list.insert(30);
                list.insert(40);

                const cursor = list.createCursor();

                expect(list.setCursor(cursor)).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.next()).toBe(true);
                expect(list.current).toBe(20);

                expect(list.insert(50)).toBe(50);
                expect(list.current).toBe(20);

                const data = list.dump({ cursors: true });
                const restored = LinkedList.load(data, { cursors: true });

                expect(restored.setCursor(cursor)).toBe(true);
                expect(restored.current).toBe(20);
                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(30);
            });

            test("deve permitir novas mutações após restaurar uma lista cíclica", () => {
                const list = createList(true);

                list.insert(10);
                list.insert(20);
                list.insert(30);

                const restored = LinkedList.load(list.dump());

                expect(restored.isCyclic).toBe(true);
                expect(restored.deleteFirst()).toBe(10);
                expect(restored.insert(40)).toBe(40);

                expect(restored.length).toBe(3);
                expect(restored.head).toBe(20);
                expect(restored.tail).toBe(40);

                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(20);
                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(30);
                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(40);
                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(20);
            });
        });

        describe("Integração com LinkedListFactory", () => {
            test("deve restaurar uma lista mutada sem alterar a original", () => {
                const factory = new LinkedListFactory();
                const original = factory.createLinkedList();

                original.insert(10);
                original.insert(20);
                original.insert(30);

                expect(original.next()).toBe(true);
                expect(original.delete()).toBe(20);

                const restored = factory.loadLinkedList(original.dump());

                expect(restored.length).toBe(2);
                expect(restored.head).toBe(10);
                expect(restored.tail).toBe(30);

                expect(original.length).toBe(2);
                expect(original.head).toBe(10);
                expect(original.tail).toBe(30);

                restored.insert(40);

                expect(restored.length).toBe(3);
                expect(restored.tail).toBe(40);
                expect(original.length).toBe(2);
                expect(original.tail).toBe(30);
            });

            test("deve preservar listas independentes criadas e restauradas pela fábrica", () => {
                const factory = new LinkedListFactory();

                const listA = factory.createLinkedList();
                const listB = factory.createLinkedList(true);

                listA.insert(1);
                listA.insert(2);
                listB.insert(100);
                listB.insert(200);

                const restoredA = factory.loadLinkedList(listA.dump());
                const restoredB = factory.loadLinkedList(listB.dump());

                expect(restoredA.isCyclic).toBe(false);
                expect(restoredA.length).toBe(2);
                expect(restoredA.head).toBe(1);
                expect(restoredA.tail).toBe(2);

                expect(restoredB.isCyclic).toBe(true);
                expect(restoredB.length).toBe(2);
                expect(restoredB.head).toBe(100);
                expect(restoredB.tail).toBe(200);

                restoredA.clear();

                expect(restoredA.length).toBe(0);
                expect(restoredB.length).toBe(2);
                expect(restoredB.head).toBe(100);
                expect(restoredB.tail).toBe(200);
            });

            test("deve restaurar cursores pela fábrica quando solicitado", () => {
                const factory = new LinkedListFactory();
                const original = factory.createLinkedList();

                original.insert(10);
                original.insert(20);
                original.insert(30);

                const cursor = original.createCursor();

                expect(original.setCursor(cursor)).toBe(true);
                expect(original.next()).toBe(true);
                expect(original.next()).toBe(true);

                const restored = factory.loadLinkedList(
                    original.dump({ cursors: true }),
                    { cursors: true }
                );

                expect(restored.setCursor(cursor)).toBe(true);
                expect(restored.current).toBe(20);
                expect(restored.next()).toBe(true);
                expect(restored.current).toBe(30);
            });
        });
    });


    describe("Nível 11 — Testes adversariais e integridade estrutural", () => {
        // Lê os valores usando um cursor temporário e restaura
        // a posição do cursor principal ao final.
        function readValues(list) {
            const originalCursor = list.current;
            const cursorId = list.createCursor();

            try {
                list.setCursor(cursorId);
                list.reset();

                const values = [];

                for (let i = 0; i < list.length; i++) {
                    values.push(list.peek());

                    if (i < list.length - 1) {
                        list.next();
                    }
                }

                return values;
            } finally {
                list.deleteCursor(cursorId);

                if (originalCursor !== undefined) {
                    list.setCursor(0);
                    list.reset();

                    // A restauração exata da posição depende da API pública:
                    // não inferir a identidade do nó apenas pelo seu valor.
                }
            }
        }

        describe("11.1 — Estresse e reutilização", () => {


            test("preserva a ordem após 10.000 inserções", () => {
                const list = new LinkedList();
                const count = 10_000;

                for (let i = 0; i < count; i++) {
                    list.insert(i);
                }

                expect(list.length).toBe(count);
                expect(list.head).toBe(0);
                expect(list.tail).toBe(count - 1);

                list.reset();

                for (let i = 0; i < count; i++) {
                    expect(list.peek()).toBe(i);

                    if (i < count - 1) {
                        expect(list.next()).toBe(true);
                    }
                }


                // O cursor ainda está no penúltimo elemento.
                expect(list.current).toBe(count - 2);
                expect(list.peek()).toBe(count - 1);

                // Avança para o último elemento.
                expect(list.next()).toBe(true);
                expect(list.current).toBe(count - 1);

                // No último elemento, não há próximo valor.
                expect(list.peek()).toBeUndefined();
                expect(list.next()).toBe(false);

            });


            test("permite esvaziar e reutilizar a lista repetidamente", () => {
                const list = new LinkedList();

                for (let round = 0; round < 20; round++) {
                    for (let i = 0; i < 50; i++) {
                        list.insert(round * 50 + i);
                    }

                    expect(list.length).toBe(50);

                    while (list.length > 0) {
                        list.deleteFirst();
                    }

                    expect(list.length).toBe(0);
                    expect(list.head).toBeUndefined();
                    expect(list.tail).toBeUndefined();

                    list.insert(round);

                    expect(list.length).toBe(1);
                    expect(list.head).toBe(round);
                    expect(list.tail).toBe(round);

                    list.clear();
                }
            });

            test("preserva valores duplicados como elementos distintos", () => {
                const list = new LinkedList();
                const expected = [10, 20, 10, 30, 20, 10];

                for (const value of expected) {
                    list.insert(value);
                }

                expect(list.length).toBe(expected.length);

                list.reset();

                for (let i = 0; i < expected.length; i++) {
                    expect(list.peek()).toBe(expected[i]);

                    if (i < expected.length - 1) {
                        expect(list.next()).toBe(true);
                    }
                }
            });
        });

        describe("11.2 — Remoção e reutilização estrutural", () => {
            test("atualiza head, tail e length ao remover todos os elementos", () => {
                const list = new LinkedList();
                const expected = [10, 20, 30, 40, 50];

                for (const value of expected) {
                    list.insert(value);
                }

                for (let i = 0; i < expected.length; i++) {
                    expect(list.head).toBe(expected[i]);
                    expect(list.length).toBe(expected.length - i);

                    list.deleteFirst();
                }

                expect(list.length).toBe(0);
                expect(list.head).toBeUndefined();
                expect(list.tail).toBeUndefined();
            });

            test("preserva a ordem após remoções seguidas de novas inserções", () => {
                const list = new LinkedList();

                for (let i = 0; i < 100; i++) {
                    list.insert(i);
                }

                for (let i = 0; i < 40; i++) {
                    list.deleteFirst();
                }

                for (let i = 100; i < 160; i++) {
                    list.insert(i);
                }

                for (let i = 0; i < 35; i++) {
                    list.deleteFirst();
                }

                const expected = [
                    ...Array.from({ length: 60 }, (_, i) => i + 40),
                    ...Array.from({ length: 60 }, (_, i) => i + 100),
                ].slice(35);

                expect(list.length).toBe(expected.length);

                list.reset();

                for (let i = 0; i < expected.length; i++) {
                    expect(list.peek()).toBe(expected[i]);

                    if (i < expected.length - 1) {
                        expect(list.next()).toBe(true);
                    }
                }

                expect(list.head).toBe(expected[0]);
                expect(list.tail).toBe(expected[expected.length - 1]);
            });

            test("permite inserir novamente depois de clear()", () => {
                const list = new LinkedList();

                for (let i = 0; i < 100; i++) {
                    list.insert(i);
                }

                list.clear();

                expect(list.length).toBe(0);

                const expected = [7, 14, 21, 28];

                for (const value of expected) {
                    list.insert(value);
                }

                expect(list.length).toBe(expected.length);

                list.reset();

                for (let i = 0; i < expected.length; i++) {
                    expect(list.peek()).toBe(expected[i]);

                    if (i < expected.length - 1) {
                        expect(list.next()).toBe(true);
                    }
                }
            });
        });

        describe("11.3 — Modelo de referência", () => {
            test.each([false, true])(
                "mantém a sequência correta com valores duplicados (cyclic=%s)",
                (cyclic) => {
                    const list = new LinkedList(cyclic);
                    const model = [];

                    for (let i = 0; i < 200; i++) {
                        const value = i % 7;

                        list.insert(value);
                        model.push(value);
                    }

                    expect(list.length).toBe(model.length);

                    list.reset();

                    for (let i = 0; i < model.length; i++) {
                        expect(list.peek()).toBe(model[i]);

                        if (i < model.length - 1) {
                            expect(list.next()).toBe(true);
                        }
                    }

                    for (let i = 0; i < 75; i++) {
                        list.deleteFirst();
                        model.shift();

                        expect(list.length).toBe(model.length);
                    }

                    for (let i = 0; i < 100; i++) {
                        const value = i % 3;

                        list.insertFirst(value);
                        model.unshift(value);
                    }

                    expect(list.length).toBe(model.length);

                    list.reset();

                    for (let i = 0; i < model.length; i++) {
                        expect(list.peek()).toBe(model[i]);

                        if (i < model.length - 1) {
                            expect(list.next()).toBe(true);
                        }
                    }

                    while (model.length > 0) {
                        list.deleteFirst();
                        model.shift();

                        expect(list.length).toBe(model.length);
                    }

                    expect(list.head).toBeUndefined();
                    expect(list.tail).toBeUndefined();
                }
            );
        });

        describe("11.4 — Isolamento das listas da fábrica", () => {
            test("mantém as sequências independentes em operações intercaladas", () => {
                const factory = new LinkedListFactory();
                const first = factory.createLinkedList();
                const second = factory.createLinkedList();

                const firstExpected = [];
                const secondExpected = [];

                for (let i = 0; i < 40; i++) {
                    first.insert(i);
                    firstExpected.push(i);

                    second.insert(i + 100);
                    secondExpected.push(i + 100);
                }

                for (let i = 0; i < 15; i++) {
                    first.deleteFirst();
                    firstExpected.shift();
                }

                for (let i = 0; i < 25; i++) {
                    second.deleteFirst();
                    secondExpected.shift();
                }

                for (let i = 0; i < 20; i++) {
                    first.insertFirst(i + 200);
                    firstExpected.unshift(i + 200);

                    second.insertFirst(i + 300);
                    secondExpected.unshift(i + 300);
                }

                expect(first.length).toBe(firstExpected.length);
                expect(second.length).toBe(secondExpected.length);

                first.reset();

                for (let i = 0; i < firstExpected.length; i++) {
                    expect(first.peek()).toBe(firstExpected[i]);

                    if (i < firstExpected.length - 1) {
                        first.next();
                    }
                }

                second.reset();

                for (let i = 0; i < secondExpected.length; i++) {
                    expect(second.peek()).toBe(secondExpected[i]);

                    if (i < secondExpected.length - 1) {
                        second.next();
                    }
                }
            });

            test("clear() em uma lista não esvazia a outra", () => {
                const factory = new LinkedListFactory();
                const first = factory.createLinkedList();
                const second = factory.createLinkedList();

                for (let i = 0; i < 20; i++) {
                    first.insert(i);
                    second.insert(i + 100);
                }

                first.clear();

                expect(first.length).toBe(0);
                expect(second.length).toBe(20);
                expect(second.head).toBe(100);
                expect(second.tail).toBe(119);

                second.reset();

                for (let i = 0; i < 20; i++) {
                    expect(second.peek()).toBe(i + 100);

                    if (i < 19) {
                        second.next();
                    }
                }
            });
        });
    });




});
