import Balloc from "balloc";
import { decode, encode } from 'cbor-x';

const UNKNOWN = 0xFFFFFFFF >>> 0;
const DISABLED = 0xFFFFFFFE >>> 0;

export class DoubledLinkedList {
    #cyclic = false;
    #head = UNKNOWN;
    #tail = UNKNOWN;
    #cursor = UNKNOWN;
    #cursorIdx = 0;
    static #token = Symbol("DoubledLinkedList");

    /**
     * Cria ou restaura uma lista duplamente encadeada alocada sobre blocos de memória da biblioteca Balloc.
     *
     * Possui dois modos operacionais de invocação:
     * 1. Inicialização de uma nova lista vazia, alocando estruturas contíguas para valores e ponteiros (índices).
     * 2. Restauração estrutural interna (desserialização) quando o primeiro argumento corresponde ao token estático privado (#token).
     *
     * @overload
     * @param {boolean} [cyclic=false] Define se a navegação pelos extremos da lista através de next() e previous() opera de forma circular.
     * @param {number} [memSize=128] Capacidade inicial de armazenamento em blocos alocada para os valores no barramento de dados.
     * @param {string} [bucketSize="32u"] Tipo numérico ou formato estrutural dos buckets aceito pelo Balloc (ex.: "32u").
     * @param {number} [metadataSize=64] Espaço reservado em bytes ou palavras para cabeçalhos e metadados no Balloc.
     * @param {Balloc} [memory] Instância compartilhada opcional do Balloc para os valores dos nós. Quando omitida, uma nova instância é instanciada.
     *
     * @overload
     * @param {symbol} token Token interno de autorização DoubledLinkedList.#token.
     * @param {Uint8Array|Buffer} datapack Pacote binário codificado em CBOR gerado por dump().
     * @param {{cursors?: boolean}} [options={cursors:false}] Configurações de importação de estado dos cursores.
     * @param {Balloc} [memory] Instância opcional de Balloc para reconstrução dos dados.
     *
     * @throws {DoubledLinkedListDeserializationError} Lançado caso a desserialização receba um formato ou versão incompatível com o esperado.
     */
    constructor(arg1, arg2, arg3, arg4, arg5) {
        if (arg1 === DoubledLinkedList.#token) {
            try {
                const pack = decode(arg2);
                if (pack.format !== "DoubledLinkedList") throw new TypeError(`Não é possivel ler a estrutura. Esperada LinkedList, rebecida v${pack.format ?? "null"}.`);
                if (pack.version !== 1) throw new RangeError(`Versão de dump inválido. Esperada v1, rebecida v${pack.version ?? "null"}.`);

                this.#cyclic = pack.cyclic;
                this.#head = pack.head;
                this.#tail = pack.tail;

                const cursors = !pack.cursors ? false : arg3?.cursors ?? false;

                this.#cursor = cursors ? pack.cursor : UNKNOWN;
                this.#cursorIdx = cursors ? pack.cursorIdx : 0;

                this.dataBus = arg4 ?? new Balloc(128, pack.type, 64);
                this.values = this.dataBus.load(pack.data.values);

                this.idxBus = new Balloc(128, "32u", 64);
                this.idxNext = this.idxBus.load(pack.indexes.idxNext);
                this.idxPrevious = this.idxBus.load(pack.indexes.idxPrevious);
                this.freeStack = this.idxBus.load(pack.indexes.freeStack);
                this.cursorStack = cursors ? this.idxBus.load(pack.indexes.cursorStack) : this.idxBus.alloc();
                this.cursorFreeStack = cursors ? this.idxBus.load(pack.indexes.cursorFreeStack) : this.idxBus.alloc();
                if (!cursors) this.idxBus.push(this.cursorStack, UNKNOWN);
            } catch (e) {
                throw new DoubledLinkedListDeserializationError("Erro ao desserializar o pacote de dados. Mais informações em `cause`.", {
                    cause: e
                })
            }
        } else {
            this.dataBus = arg5 ?? new Balloc(arg2 ?? 128, arg3 ?? "32u", arg4 ?? 64);;
            this.idxBus = new Balloc(this.dataBus.size, "32u", this.dataBus.headerSize);
            this.#cyclic = arg1 ?? false;
            this.values = this.dataBus.alloc();
            this.idxPrevious = this.idxBus.alloc();
            this.idxNext = this.idxBus.alloc();
            this.freeStack = this.idxBus.alloc();
            this.cursorStack = this.idxBus.alloc();
            this.cursorFreeStack = this.idxBus.alloc();
            this.idxBus.push(this.cursorStack, UNKNOWN);
        }
    }

    /**
     * Tenta reaproveitar um índice de nó previamente desalocado a partir da pilha de reciclagem de índices.
     *
     * Consulta a pilha interna de índices livres (freeStack). Caso haja nós disponíveis para reuso, desempilha e retorna o identificador do nó.
     *
     * @private
     * @returns {number} O índice do nó recuperado da pilha livre ou a sentinela UNKNOWN (0xFFFFFFFF) se não houver nós reutilizáveis.
     */
    #recycleNode() {
        return this.idxBus.occupied(this.freeStack) > 0 ? this.idxBus.pop(this.freeStack) : UNKNOWN;
    }


    /**
     * Aloca uma nova posição de nó na memória contígua ou reaproveita um nó liberado.
     *
     * Verifica primeiramente se há índices disponíveis via #recycleNode(). Se houver reciclagem, armazena o valor informado na posição reciclada e redefine os ponteiros next e previous para UNKNOWN.
     * Caso contrário, se a capacidade do buffer de valores for atingida, expande a memória (realloc) tanto no barramento de dados quanto no de índices, inserindo o novo valor no final e configurando seus ponteiros como UNKNOWN.
     *
     * @private
     * @param {*} value Valor a ser armazenado no nó recém-alocado.
     * @returns {number} O índice associado ao nó recém-criado ou reciclado.
     */
    #allocateNode(value) {
        let idx = this.#recycleNode();
        if (idx === UNKNOWN) {
            if (this.dataBus.occupied(this.values) === this.dataBus.length(this.values)) {
                this.dataBus.realloc(this.values);
                this.idxBus.realloc(this.idxPrevious);
                this.idxBus.realloc(this.idxNext);
            }
            idx = this.idxBus.occupied(this.idxNext);
            this.dataBus.push(this.values, value);
            this.idxBus.push(this.idxPrevious, UNKNOWN);
            this.idxBus.push(this.idxNext, UNKNOWN);
        } else {
            this.dataBus.set(this.values, idx, value);
            this.idxBus.set(this.idxPrevious, idx, UNKNOWN);
            this.idxBus.set(this.idxNext, idx, UNKNOWN);
        }
        return idx;
    }


    /**
     * Varre a pilha de cursores ativos e redireciona os cursores que apontam para um determinado nó para um novo nó de destino.
     *
     * Utilizado primariamente durante deleções e deslocamentos para manter a consistência de navegação de múltiplos cursores, ignorando entradas marcadas como DISABLED.
     *
     * @private
     * @param {number} idx Índice do nó de origem a ser substituído.
     * @param {number} newIdx Novo índice de destino atribuído aos cursores coincidentes.
     * @returns {void}
     */
    #updateCursors(idx, newIdx) {
        const length = this.idxBus.occupied(this.cursorStack);
        for (let i = 0; i < length; i++) {
            const cursor = this.idxBus.get(this.cursorStack, i);
            if (cursor === DISABLED) continue;
            if (cursor === idx) this.idxBus.set(this.cursorStack, i, newIdx);
        }
    }


    /**
     * Insere um novo nó com o valor especificado imediatamente após o nó atualmente apontado pelo cursor ativo.
     *
     * Se a lista estiver vazia ou o cursor estiver em estado UNKNOWN, nenhuma inserção é realizada. Caso o cursor seja a cauda (tail), o novo nó assume a posição de cauda. As ligações next e previous dos nós vizinhos são atualizadas no barramento de índices.
     *
     * @param {*} value Valor a ser inserido na lista.
     * @returns {*|undefined} O próprio valor inserido em caso de sucesso, ou undefined se o cursor estiver indefinido (UNKNOWN).
     */
    insertAfter(value) {
        if (this.#cursor === UNKNOWN) return undefined;

        const newNode = this.#allocateNode(value);

        if (this.#head === UNKNOWN) {
            this.#head = this.#tail = newNode;
        } else {
            const nextNode = this.idxBus.get(this.idxNext, this.#cursor);
            this.idxBus.set(this.idxNext, this.#cursor, newNode);
            this.idxBus.set(this.idxPrevious, newNode, this.#cursor);

            if (this.#cursor === this.#tail) {
                this.#tail = newNode;
            } else {
                this.idxBus.set(this.idxNext, newNode, nextNode);
                this.idxBus.set(this.idxPrevious, nextNode, newNode);
            }
        }
        return value;
    }


    /**
     * Insere um novo nó com o valor especificado imediatamente antes do nó atualmente apontado pelo cursor ativo.
     *
     * Requer que o cursor esteja posicionado em um nó válido. Caso o cursor aponte para a cabeça (head), o novo nó torna-se a nova cabeça da lista. As ligações duplamente encadeadas adjacentes são ajustadas no barramento de índices.
     *
     * @param {*} value Valor a ser armazenado no nó criado.
     * @returns {*|undefined} O valor inserido em caso de sucesso, ou undefined se o cursor atual for UNKNOWN.
     */
    insertBefore(value) {
        if (this.#cursor === UNKNOWN) return undefined;

        const newNode = this.#allocateNode(value);

        if (this.#head === UNKNOWN) {
            this.#head = this.#tail = newNode;
        } else {
            const previousNode = this.idxBus.get(this.idxPrevious, this.#cursor);
            this.idxBus.set(this.idxPrevious, this.#cursor, newNode);
            this.idxBus.set(this.idxNext, newNode, this.#cursor);
            if (this.#cursor === this.#head) {
                this.#head = newNode;
            } else {
                this.idxBus.set(this.idxPrevious, newNode, previousNode);
                this.idxBus.set(this.idxNext, previousNode, newNode);
            }
        }
        return value;
    }


    /**
     * Insere um novo nó no início (cabeça) da lista duplamente encadeada.
     *
     * Cria um nó através do mecanismo de alocação e o posiciona antes do head atual. Se a lista estiver vazia, define tanto head quanto tail para o novo nó. Atualiza o apontador head interno.
     *
     * @param {*} value Valor a ser alocado na nova cabeça da lista.
     * @returns {*} O valor inserido.
     */
    insertHead(value) {
        const newNode = this.#allocateNode(value);
        if (this.#head === UNKNOWN) {
            this.#head = this.#tail = newNode;
        } else {
            this.idxBus.set(this.idxPrevious, this.#head, newNode);
            this.idxBus.set(this.idxNext, newNode, this.#head);
            this.#head = newNode;
        }
        return value;
    }


    /**
     * Insere um novo nó no final (cauda) da lista duplamente encadeada.
     *
     * Cria um novo nó e ajusta os ponteiros de encadeamento a partir da cauda atual. Caso a lista esteja vazia, o novo nó se torna simultaneamente head e tail.
     *
     * @param {*} value Valor a ser armazenado na cauda.
     * @returns {*} O valor inserido.
     */
    insertTail(value) {
        const newNode = this.#allocateNode(value);
        if (this.#head === UNKNOWN) {
            this.#head = this.#tail = newNode;
        } else {
            this.idxBus.set(this.idxNext, this.#tail, newNode);
            this.idxBus.set(this.idxPrevious, newNode, this.#tail);
            this.#tail = newNode;
        }
        return value;
    }


    /**
     * Substitui o valor do nó atualmente apontado pelo cursor ativo.
     *
     * Executa a sobrescrita direta na memória do barramento de dados para a posição indexada pelo cursor atual.
     *
     * @param {*} value Novo valor a ser atribuído ao nó selecionado.
     * @returns {boolean} Retorna true se o valor foi atualizado com sucesso, ou false caso o cursor esteja posicionado em UNKNOWN.
     */
    set(value) {
        if (this.#cursor === UNKNOWN) return false;

        this.dataBus.set(this.values, this.#cursor, value);

        return true;
    }


    /**
     * Remove da lista o nó atualmente apontado pelo cursor ativo.
     *
     * Realiza o desacoplamento das referências next e previous dos nós adjacentes. Se o nó removido for a extremidade superior do barramento de índices, desempilha diretamente da memória; caso contrário, registra o índice desocupado na pilha de livres (freeStack). Os cursores ativos apontados para este nó são redirecionados conforme a direção de avanço selecionada.
     *
     * @param {boolean} [forward=true] Determina a direção para a qual o cursor principal e os cursores coincidentes devem convergir (true para o sucessor, false para o antecessor).
     * @returns {*|undefined} O valor contido no nó removido, ou undefined se o cursor estiver em UNKNOWN.
     */
    delete(forward = true) {
        if (this.#cursor === UNKNOWN) return undefined;
        if (this.#cursor === this.#head) return this.deleteHead(forward);
        if (this.#cursor === this.#tail) return this.deleteTail(forward);

        const oldNode = this.#cursor;
        const nextNode = this.idxBus.get(this.idxNext, this.#cursor);
        const previousNode = this.idxBus.get(this.idxPrevious, this.#cursor);
        const value = this.dataBus.get(this.values, oldNode);

        this.idxBus.set(this.idxNext, previousNode, nextNode);
        this.idxBus.set(this.idxPrevious, nextNode, previousNode);

        if (forward) {
            this.#updateCursors(oldNode, nextNode);
            this.#cursor = nextNode;
        } else {
            this.#updateCursors(oldNode, previousNode);
            this.#cursor = previousNode;
        }

        if (oldNode === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
            this.idxBus.pop(this.idxPrevious);
        } else {
            if (this.idxBus.occupied(this.freeStack) === this.idxBus.length(this.freeStack)) {
                this.idxBus.realloc(this.freeStack);
            }

            this.idxBus.push(this.freeStack, oldNode);
        }

        return value;
    }

    /**
     * Remove da lista o nó imediatamente anterior ao nó atualmente apontado pelo cursor ativo.
     *
     * Delega a remoção para deleteHead se o nó anterior for a cabeça da lista. Desfaz as referências adjacentes no barramento de índices, envia o índice removido para a pilha livre e atualiza os cursores que porventura apontavam para o nó excluído.
     *
     * @param {boolean} [forward=true] Direção de realocação dos cursores que apontavam para o nó deletado.
     * @returns {*|undefined} O valor do nó excluído, ou undefined se o cursor estiver em UNKNOWN.
     */
    deleteBefore(forward = true) {
        if (this.#cursor === UNKNOWN) return undefined;

        const oldNode = this.idxBus.get(this.idxPrevious, this.#cursor);
        if (oldNode === UNKNOWN) return undefined;
        if (oldNode === this.#head) return this.deleteHead(forward);

        const nextNode = this.#cursor;
        const previousNode = this.idxBus.get(this.idxPrevious, oldNode);
        const value = this.dataBus.get(this.values, oldNode);

        this.idxBus.set(this.idxNext, previousNode, nextNode);
        this.idxBus.set(this.idxPrevious, nextNode, previousNode);

        //if (oldNode == this.#cursor) this.#cursor = forward ? nextNode : previousNode;
        this.#updateCursors(oldNode, forward ? nextNode : previousNode);

        if (oldNode === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
            this.idxBus.pop(this.idxPrevious);
        } else {
            if (this.idxBus.occupied(this.freeStack) === this.idxBus.length(this.freeStack)) {
                this.idxBus.realloc(this.freeStack);
            }

            this.idxBus.push(this.freeStack, oldNode);
        }

        return value;
    }

    /**
     * Remove da lista o nó imediatamente posterior ao nó atualmente apontado pelo cursor ativo.
     *
     * Delega para deleteTail caso o nó posterior seja a cauda da lista. Restaura o encadeamento entre o nó corrente e o nó subsequente ao excluído, liberando o índice no pool de reciclagem e reposicionando eventuais cursores afetados.
     *
     * @param {boolean} [forward=true] Direção adotada para atualizar os cursores que referenciavam o nó removido.
     * @returns {*|undefined} O valor do nó removido, ou undefined se o cursor ativo for UNKNOWN.
     */
    deleteAfter(forward = true) {
        if (this.#cursor === UNKNOWN) return undefined;

        const oldNode = this.idxBus.get(this.idxNext, this.#cursor);
        if (oldNode === UNKNOWN) return undefined;
        if (oldNode === this.#tail) return this.deleteTail(forward);

        const nextNode = this.idxBus.get(this.idxNext, oldNode);
        const previousNode = this.#cursor;
        const value = this.dataBus.get(this.values, oldNode);

        this.idxBus.set(this.idxNext, previousNode, nextNode);
        this.idxBus.set(this.idxPrevious, nextNode, previousNode);

        //if (oldNode == this.#cursor) this.#cursor = forward ? nextNode : previousNode
        this.#updateCursors(oldNode, forward ? nextNode : previousNode);

        if (oldNode === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
            this.idxBus.pop(this.idxPrevious);
        } else {
            if (this.idxBus.occupied(this.freeStack) === this.idxBus.length(this.freeStack)) {
                this.idxBus.realloc(this.freeStack);
            }

            this.idxBus.push(this.freeStack, oldNode);
        }

        return value;

    }


    /**
     * Remove o primeiro nó (cabeça) da lista duplamente encadeada.
     *
     * Recupera o valor armazenado, atualiza o ponteiro head para o sucessor direto e limpa a referência reversa. Caso a lista continha apenas um nó, head e tail passam a ser UNKNOWN. Libera o índice na memória e atualiza cursores dependentes.
     *
     * @param {boolean} [forward=true] Direção adotada para redirecionamento do cursor caso estivesse posicionado na cabeça removida.
     * @returns {*|undefined} O valor contido no nó desfeito, ou undefined caso a lista esteja vazia.
     */
    deleteHead(forward = true) {
        if (this.#head === UNKNOWN) {
            return undefined;
        }

        const oldNode = this.#head;
        const previousNode = UNKNOWN;
        const value = this.dataBus.get(this.values, oldNode);

        let nextNode;
        if (this.#head === this.#tail) {
            nextNode = UNKNOWN;
            this.#tail = UNKNOWN;
        } else {
            nextNode = this.idxBus.get(this.idxNext, oldNode);
            this.idxBus.set(this.idxPrevious, nextNode, UNKNOWN);
        }

        this.#head = nextNode;
        if (this.#cursor === oldNode) this.#cursor = forward ? nextNode : previousNode;
        this.#updateCursors(oldNode, forward ? nextNode : previousNode);

        if (oldNode === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
            this.idxBus.pop(this.idxPrevious);
        } else {
            if (this.idxBus.occupied(this.freeStack) === this.idxBus.length(this.freeStack)) {
                this.idxBus.realloc(this.freeStack);
            }

            this.idxBus.push(this.freeStack, oldNode);
        }

        return value;
    }


    /**
     * Remove o último nó (cauda) da lista duplamente encadeada.
     *
     * Obtém o valor presente na cauda, redefine o ponteiro tail para o antecessor imediato e ajusta o encadeamento. Caso o cursor estivesse apontado para a cauda, é reatribuído conforme a direção informada. O índice é devolvido para a pilha livre ou desempilhado da memória.
     *
     * @param {boolean} [forward=true] Direção adotada para a migração dos cursores que coincidiam com a cauda.
     * @returns {*|undefined} O valor do nó desfeito, ou undefined caso a lista esteja vazia.
     */
    deleteTail(forward = true) {
        if (this.#tail === UNKNOWN) {
            return undefined;
        }

        const oldNode = this.#tail;
        const nextNode = UNKNOWN;
        const value = this.dataBus.get(this.values, oldNode);

        let previousNode;
        if (this.#head === this.#tail) {
            previousNode = UNKNOWN;
            this.#head = UNKNOWN;
        } else {
            previousNode = this.idxBus.get(this.idxPrevious, oldNode);
            this.idxBus.set(this.idxNext, previousNode, nextNode);
        }

        this.#tail = previousNode;
        if (this.#cursor === oldNode) this.#cursor = forward ? previousNode : nextNode;
        this.#updateCursors(oldNode, forward ? previousNode : nextNode);

        if (oldNode === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
            this.idxBus.pop(this.idxPrevious);
        } else {
            if (this.idxBus.occupied(this.freeStack) === this.idxBus.length(this.freeStack)) {
                this.idxBus.realloc(this.freeStack);
            }
            this.idxBus.push(this.freeStack, oldNode);
        }

        return value;
    }

    /**
     * Avança o cursor ativo para o próximo nó da lista.
     *
     * Caso o cursor esteja indefinido (UNKNOWN), ele é posicionado na cabeça (head). Se já estiver na cauda (tail), o avanço para a cabeça só ocorre caso a lista tenha sido configurada como cíclica; caso não seja cíclica, o avanço é barrado e a operação retorna false.
     *
     * @returns {boolean} Retorna true se o cursor foi movido com sucesso para um nó válido; false se a lista estiver vazia ou se atingiu o fim de uma lista não cíclica.
     */
    next() {
        if (this.#tail === this.#head && this.#head == UNKNOWN) return false;

        if (this.#cursor === UNKNOWN) {
            this.#cursor = this.#head;
        } else {
            if (this.#cyclic) {
                if (this.#cursor === this.#tail) {
                    this.#cursor = this.#head;
                } else {
                    this.#cursor = this.idxBus.get(this.idxNext, this.#cursor);
                }
            } else {
                if (this.#cursor === this.#tail) {
                    return false;
                } else {
                    this.#cursor = this.idxBus.get(this.idxNext, this.#cursor);
                }
            }
        }

        return true;
    }

    /**
     * Retrocede o cursor ativo para o nó anterior da lista.
     *
     * Caso o cursor esteja indefinido (UNKNOWN), posiciona-se diretamente na cauda (tail). Se a lista for cíclica e o cursor estiver na cabeça, retrocede para a cauda. Caso o cursor esteja na cauda em listas não cíclicas, a navegação não avança recursivamente para trás e retorna false.
     *
     * @returns {boolean} Retorna true se o cursor recuou para um nó válido; false se a lista estiver vazia ou se a condição de contorno não cíclica for atingida.
     */
    previous() {
        if (this.#tail === this.#head && this.#head == UNKNOWN) return false;

        if (this.#cursor === UNKNOWN) {
            this.#cursor = this.#tail;
        } else {
            if (this.#cyclic) {
                if (this.#cursor === this.#head) {
                    this.#cursor = this.#tail;
                } else {
                    this.#cursor = this.idxBus.get(this.idxPrevious, this.#cursor);
                }
            } else {
                if (this.#cursor === this.#head) {
                    return false;
                } else {
                    this.#cursor = this.idxBus.get(this.idxPrevious, this.#cursor);
                }
            }
        }

        return true;
    }


    /**
     * Consulta o valor do nó posterior ao cursor ativo sem deslocar a posição do cursor.
     *
     * Se o cursor estiver em UNKNOWN, inspeciona o valor da cabeça. Se o cursor estiver na cauda, retorna o valor da cabeça se a lista for cíclica, ou undefined caso contrário.
     *
     * @returns {*|undefined} O valor do nó posterior, ou undefined se não houver sucessor ou a lista estiver vazia.
     */
    peekAfter() {
        if (this.#head === UNKNOWN) return undefined;

        if (this.#cursor === UNKNOWN) {
            return this.dataBus.get(this.values, this.#head);
        }

        if (this.#cursor === this.#tail) {
            return this.#cyclic ? this.dataBus.get(this.values, this.#head) : undefined;
        }

        const idx = this.idxBus.get(this.idxNext, this.#cursor);
        return this.dataBus.get(this.values, idx);
    }

    /**
     * Consulta o valor do nó anterior ao cursor ativo sem alterar a posição do cursor.
     *
     * Se o cursor estiver em UNKNOWN, inspeciona o valor da cauda. Se o cursor estiver na cabeça, retorna o valor da cauda caso a lista seja cíclica, ou undefined caso contrário.
     *
     * @returns {*|undefined} O valor do nó anterior, ou undefined se não houver antecessor acessível ou a lista estiver vazia.
     */
    peekBefore() {
        if (this.#tail === UNKNOWN) return undefined;

        if (this.#cursor === UNKNOWN) {
            return this.dataBus.get(this.values, this.#tail);
        }

        if (this.#cursor === this.#head) {
            return this.#cyclic ? this.dataBus.get(this.values, this.#tail) : undefined;
        }

        const idx = this.idxBus.get(this.idxPrevious, this.#cursor);
        return this.dataBus.get(this.values, idx);
    }

    /**
     * Redefine o cursor ativo para o estado neutro/indefinido (UNKNOWN).
     *
     * Não altera as referências da lista nem desaloca nós, apenas reinicializa o apontamento do cursor corrente.
     *
     * @returns {void}
     */
    reset() {
        this.#cursor = UNKNOWN;
    }


    /**
     * Limpa integralmente a lista encadeada, desalocando todos os blocos de memória e reinicializando as estruturas internas.
     *
     * Libera os segmentos ocupados nos barramentos dataBus e idxBus, executa a coleta de fragmentos (gc) e aloca novos blocos limpos para valores, ponteiros e pilhas de cursores.
     *
     * @param {boolean} [cyclic=this.#cyclic] Permite redefinir a propriedade de ciclicidade da lista limpa. Por padrão, mantém a configuração anterior.
     * @returns {void}
     */
    clear(cyclic = this.#cyclic) {
        this.#cyclic = cyclic;
        this.#head = UNKNOWN;
        this.#tail = UNKNOWN;
        this.#cursor = UNKNOWN;
        this.#cursorIdx = 0;
        this.dataBus.free(this.values);
        this.idxBus.free(this.idxNext);
        this.idxBus.free(this.idxPrevious);
        this.idxBus.free(this.freeStack);
        this.idxBus.free(this.cursorStack);
        this.idxBus.free(this.cursorFreeStack);

        this.dataBus.gc();
        this.idxBus.gc();

        this.values = this.dataBus.alloc();
        this.idxNext = this.idxBus.alloc();
        this.idxPrevious = this.idxBus.alloc();
        this.freeStack = this.idxBus.alloc();
        this.cursorStack = this.idxBus.alloc();
        this.cursorFreeStack = this.idxBus.alloc();
        this.idxBus.push(this.cursorStack, UNKNOWN);
    }


    /**
     * Registra e aloca um novo cursor secundário independente para a lista.
     *
     * Reaproveita identificadores de cursores desativados através de cursorFreeStack ou expande cursorStack se necessário. O novo cursor é inicializado apontando para UNKNOWN.
     *
     * @returns {number} O identificador numérico (índice na pilha de cursores) atribuído ao novo cursor.
     */
    createCursor() {
        if (this.idxBus.occupied(this.cursorFreeStack) > 0) {
            const cursor = this.idxBus.pop(this.cursorFreeStack);
            this.idxBus.set(this.cursorStack, cursor, UNKNOWN);
            return cursor;
        }

        const cursor = this.idxBus.occupied(this.cursorStack);
        if (cursor === this.idxBus.length(this.cursorStack)) this.idxBus.realloc(this.cursorStack);
        this.idxBus.push(this.cursorStack, UNKNOWN);
        return cursor;
    }

    /**
     * Desativa e desaloca um cursor secundário previamente criado.
     *
     * Não permite a exclusão do cursor principal (índice 0). O cursor excluído é marcado com DISABLED e seu índice é adicionado à pilha de cursores livres para reciclagem futura. Caso o cursor ativo no momento seja o removido, o cursor principal (0) é restaurado como ativo.
     *
     * @param {number} cursor Identificador inteiro do cursor a ser removido (deve ser maior que zero).
     * @returns {boolean} Retorna true se o cursor foi desativado com sucesso; false se for um identificador inválido ou já desativado.
     */
    deleteCursor(cursor) {
        const length = this.idxBus.occupied(this.cursorStack);
        if (!Number.isInteger(cursor) || cursor <= 0 || cursor >= length) return false;
        if (this.idxBus.get(this.cursorStack, cursor) === DISABLED) return false;

        this.idxBus.set(this.cursorStack, cursor, DISABLED);

        if (this.#cursorIdx === cursor) {
            this.#cursorIdx = 0;
            this.#cursor = this.idxBus.get(this.cursorStack, 0);
        }

        if (cursor === length - 1) {
            this.idxBus.pop(this.cursorStack);
        } else {
            if (this.idxBus.occupied(this.cursorFreeStack) === this.idxBus.length(this.cursorFreeStack)) {
                this.idxBus.realloc(this.cursorFreeStack);
            }
            this.idxBus.push(this.cursorFreeStack, cursor);
        }

        return true;
    }


    /**
     * Altera o cursor em foco na instância, tornando ativo o cursor indicado pelo identificador.
     *
     * Salva o estado do cursor corrente na pilha de cursores e carrega a posição indexada pelo identificador fornecido.
     *
     * @param {number} cursor Identificador inteiro do cursor a ser ativado.
     * @returns {boolean} Retorna true se o cursor foi ativado com sucesso; false caso o índice informado seja inválido ou o cursor esteja desabilitado.
     */
    setCursor(cursor) {
        if (cursor === this.#cursorIdx) return true;
        const length = this.idxBus.occupied(this.cursorStack);
        if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return false;

        const state = this.idxBus.get(this.cursorStack, cursor);
        if (state === DISABLED) return false;

        this.idxBus.set(this.cursorStack, this.#cursorIdx, this.#cursor);
        this.#cursorIdx = cursor;
        this.#cursor = state;

        return true;
    }


    /**
     * Cria uma duplicata independente de um cursor existente, copiando a sua posição atual de nó apontado.
     *
     * Aloca um novo cursor através de createCursor() e espelha nele a referência apontada pelo cursor informado.
     *
     * @param {number} cursor Identificador do cursor a ser clonado.
     * @returns {number|undefined} O identificador do novo cursor clonado, ou undefined se o cursor de origem for inválido ou estiver desabilitado.
     */
    cloneCursor(cursor) {
        const length = this.idxBus.occupied(this.cursorStack);
        if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return undefined;
        if (this.idxBus.get(this.cursorStack, cursor) === DISABLED) return undefined;

        const state = cursor === this.#cursorIdx ? this.#cursor : this.idxBus.get(this.cursorStack, cursor);
        const clone = this.createCursor();
        this.idxBus.set(this.cursorStack, clone, state);
        return clone;
    }


    /**
     * Serializa o estado estrutural e os blocos de memória da lista em um pacote binário compactado utilizando CBOR.
     *
     * Salva a lista completa (valores, apontadores head/tail, ciclicidade e pilha de índices livres). Opcionalmente exporta as estruturas de múltiplos cursores se configurado via opções.
     *
     * @param {{cursors?: boolean}} [options={cursors:false}] Opções de exportação; se cursors for true, inclui a pilha e o estado dos cursores secundários.
     * @returns {Uint8Array} Buffer binário contendo a estrutura serializada em CBOR.
     */
    dump(options = { cursors: false, }) {
        this.idxBus.set(this.cursorStack, this.#cursorIdx, this.#cursor);
        return encode({
            format: "DoubledLinkedList",
            version: 1,
            cyclic: this.#cyclic,
            type: this.dataBus.wordType,
            head: this.#head,
            tail: this.#tail,
            cursors: options.cursors,
            cursorIdx: options.cursors ? this.#cursorIdx : 0,
            cursor: this.#cursor,
            data: {
                values: this.dataBus.dump(this.values)
            },
            indexes: {
                idxNext: this.idxBus.dump(this.idxNext),
                idxPrevious: this.idxBus.dump(this.idxPrevious),
                freeStack: this.idxBus.dump(this.freeStack),
                ...(options.cursors && {
                    cursorStack: this.idxBus.dump(this.cursorStack),
                    cursorFreeStack: this.idxBus.dump(this.cursorFreeStack)
                })
            }
        });
    }

    /**
     * Reconstrói uma instância de DoubledLinkedList a partir de um pacote serializado gerado por dump().
     *
     * Utiliza internamente o token privado para invocar a sobrecarga de restauração do construtor.
     *
     * @param {Uint8Array|Buffer} data Pacote binário CBOR previamente serializado por dump().
     * @param {{cursors?: boolean}} [options={cursors:false}] Opções de importação dos cursores.
     * @param {Balloc} [memory] Instância de Balloc compartilhada opcional para acomodar os dados.
     * @returns {DoubledLinkedList} Uma nova instância da lista restaurada ao estado persistido.
     * @throws {TypeError} Lançado caso a validação do formato ou da versão do pacote falhe.
     */
    static load(data, options = { cursors: false, }, memory) {
        return new DoubledLinkedList(DoubledLinkedList.#token, data, options, memory);
    }


    /**
     * Obtém o valor armazenado no nó atualmente apontado pelo cursor ativo.
     *
     * @returns {*|undefined} O valor no nó selecionado pelo cursor, ou undefined se o cursor estiver indefinido (UNKNOWN).
     */
    get current() {
        return this.#cursor === UNKNOWN ? undefined : this.dataBus.get(this.values, this.#cursor);
    }

    /**
     * Obtém o valor contido no último nó (cauda) da lista encadeada.
     *
     * @returns {*|undefined} O valor da cauda, ou undefined caso a lista esteja vazia.
     */
    get tail() {
        return this.#tail === UNKNOWN ? undefined : this.dataBus.get(this.values, this.#tail);
    }


    /**
     * Indica se a lista está configurada para navegação cíclica (circular).
     *
     * @returns {boolean} true se a lista for cíclica; caso contrário, false.
     */
    get isCyclic() {
        return this.#cyclic;
    }


    /**
     * Calcula a quantidade de nós ativos presentes na lista duplamente encadeada.
     *
     * Computada deduzindo o total de nós na pilha de livres da quantidade total alocada no barramento de índices.
     *
     * @returns {number} O total de nós válidos e ativos na lista.
     */
    get length() {
        return this.idxBus.occupied(this.idxNext) - this.idxBus.occupied(this.freeStack);
    }
}

export class DoubledLinkedListFactory {


    /**
     * Inicializa uma fábrica de listas duplamente encadeadas com uma instância compartilhada do gerenciador de memória Balloc.
     *
     * Valida os limites de tamanho da memória e metadados, inicializando o barramento principal de armazenamento.
     *
     * @param {number} [memSize=128] Capacidade de memória em blocos alocada para o Balloc compartilhado (entre 2 e 0x80000000).
     * @param {string} [bucketSize="32u"] Definição dos baldes de armazenamento (tipo primitivo suportado pelo Balloc).
     * @param {number} [metadataSize=64] Espaço alocado para os cabeçalhos de metadados da memória.
     * @throws {RangeError} Lançado se memSize ou metadataSize não forem inteiros válidos dentro da faixa permitida.
     */
    constructor(memSize = 128, bucketSize = "32u", metadataSize = 64) {
        for (const [name, value] of Object.entries({ memSize, metadataSize })) {
            if (!Number.isSafeInteger(value) || value < (name === "metadataSize" ? 16 : 2) || value > 0x80000000) {
                throw new RangeError(`${name} deve ser um inteiro válido dentro da faixa permitida.`);
            }
        }
        this.memory = new Balloc(memSize, bucketSize, metadataSize);
    }


    /**
     * Cria uma nova instância de DoubledLinkedList vinculada ao barramento de memória gerenciado por esta fábrica.
     *
     * @param {boolean} [cyclic=false] Define se a lista criada terá comportamento cíclico durante a navegação.
     * @returns {DoubledLinkedList} Nova lista duplamente encadeada instanciada sobre a memória compartilhada da fábrica.
     */
    createDoubledLinkedList(cyclic = false) {
        return new DoubledLinkedList(cyclic, null, null, null, this.memory);
    }


    /**
     * Restaura uma lista duplamente encadeada a partir de dados serializados em CBOR, associando-a à memória da fábrica.
     *
     * @param {Uint8Array|Buffer} data Pacote binário exportado via dump().
     * @param {{cursors?: boolean}} [options={cursors:false}] Opções de importação dos cursores.
     * @returns {DoubledLinkedList} Instância reconstituída da lista encadeada.
     * @throws {TypeError} Se o formato do pacote for incompatível ou corrompido.
     */
    loadDoubledLinkedList(data, options = { cursors: false, }) {
        return DoubledLinkedList.load(data, options, this.memory);
    }
}

/**
 * Representa uma falha ocorrida durante a desserialização ou restauração
 * de uma instância de DoubledLinkedList.
 *
 * Esta exceção permite distinguir erros de reconstrução de estruturas
 * serializadas de outras falhas operacionais da DoubledLinkedList.
 *
 * @extends Error
 */
export class DoubledLinkedListDeserializationError extends Error {
    /**
     * Inicializa uma nova instância de erro para falhas ocorridas durante a desserialização de listas duplamente encadeadas.
     *
     * @param {string} message Mensagem descritiva da falha de desserialização.
     * @param {ErrorOptions} [options] Opções de erro adicionais, incluindo a causa (`cause`) original do erro.
     */
    constructor(message, options) {
        super(message, options);
        this.name = "DoubledLinkedListDeserializationError";
    }
}