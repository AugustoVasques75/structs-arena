import Balloc from "balloc";
import { AVLTree } from '../src/index.js';

describe('AVLTree', () => {
    let tree;

    beforeEach(() => {
        const memory = new Balloc(65535, "32u");
        tree = new AVLTree(memory, 1024);

    });

    describe('inserção e busca', () => {
        it('insere e recupera um único elemento', () => {
            expect(tree.insert(10, 100)).toBe(true);
            expect(tree.length).toBe(1);
            expect(tree.has(10)).toBe(true);
            expect(tree.get(10)).toBe(100);
            expect(tree.has(20)).toBe(false);
        });

        it('atualiza o valor de uma chave existente sem duplicá-la', () => {
            expect(tree.insert(10, 100)).toBe(true);
            expect(tree.insert(10, 200)).toBe(false);

            expect(tree.length).toBe(1);
            expect(tree.get(10)).toBe(200);
        });

        it('mantém a ordenação após inserções crescentes', () => {
            for (let i = 1; i <= 1000; i++) {
                tree.insert(i, i * 10);
            }

            expect(tree.length).toBe(1000);

            for (let i = 1; i <= 1000; i++) {
                expect(tree.has(i)).toBe(true);
                expect(tree.get(i)).toBe(i * 10);
            }

        });

        it('mantém a ordenação após inserções decrescentes', () => {
            for (let i = 1000; i >= 1; i--) {
                tree.insert(i, i * 10);
            }

            expect(tree.length).toBe(1000);

            for (let i = 1; i <= 1000; i++) {
                expect(tree.get(i)).toBe(i * 10);
            }

        });

        it('trata chaves e valores como uint32', () => {
            tree.insert(0xFFFFFFFF, 0xFFFFFFFE);
            tree.insert(0, 1);
            tree.insert(0x80000000, 0x80000001);

            expect(tree.has(0xFFFFFFFF)).toBe(true);
            expect(tree.get(0xFFFFFFFF)).toBe(0xFFFFFFFE);
            expect(tree.get(0)).toBe(1);
            expect(tree.get(0x80000000)).toBe(0x80000001);
            expect(tree.length).toBe(3);
        });
    });

    describe('balanceamento', () => {
        it('executa rotação simples à direita (LL)', () => {
            tree.insert(30, 30);
            tree.insert(20, 20);
            tree.insert(10, 10);

            expect(tree.get(10)).toBe(10);
            expect(tree.get(20)).toBe(20);
            expect(tree.get(30)).toBe(30);
            
        });

        it('executa rotação simples à esquerda (RR)', () => {
            tree.insert(10, 10);
            tree.insert(20, 20);
            tree.insert(30, 30);

            expect(tree.get(10)).toBe(10);
            expect(tree.get(20)).toBe(20);
            expect(tree.get(30)).toBe(30);
            
        });

        it('executa rotação dupla esquerda-direita (LR)', () => {
            tree.insert(30, 30);
            tree.insert(10, 10);
            tree.insert(20, 20);

            expect(tree.get(10)).toBe(10);
            expect(tree.get(20)).toBe(20);
            expect(tree.get(30)).toBe(30);
            
        });

        it('executa rotação dupla direita-esquerda (RL)', () => {
            tree.insert(10, 10);
            tree.insert(30, 30);
            tree.insert(20, 20);

            expect(tree.get(10)).toBe(10);
            expect(tree.get(20)).toBe(20);
            expect(tree.get(30)).toBe(30);
            
        });
    });

    describe('remoção', () => {
        it('retorna false para chave inexistente', () => {
            expect(tree.delete(10)).toBe(false);
            expect(tree.length).toBe(0);
        });

        it('remove uma folha', () => {
            tree.insert(20, 20);
            tree.insert(10, 10);
            tree.insert(30, 30);

            expect(tree.delete(10)).toBe(true);
            expect(tree.has(10)).toBe(false);
            expect(tree.length).toBe(2);
            
        });

        it('remove um nó com um filho', () => {
            tree.insert(20, 20);
            tree.insert(10, 10);
            tree.insert(5, 5);

            expect(tree.delete(10)).toBe(true);
            expect(tree.has(10)).toBe(false);
            expect(tree.get(5)).toBe(5);
            expect(tree.length).toBe(2);
            
        });

        it('remove um nó com dois filhos', () => {
            for (const key of [20, 10, 30, 5, 15, 25, 35]) {
                tree.insert(key, key * 10);
            }

            expect(tree.delete(20)).toBe(true);
            expect(tree.has(20)).toBe(false);
            expect(tree.get(15)).toBe(150);
            expect(tree.get(25)).toBe(250);
            expect(tree.length).toBe(6);
            
        });

        it('remove a raiz', () => {
            tree.insert(20, 200);
            tree.insert(10, 100);
            tree.insert(30, 300);

            expect(tree.delete(20)).toBe(true);
            expect(tree.has(20)).toBe(false);
            expect(tree.length).toBe(2);
            
        });

        it('rebalanceia após remoções sucessivas', () => {
            for (let i = 1; i <= 500; i++) {
                tree.insert(i, i);
            }

            for (let i = 1; i <= 400; i++) {
                expect(tree.delete(i)).toBe(true);
                
            }

            expect(tree.length).toBe(100);

            for (let i = 401; i <= 500; i++) {
                expect(tree.get(i)).toBe(i);
            }
        });
    });

    describe('reciclagem de índices', () => {
        it('reutiliza índices após remoções', () => {
            for (let i = 1; i <= 16; i++) {
                tree.insert(i, i);
            }

            for (let i = 1; i <= 8; i++) {
                expect(tree.delete(i)).toBe(true);
            }

            for (let i = 17; i <= 24; i++) {
                tree.insert(i, i);
            }

            expect(tree.length).toBe(16);
            

            for (let i = 9; i <= 24; i++) {
                expect(tree.has(i)).toBe(true);
            }
        });

        it('suporta remoção e reinserção repetidas', () => {
            for (let i = 0; i < 1000; i++) {
                tree.insert(i, i);
                expect(tree.delete(i)).toBe(true);
                expect(tree.length).toBe(0);
                
            }

            expect(tree.length).toBe(0);
        });
    });

    describe('clear', () => {
        it('reinicializa a árvore', () => {
            for (let i = 1; i <= 100; i++) {
                tree.insert(i, i);
            }

            tree.clear();

            expect(tree.length).toBe(0);
            expect(tree.has(50)).toBe(false);
            
        });

        it('permite reutilização após clear', () => {
            for (let i = 1; i <= 100; i++) {
                tree.insert(i, i);
            }

            tree.clear();

            for (let i = 100; i >= 1; i--) {
                tree.insert(i, i * 2);
            }

            expect(tree.length).toBe(100);
            expect(tree.get(50)).toBe(100);
            
        });
    });

    describe('consistência com Map', () => {
        it('mantém consistência em operações aleatórias', () => {
            const reference = new Map();
            let seed = 123456789;

            const random = () => {
                seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
                return seed;
            };

            for (let i = 0; i < 10000; i++) {
                const key = random() % 2000;
                const operation = random() % 3;

                if (operation === 0) {
                    const value = (random() & 0xFFFFFFFE) >>> 0;
                    const existed = reference.has(key);

                    expect(tree.insert(key, value)).toBe(!existed);
                    reference.set(key, value);
                } else if (operation === 1) {
                    expect(tree.delete(key)).toBe(reference.delete(key));
                } else {
                    expect(tree.has(key)).toBe(reference.has(key));

                    if (reference.has(key)) {
                        expect(tree.get(key)).toBe(reference.get(key));
                    }
                }

                expect(tree.length).toBe(reference.size);

                
            }
        });
    });
});
