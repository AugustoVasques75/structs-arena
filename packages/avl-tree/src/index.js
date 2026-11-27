
import Balloc from "balloc";
import { encode, decode } from "cbor-x";

/**
 * Capacidade inicial padrão da árvore.
 * O valor efetivo é ajustado para a próxima potência de dois.
 * @type {number}
 */
const INITIAL_CAPACITY = 16;

/**
 * Implementa uma árvore AVL com chaves inteiras sem sinal de 32 bits.
 *
 * A estrutura utiliza armazenamento contíguo gerenciado por Balloc,
 * índices inteiros para representar os nós e fatores de balanceamento
 * compactados em campos de 2 bits.
 *
 * Os valores associados às chaves são armazenados separadamente em
 * um objeto sem protótipo, enquanto a topologia da árvore é mantida
 * nos vetores de índices.
 *
 * A árvore oferece inserção, remoção, consulta, percursos ordenados,
 * consulta por intervalo e serialização em CBOR.
 *
 * Os índices dos nós são baseados em 1. O índice 0 representa
 * a ausência de nó (referência nula).
 *
 * @class AVLTree
 */
export class AVLTree {
    /**
     * Token privado utilizado para distinguir a construção convencional
     * da construção interna utilizada na desserialização.
     *
     * @type {symbol}
     * @private
     */
    static #token = Symbol("AVLTree");

    /**
     * Cria uma nova árvore AVL ou reconstrói uma árvore a partir
     * de um pacote serializado.
     *
     * Quando a construção é convencional, os vetores são alocados
     * com capacidade arredondada para a próxima potência de dois.
     *
     * Quando o token privado é utilizado, os dados são decodificados
     * e os vetores são reconstruídos a partir do pacote CBOR.
     *
     * @param {number|symbol} [capacity=16]
     * Capacidade inicial desejada. Deve ser um inteiro seguro no
     * intervalo [2, 0x40000000]. O valor é arredondado para a
     * próxima potência de dois.
     *
     * Também pode receber o token privado utilizado internamente
     * pelo método estático {@link AVLTree.load}.
     *
     * @param {Uint8Array} [data]
     * Pacote CBOR contendo o estado serializado da árvore.
     * Utilizado exclusivamente na construção por desserialização.
     *
     * @throws {RangeError}
     * Se a capacidade não for um inteiro seguro dentro do intervalo
     * permitido.
     *
     * @throws {AVLTreeDeserializationError}
     * Se o pacote não puder ser decodificado, possuir formato
     * incompatível ou utilizar uma versão não suportada.
     */
    constructor(capacity = INITIAL_CAPACITY, data) {
        this._insertHeightChanged = false;
        this._deleteRemoved = false;
        this._deleteHeightChanged = false;
        this._minimumIndex = 0;

        if (capacity === AVLTree.#token) {
            try {
                const pack = decode(data);

                if (pack.format !== "AVLTree") {
                    throw new TypeError(`Não é possivel ler a estrutura. Esperada AVLTree, recebida v${pack.format ?? "null"}.`);
                }

                if (pack.version !== 1) {
                    throw new RangeError(`Versão de dump inválido. Esperada v1, recebida v${pack.version ?? "null"}.`);
                }

                this.root = pack.root;
                this.nextIndex = pack.nextIndex;
                this.freeHead = pack.freeHead;
                this.size = pack.size;
                this.capacity = pack.capacity;

                this.memory32 = new Balloc(1024, "32u");
                this.memory8 = new Balloc(1024, "8u");

                this.keys = this.memory32.load(pack.data.keys);
                this.left = this.memory32.load(pack.data.left);
                this.right = this.memory32.load(pack.data.right);
                this.balance = this.memory8.load(pack.data.balance);
                this.height = this.memory8.load(pack.data.height);

                this.value = pack.data.value;
            } catch (e) {
                throw new AVLTreeDeserializationError(
                    "Não foi possível desserializar o pacote de dados. Mais detalhes em cause...",
                    { cause: e }
                );
            }
        } else {
            if (!Number.isSafeInteger(capacity) || capacity < 2 || capacity > 0x40000000) {
                throw new RangeError("capacity must be an integer in [2, 0x40000000]");
            }

            this.capacity = 2 ** Math.ceil(Math.log2(capacity));

            this.memory32 = new Balloc(1024, "32u");
            this.memory8 = new Balloc(1024, "8u");

            this.keys = this.memory32.alloc(this.capacity);
            this.left = this.memory32.alloc(this.capacity);
            this.right = this.memory32.alloc(this.capacity);
            this.balance = this.memory8.alloc(this.capacity);
            this.height = this.memory8.alloc(this.capacity);

            this.value = Object.create(null);

            this.memory32.fill(this.keys, 0, 0, this.capacity);
            this.memory32.fill(this.left, 0, 0, this.capacity);
            this.memory32.fill(this.right, 0, 0, this.capacity);
            this.memory8.fill(this.balance, 0x55, 0, Math.ceil(this.capacity / 4));
            this.memory8.fill(this.height, 0, 0, this.capacity);

            this.root = 0;
            this.nextIndex = 1;
            this.freeHead = 0;
            this.size = 0;
            this.arrangement = 0;
        }
    }

    /**
     * Serializa o estado completo da árvore em CBOR.
     *
     * O pacote inclui os metadados estruturais, os vetores internos
     * e os valores associados às chaves.
     *
     * O formato utiliza o identificador "AVLTree" e a versão 1.
     *
     * @returns {Uint8Array} Pacote binário CBOR contendo a árvore.
     */
    dump() {
        return encode({
            format: "AVLTree",
            version: 1,
            root: this.root,
            nextIndex: this.nextIndex,
            freeHead: this.freeHead,
            size: this.size,
            capacity: this.capacity,
            data: {
                keys: this.memory32.dump(this.keys),
                left: this.memory32.dump(this.left),
                right: this.memory32.dump(this.right),
                balance: this.memory8.dump(this.balance),
                height: this.memory8.dump(this.height),
                value: this.value
            }
        });
    }

    /**
     * Reconstrói uma árvore AVL a partir de um pacote CBOR.
     *
     * @param {Uint8Array} data Pacote binário produzido por {@link AVLTree.dump}.
     *
     * @returns {AVLTree} Nova instância reconstruída.
     *
     * @throws {AVLTreeDeserializationError}
     * Se a decodificação ou validação do pacote falhar.
     */
    static load(data) {
        return new AVLTree(AVLTree.#token, data);
    }

    /**
     * Realoca um vetor de 32 bits e inicializa a região adicionada.
     *
     * @param {*} arena Vetor gerenciado pelo Balloc.
     * @param {number} oldLength Comprimento anterior.
     * @param {number} newLength Novo comprimento.
     * @returns {void}
     */
    growArena32(arena, oldLength, newLength) {
        this.memory32.realloc(arena);
        this.memory32.fill(arena, 0, oldLength, newLength);
    }

    /**
     * Realoca um vetor de 8 bits e inicializa a região adicionada.
     *
     * @param {*} arena Vetor gerenciado pelo Balloc.
     * @param {number} oldLength Comprimento anterior.
     * @param {number} newLength Novo comprimento.
     * @returns {void}
     */
    growArena8(arena, oldLength, newLength) {
        this.memory8.realloc(arena);
        this.memory8.fill(arena, 0, oldLength, newLength);
    }

    /**
     * Verifica se a capacidade atual permite uma nova alocação.
     *
     * Caso não existam posições disponíveis nem nós na lista
     * de posições livres, dobra a capacidade dos vetores internos.
     *
     * @returns {void}
     */
    ensureCapacity() {
        if (this.nextIndex < this.capacity || this.freeHead !== 0) return;

        const oldCapacity = this.capacity;
        const newCapacity = oldCapacity * 2;

        this.growArena32(this.keys, oldCapacity, newCapacity);
        this.growArena32(this.left, oldCapacity, newCapacity);
        this.growArena32(this.right, oldCapacity, newCapacity);

        this.growArena8(this.balance, Math.ceil(oldCapacity / 4), Math.ceil(newCapacity / 4));
        this.growArena8(this.height, oldCapacity, newCapacity);

        this.capacity = newCapacity;
    }

    /**
     * Obtém visualizações temporárias dos vetores internos.
     *
     * Agrupa o acesso aos vetores de 32 bits e 8 bits, garantindo
     * que o callback receba suas respectivas visualizações.
     *
     * @template T
     * @param {Function} callback Função executada com as visualizações.
     * @returns {T} Resultado retornado pelo callback.
     */
    withViews(callback) {
        return this.memory32.withView(this.keys, this.left, this.right, (keys, left, right) => {
            return this.memory8.withView(this.balance, this.height, (balance, height) => callback(keys, left, right, balance, height));
        });
    }

    /**
     * Recupera o fator de balanceamento compactado de um nó.
     *
     * Cada nó utiliza 2 bits dentro do vetor de bytes. O valor
     * armazenado é codificado com deslocamento de +1:
     *
     * - 0 representa -1;
     * - 1 representa 0;
     * - 2 representa +1.
     *
     * @param {Uint8Array} balance Vetor contendo os fatores compactados.
     * @param {number} index Índice do nó.
     * @returns {number} Fator de balanceamento do nó.
     */
    getBalance(balance, index) {
        const byteIndex = index >>> 2;
        const shift = (index & 3) << 1;

        return ((balance[byteIndex] >>> shift) & 3) - 1;
    }

    /**
     * Atualiza o fator de balanceamento compactado de um nó.
     *
     * Modifica exclusivamente os 2 bits correspondentes ao índice,
     * preservando os demais fatores armazenados no mesmo byte.
     *
     * @param {Uint8Array} balance Vetor contendo os fatores compactados.
     * @param {number} index Índice do nó.
     * @param {-1|0|1} value Novo fator de balanceamento.
     * @returns {void}
     */
    setBalance(balance, index, value) {
        const byteIndex = index >>> 2;
        const shift = (index & 3) << 1;
        const mask = 3 << shift;

        balance[byteIndex] = (balance[byteIndex] & ~mask) | ((value + 1) << shift);
    }

    /**
     * Calcula o fator de balanceamento de um nó a partir das alturas
     * de suas subárvores.
     *
     * O fator é definido como altura direita menos altura esquerda.
     *
     * @param {number} index Índice do nó.
     * @param {Uint32Array} left Vetor de filhos esquerdos.
     * @param {Uint32Array} right Vetor de filhos direitos.
     * @param {Uint8Array} height Vetor de alturas.
     * @returns {number} Fator de balanceamento calculado.
     */
    balanceFactor(index, left, right, height) {
        if (index === 0) return 0;

        const leftHeight = left[index] === 0 ? 0 : height[left[index]];
        const rightHeight = right[index] === 0 ? 0 : height[right[index]];

        return rightHeight - leftHeight;
    }

    /**
     * Atualiza a altura e, quando válido, o fator de balanceamento
     * de um nó.
     *
     * A altura é calculada como uma unidade acima da maior altura
     * entre as subárvores esquerda e direita.
     *
     * @param {number} index Índice do nó.
     * @param {Uint32Array} left Vetor de filhos esquerdos.
     * @param {Uint32Array} right Vetor de filhos direitos.
     * @param {Uint8Array} balance Vetor de fatores compactados.
     * @param {Uint8Array} height Vetor de alturas.
     * @returns {number} Fator de balanceamento calculado.
     */
    update(index, left, right, balance, height) {
        const leftHeight = left[index] === 0 ? 0 : height[left[index]];
        const rightHeight = right[index] === 0 ? 0 : height[right[index]];
        const factor = rightHeight - leftHeight;

        height[index] = 1 + Math.max(leftHeight, rightHeight);

        if (factor >= -1 && factor <= 1) this.setBalance(balance, index, factor);

        return factor;
    }

    /**
     * Executa uma rotação simples à esquerda.
     *
     * O filho direito assume a posição do nó original, que passa
     * a integrar sua subárvore esquerda.
     *
     * @param {number} index Raiz da subárvore a ser rotacionada.
     * @param {Uint32Array} left Vetor de filhos esquerdos.
     * @param {Uint32Array} right Vetor de filhos direitos.
     * @param {Uint8Array} balance Vetor de fatores compactados.
     * @param {Uint8Array} height Vetor de alturas.
     * @returns {number} Novo índice raiz da subárvore.
     */
    rotateLeft(index, left, right, balance, height) {
        const pivot = right[index];

        right[index] = left[pivot];
        left[pivot] = index;

        this.update(index, left, right, balance, height);
        this.update(pivot, left, right, balance, height);

        return pivot;
    }

    /**
     * Executa uma rotação simples à direita.
     *
     * O filho esquerdo assume a posição do nó original, que passa
     * a integrar sua subárvore direita.
     *
     * @param {number} index Raiz da subárvore a ser rotacionada.
     * @param {Uint32Array} left Vetor de filhos esquerdos.
     * @param {Uint32Array} right Vetor de filhos direitos.
     * @param {Uint8Array} balance Vetor de fatores compactados.
     * @param {Uint8Array} height Vetor de alturas.
     * @returns {number} Novo índice raiz da subárvore.
     */
    rotateRight(index, left, right, balance, height) {
        const pivot = left[index];

        left[index] = right[pivot];
        right[pivot] = index;

        this.update(index, left, right, balance, height);
        this.update(pivot, left, right, balance, height);

        return pivot;
    }

    /**
     * Restaura a propriedade AVL de uma subárvore.
     *
     * Identifica os casos de desbalanceamento e executa rotações
     * simples ou duplas conforme os fatores dos nós envolvidos.
     *
     * @param {number} index Raiz da subárvore.
     * @param {Uint32Array} left Vetor de filhos esquerdos.
     * @param {Uint32Array} right Vetor de filhos direitos.
     * @param {Uint8Array} balance Vetor de fatores compactados.
     * @param {Uint8Array} height Vetor de alturas.
     * @returns {number} Índice da nova raiz da subárvore.
     */
    rebalance(index, left, right, balance, height) {
        if (index === 0) return 0;

        const factor = this.update(index, left, right, balance, height);

        if (factor > 1) {
            if (this.balanceFactor(right[index], left, right, height) < 0) {
                right[index] = this.rotateRight(right[index], left, right, balance, height);
            }

            return this.rotateLeft(index, left, right, balance, height);
        }

        if (factor < -1) {
            if (this.balanceFactor(left[index], left, right, height) > 0) {
                left[index] = this.rotateLeft(left[index], left, right, balance, height);
            }

            return this.rotateRight(index, left, right, balance, height);
        }

        return index;
    }

    /**
     * Aloca e inicializa um novo nó.
     *
     * Prioriza a reutilização de um índice presente na lista de nós
     * livres. Caso contrário, utiliza o próximo índice disponível.
     *
     * Atualiza os vetores estruturais, o armazenamento de valores
     * e a quantidade de elementos da árvore.
     *
     * @param {number} key Chave do novo nó.
     * @param {*} value Valor associado à chave.
     * @param {Uint32Array} keys Vetor de chaves.
     * @param {Uint32Array} left Vetor de filhos esquerdos.
     * @param {Uint32Array} right Vetor de filhos direitos.
     * @param {Uint8Array} balance Vetor de fatores compactados.
     * @param {Uint8Array} height Vetor de alturas.
     * @returns {number} Índice alocado.
     */
    allocateNode(key, value, keys, left, right, balance, height) {
        const index = this.freeHead !== 0 ? this.freeHead : this.nextIndex++;

        if (this.freeHead !== 0) this.freeHead = left[index];

        keys[index] = key;
        left[index] = 0;
        right[index] = 0;
        height[index] = 1;

        this.setBalance(balance, index, 0);

        this.value[key] = value;
        this.size++;

        return index;
    }

    /**
     * Libera um nó e o insere na lista de índices reutilizáveis.
     *
     * O campo left passa a armazenar o próximo índice livre,
     * funcionando como encadeamento da lista de disponibilidade.
     *
     * @param {number} index Índice do nó liberado.
     * @param {Uint32Array} left Vetor utilizado para encadear nós livres.
     * @param {Uint32Array} right Vetor de filhos direitos.
     * @param {Uint8Array} balance Vetor de fatores compactados.
     * @param {Uint8Array} height Vetor de alturas.
     * @returns {void}
     */
    releaseNode(index, left, right, balance, height) {
        left[index] = this.freeHead;
        right[index] = 0;
        height[index] = 0;

        this.setBalance(balance, index, 0);

        this.freeHead = index;
    }

    /**
     * Insere recursivamente uma chave em uma subárvore.
     *
     * Se a chave já existir, nenhuma alteração será realizada.
     * Caso contrário, um novo nó será alocado e os ancestrais
     * serão atualizados e rebalanceados conforme necessário.
     *
     * A flag interna _insertHeightChanged controla a propagação
     * das alterações de altura durante o retorno da recursão.
     *
     * @param {number} root Índice da raiz da subárvore.
     * @param {number} key Chave a inserir.
     * @param {*} value Valor associado à chave.
     * @param {Uint32Array} keys Vetor de chaves.
     * @param {Uint32Array} left Vetor de filhos esquerdos.
     * @param {Uint32Array} right Vetor de filhos direitos.
     * @param {Uint8Array} balance Vetor de fatores compactados.
     * @param {Uint8Array} height Vetor de alturas.
     * @returns {number} Índice da raiz resultante.
     */
    insertNode(root, key, value, keys, left, right, balance, height) {
        if (root === 0) {
            this._insertHeightChanged = true;
            return this.allocateNode(key, value, keys, left, right, balance, height);
        }

        const oldHeight = height[root];

        if (key < keys[root]) {
            left[root] = this.insertNode(left[root], key, value, keys, left, right, balance, height);
        } else if (key > keys[root]) {
            right[root] = this.insertNode(right[root], key, value, keys, left, right, balance, height);
        } else {
            this._insertHeightChanged = false;
            return root;
        }

        if (!this._insertHeightChanged) return root;

        const newRoot = this.rebalance(root, left, right, balance, height);

        this._insertHeightChanged = height[newRoot] !== oldHeight;

        return newRoot;
    }

    /**
     * Remove o menor elemento de uma subárvore.
     *
     * O nó removido é disponibilizado para reutilização e seu índice
     * é armazenado em _minimumIndex, permitindo que a operação de
     * remoção utilize sua chave como substituta.
     *
     * @param {number} root Raiz da subárvore pesquisada.
     * @param {Uint32Array} keys Vetor de chaves.
     * @param {Uint32Array} left Vetor de filhos esquerdos.
     * @param {Uint32Array} right Vetor de filhos direitos.
     * @param {Uint8Array} balance Vetor de fatores compactados.
     * @param {Uint8Array} height Vetor de alturas.
     * @returns {number} Nova raiz da subárvore.
     */
    removeMinimum(root, keys, left, right, balance, height) {
        const oldHeight = height[root];

        if (left[root] === 0) {
            const nextRoot = right[root];

            this._minimumIndex = root;

            this.releaseNode(root, left, right, balance, height);

            this._deleteHeightChanged = height[nextRoot] !== oldHeight;

            return nextRoot;
        }

        const nextLeft = this.removeMinimum(left[root], keys, left, right, balance, height);

        left[root] = nextLeft;

        if (!this._deleteHeightChanged) return root;

        const newRoot = this.rebalance(root, left, right, balance, height);

        this._deleteHeightChanged = height[newRoot] !== oldHeight;

        return newRoot;
    }

    /**
     * Remove recursivamente uma chave de uma subárvore.
     *
     * Trata os três cenários de remoção:
     *
     * - Nó inexistente: nenhuma alteração.
     * - Nó com zero ou um filho: substituição direta pelo filho.
     * - Nó com dois filhos: substituição pela menor chave da
     *   subárvore direita.
     *
     * Após a remoção, atualiza alturas e executa o rebalanceamento
     * dos ancestrais quando necessário.
     *
     * As flags _deleteRemoved e _deleteHeightChanged controlam
     * a propagação dos resultados durante a recursão.
     *
     * @param {number} root Raiz da subárvore.
     * @param {number} key Chave a remover.
     * @param {Uint32Array} keys Vetor de chaves.
     * @param {Uint32Array} left Vetor de filhos esquerdos.
     * @param {Uint32Array} right Vetor de filhos direitos.
     * @param {Uint8Array} balance Vetor de fatores compactados.
     * @param {Uint8Array} height Vetor de alturas.
     * @returns {number} Índice da raiz resultante.
     */
    removeNode(root, key, keys, left, right, balance, height) {
        if (root === 0) {
            this._deleteRemoved = false;
            this._deleteHeightChanged = false;
            return 0;
        }

        const oldHeight = height[root];

        if (key < keys[root]) {
            const nextLeft = this.removeNode(left[root], key, keys, left, right, balance, height);

            if (!this._deleteRemoved) return root;

            left[root] = nextLeft;
        } else if (key > keys[root]) {
            const nextRight = this.removeNode(right[root], key, keys, left, right, balance, height);

            if (!this._deleteRemoved) return root;

            right[root] = nextRight;
        } else {
            this.size--;
            delete this.value[key];

            this._deleteRemoved = true;

            if (left[root] === 0 || right[root] === 0) {
                const child = left[root] || right[root];

                this.releaseNode(root, left, right, balance, height);

                this._deleteHeightChanged = height[child] !== oldHeight;

                return child;
            }

            right[root] = this.removeMinimum(right[root], keys, left, right, balance, height);
            keys[root] = keys[this._minimumIndex];

            if (!this._deleteHeightChanged) return root;
        }

        if (!this._deleteHeightChanged) return root;

        const newRoot = this.rebalance(root, left, right, balance, height);

        this._deleteHeightChanged = height[newRoot] !== oldHeight;

        return newRoot;
    }

    /**
     * Insere uma chave e seu respectivo valor na árvore.
     *
     * As chaves devem ser inteiros sem sinal de 32 bits.
     * Chaves duplicadas são ignoradas, sem substituir o valor
     * previamente armazenado.
     *
     * @param {number} key Chave a inserir.
     * @param {*} value Valor associado à chave.
     * @returns {boolean} true se a inserção ocorreu; false se a chave já existia.
     * @throws {RangeError} Se a chave não for um inteiro no intervalo permitido.
     */
    insert(key, value) {
        if (!Number.isInteger(key) || key < 0 || key > 0xFFFFFFFF) {
            throw new RangeError("key must be an unsigned 32-bit integer");
        }

        this.ensureCapacity();

        return this.withViews((keys, left, right, balance, height) => {
            const oldSize = this.size;

            this.root = this.insertNode(this.root, key, value, keys, left, right, balance, height);

            const inserted = this.size !== oldSize;

            if (inserted) this.arrangement++;

            return inserted;
        });
    }

    /**
     * Verifica se uma chave está presente na árvore.
     *
     * @param {number} key Chave pesquisada.
     * @returns {boolean} true se a chave existir; caso contrário, false.
     */
    has(key) {
        return Object.hasOwn(this.value, key);
    }

    /**
     * Recupera o valor associado a uma chave.
     *
     * @param {number} key Chave pesquisada.
     * @returns {*} Valor associado ou undefined se a chave não existir.
     */
    get(key) {
        return this.value[key];
    }

    /**
     * Remove uma chave da árvore.
     *
     * Caso a chave exista, o nó correspondente será removido,
     * os metadados estruturais serão atualizados e o índice
     * do nó ficará disponível para reutilização.
     *
     * @param {number} key Chave a remover.
     * @returns {boolean} true se a chave foi removida; false caso contrário.
     */
    delete(key) {
        return this.withViews((keys, left, right, balance, height) => {
            this.root = this.removeNode(this.root, key, keys, left, right, balance, height);

            if (this._deleteRemoved) this.arrangement++;

            return this._deleteRemoved;
        });
    }

    /**
     * Percorre a árvore em ordem simétrica (in-order).
     *
     * Visita primeiro a subárvore esquerda, depois o próprio nó
     * e finalmente a subárvore direita.
     *
     * Como a estrutura é uma árvore de busca binária, os elementos
     * são produzidos em ordem crescente de chave.
     *
     * A iteração utiliza uma pilha explícita e detecta modificações
     * estruturais realizadas durante o percurso.
     *
     * @yields {[number, *]} Par contendo a chave e seu valor.
     * @throws {Error} Se a árvore for modificada durante a iteração.
     */
    *inOrder() {
        const version = this.arrangement;
        const stack = [];
        let current = this.root;

        while (current !== 0 || stack.length !== 0) {
            const entry = this.withViews((keys, left, right) => {
                if (version !== this.arrangement) throw new Error("AVLTree modified during iteration");

                while (current !== 0) {
                    stack.push(current);
                    current = left[current];
                }

                const index = stack.pop();

                current = right[index];

                return [keys[index], this.value[keys[index]]];
            });

            yield entry;
        }
    }

    /**
     * Percorre a árvore em pré-ordem (pre-order).
     *
     * A ordem de visita é:
     * raiz, subárvore esquerda e subárvore direita.
     *
     * Utiliza uma pilha explícita, inserindo primeiro o filho direito
     * para que o esquerdo seja processado antes.
     *
     * @yields {[number, *]} Par contendo a chave e seu valor.
     * @throws {Error} Se a árvore for modificada durante a iteração.
     */
    *preOrder() {
        const version = this.arrangement;
        const stack = this.root === 0 ? [] : [this.root];

        while (stack.length !== 0) {
            const entry = this.withViews((keys, left, right) => {
                if (version !== this.arrangement) throw new Error("AVLTree modified during iteration");

                const index = stack.pop();

                if (right[index] !== 0) stack.push(right[index]);
                if (left[index] !== 0) stack.push(left[index]);

                return [keys[index], this.value[keys[index]]];
            });

            yield entry;
        }
    }

    /**
     * Percorre a árvore em pós-ordem (post-order).
     *
     * A ordem de visita é:
     * subárvore esquerda, subárvore direita e raiz.
     *
     * Utiliza uma pilha explícita e o índice lastVisited para
     * determinar se a subárvore direita já foi processada.
     *
     * @yields {[number, *]} Par contendo a chave e seu valor.
     * @throws {Error} Se a árvore for modificada durante a iteração.
     */
    *postOrder() {
        const version = this.arrangement;
        const stack = [];
        let current = this.root;
        let lastVisited = 0;

        while (current !== 0 || stack.length !== 0) {
            const entry = this.withViews((keys, left, right) => {
                if (version !== this.arrangement) throw new Error("AVLTree modified during iteration");

                while (current !== 0) {
                    stack.push(current);
                    current = left[current];
                }

                const index = stack[stack.length - 1];

                if (right[index] !== 0 && right[index] !== lastVisited) {
                    current = right[index];
                    return null;
                }

                stack.pop();
                lastVisited = index;

                return [keys[index], this.value[keys[index]]];
            });

            if (entry !== null) yield entry;
        }
    }

    /**
     * Itera sobre as chaves da árvore em ordem crescente.
     *
     * É um adaptador de {@link AVLTree.inOrder}, descartando os valores.
     *
     * @yields {number} Próxima chave.
     */
    *keys() {
        for (const [key] of this.inOrder()) yield key;
    }

    /**
     * Itera sobre os valores associados às chaves em ordem crescente
     * de chave.
     *
     * É um adaptador de {@link AVLTree.inOrder}, descartando as chaves.
     *
     * @yields {*} Próximo valor.
     */
    *values() {
        for (const [, value] of this.inOrder()) yield value;
    }

    /**
     * Itera sobre os pares [chave, valor] em ordem crescente de chave.
     *
     * Encaminha diretamente a iteração de {@link AVLTree.inOrder}.
     *
     * @yields {[number, *]} Próximo par de chave e valor.
     */
    *entries() {
        yield* this.inOrder();
    }

    /**
     * Iterador padrão da árvore.
     *
     * Permite utilizar a instância diretamente em estruturas
     * iteráveis, como for...of, mantendo a ordem crescente de chave.
     *
     * @yields {[number, *]} Próximo par de chave e valor.
     */
    *[Symbol.iterator]() {
        yield* this.inOrder();
    }

    /**
     * Itera sobre os elementos compreendidos em um intervalo de chaves.
     *
     * A busca utiliza a propriedade de ordenação da árvore para
     * evitar percorrer elementos anteriores ao limite inferior.
     *
     * O parâmetro inclusive controla a inclusão dos dois extremos.
     *
     * @param {number} start Limite inferior do intervalo.
     * @param {number} end Limite superior do intervalo.
     * @param {boolean} [inclusive=true]
     * Define se os limites inferior e superior serão inclusivos.
     *
     * @yields {[number, *]} Par contendo a chave e seu valor.
     *
     * @throws {RangeError}
     * Se algum limite não for um inteiro sem sinal de 32 bits.
     *
     * @throws {TypeError}
     * Se inclusive não for booleano.
     *
     * @throws {Error}
     * Se a árvore for modificada durante a iteração.
     */
    *inBetween(start, end, inclusive = true) {
        if (!Number.isInteger(start) || start < 0 || start > 0xFFFFFFFF) {
            throw new RangeError("start must be an unsigned 32-bit integer");
        }

        if (!Number.isInteger(end) || end < 0 || end > 0xFFFFFFFF) {
            throw new RangeError("end must be an unsigned 32-bit integer");
        }

        if (typeof inclusive !== "boolean") throw new TypeError("inclusive must be a boolean");

        if (start > end) return;

        const version = this.arrangement;
        const stack = [];
        let current = this.root;

        while (current !== 0 || stack.length !== 0) {
            const entry = this.withViews((keys, left, right) => {
                if (version !== this.arrangement) throw new Error("AVLTree modified during iteration");

                while (current !== 0) {
                    const key = keys[current];

                    if (key < start || (!inclusive && key === start)) {
                        current = right[current];
                    } else {
                        stack.push(current);
                        current = left[current];
                    }
                }

                if (stack.length === 0) return null;

                const index = stack.pop();
                const key = keys[index];

                if (key > end || (!inclusive && key === end)) return null;

                current = right[index];

                return [key, this.value[key]];
            });

            if (entry === null) return;

            yield entry;
        }
    }

    /**
     * Valida a consistência estrutural da árvore AVL.
     *
     * Percorre recursivamente os nós e verifica:
     *
     * - Ausência de referências duplicadas ou ciclos.
     * - Ordenação da árvore de busca binária.
     * - Restrição de balanceamento AVL.
     * - Consistência das alturas armazenadas.
     * - Consistência dos fatores de balanceamento compactados.
     * - Correspondência entre a quantidade de nós e this.size.
     *
     * A validação não modifica a estrutura.
     *
     * @returns {{
     *   valid: boolean,
     *   size: number,
     *   height: number,
     *   capacity: number,
     *   head: number
     * }}
     * Relatório contendo o resultado da validação, quantidade
     * de nós, altura da árvore, capacidade e valor armazenado
     * na posição raiz do vetor de chaves.
     *
     * @throws {Error}
     * Se qualquer invariante estrutural for violada.
     */
    validate() {
        return this.withViews((keys, left, right, balance, height) => {
            const visited = new Set();

            const visit = (index, min, max) => {
                if (index === 0) return { height: 0, count: 0 };

                if (visited.has(index)) {
                    throw new Error(`Cycle or duplicate node reference at index ${index}`);
                }

                visited.add(index);

                const key = keys[index];

                if (!(key > min && key < max)) {
                    throw new Error(`BST ordering violation at node ${index}`);
                }

                const l = visit(left[index], min, key);
                const r = visit(right[index], key, max);

                const expectedHeight = 1 + Math.max(l.height, r.height);
                const expectedBalance = r.height - l.height;

                if (Math.abs(expectedBalance) > 1) {
                    throw new Error(`AVL balance violation at node ${index}`);
                }

                if (height[index] !== expectedHeight) {
                    throw new Error(`Height mismatch at node ${index}`);
                }

                if (this.getBalance(balance, index) !== expectedBalance) {
                    throw new Error(`Packed balance mismatch at node ${index}`);
                }

                return { height: expectedHeight, count: l.count + r.count + 1 };
            };

            const result = visit(this.root, -Infinity, Infinity);

            if (result.count !== this.size) {
                throw new Error(`Size mismatch: expected ${this.size}, found ${result.count}`);
            }

            return {
                valid: true,
                size: result.count,
                height: result.height,
                capacity: this.capacity,
                head: this.memory32.get(this.keys, this.root)
            };
        });
    }
}

/**
 * Representa um erro ocorrido durante a desserialização de uma AVLTree.
 *
 * Essa exceção encapsula a falha original em {@link Error.cause},
 * preservando o contexto da operação de desserialização.
 *
 * @extends Error
 */
export class AVLTreeDeserializationError extends Error {
    /**
     * Inicializa uma nova exceção de desserialização da AVLTree.
     *
     * @param {string} message Mensagem descritiva da falha.
     * @param {ErrorOptions} [options] Opções adicionais da exceção,
     * incluindo a causa original em cause.
     */
    constructor(message, options) {
        super(message, options);
    }
}
