import Balloc from "balloc";
import { decode, encode } from 'cbor-x';

const UNKNOWN = 0xFFFFFFFF >>> 0;
const DISABLED = 0xFFFFFFFE >>> 0;

export class LinkedList {
    #cyclic = false;
    #head = UNKNOWN;
    #tail = UNKNOWN;
    #cursor = UNKNOWN;
    #cursorIdx = 0;
    static #token = Symbol("SingledLinkedList");

    /**
     * Inicializa uma nova lista encadeada simples ou desserializa uma instância pré-existente.
     *
     * Opera sob duas assinaturas distintas determinadas pelo primeiro argumento (`arg1`):
     * 1. Restauração interna: quando `arg1` corresponde ao símbolo privado `#token` (invocado via `LinkedList.load`), os argumentos subsequentes são interpretados como o payload binário serializado por `dump()`, opções de restauração e alocador de memória compartilhado.
     * 2. Construção pública: quando `arg1` não é o token privado, inicializa uma nova lista vazia com suporte opcional a navegação cíclica e configuração customizada de alocadores `Balloc`.
     *
     * @overload
     * @param {symbol} token Token privado da classe que autoriza a restauração interna.
     * @param {Buffer | Uint8Array} datapack Pacote de dados serializado gerado por `dump()`.
     * @param {{cursors?: boolean}} [options={cursors:false}] Define se os cursores registrados no pacote devem ser restaurados.
     * @param {Balloc} [memory] Instância compartilhada de `Balloc` para armazenamento dos valores. Se omitida, uma nova instância é alocada.
     *
     * @overload
     * @param {boolean} [cyclic=false] Define se a travessia de nós deve operar em modo cíclico ao atingir a cauda.
     * @param {number} [memSize=128] Capacidade inicial de memória (em bytes) do alocador de valores.
     * @param {string} [bucketSize="32u"] tipo dos valores do nós com os seguintes entradas aceitas:
     * | Inteiro com sinal | Inteiro sem sinal | Ponto flutuante |
     * | --- | --- | --- |
     * | `8i` | `8u` |  |
     * | `16i` | `16u` |  |
     * | `32i` | `32u` | `32f` |
     * | `64i` | `64u` | `64f` |
     * *O tipo de meia-precisão (`16f`), por ser uma adição recente que ainda passa por consolidação nas especificações e *runtimes* de JavaScript, ainda não tem suporte garantido pelo Balloc. Embora o tipo esteja presente na biblioteca, sua disponibilidade pode ser incerta para uso no seu projeto.*     
     * @param {number} [metadataSize=64] Espaço reservado para metadados no alocador de valores.
     * @param {Balloc} [memory] Instância externa de `Balloc` compartilhada para dados. Se omitida, uma nova é instanciada.
     *
     * @param {*} [arg1] Indicador cíclico booleano ou token privado de desserialização.
     * @param {*} [arg2] Capacidade inicial de memória em bytes ou pacote serializado.
     * @param {*} [arg3] Tipo de bucket do alocador ou opções de desserialização `{cursors?: boolean}`.
     * @param {*} [arg4] Metadados em bytes ou alocador compartilhado durante restauração.
     * @param {*} [arg5] Instância de Balloc compartilhada durante construção normal.
     * @throws {TypeError} Se invocado publicamente e `arg1` não for booleano, `null` ou `undefined`.
     * @throws {LinkedListDeserializationError} Quando o pacote de restauração for incompatível, corrompido ou de versão diferente de 1.
     */
    constructor(arg1, arg2, arg3, arg4, arg5) {
        if (arg1 === LinkedList.#token) {
            try {
                const pack = decode(arg2);
                if (pack.format !== "LinkedList") throw new TypeError(`Não é possivel ler a estrutura. Esperada LinkedList, rebecida v${pack.format ?? "null"}.`);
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
                this.freeStack = this.idxBus.load(pack.indexes.freeStack);
                this.cursorStack = cursors ? this.idxBus.load(pack.indexes.cursorStack) : this.idxBus.alloc();
                this.cursorFreeStack = cursors ? this.idxBus.load(pack.indexes.cursorFreeStack) : this.idxBus.alloc();
                if (!cursors) this.idxBus.push(this.cursorStack, UNKNOWN);
                return;
            } catch (e) {
                throw new LinkedListDeserializationError("Não foi possivel desserializar o pacote de dados. Mais detalhes em cause...", { cause: e });
            }
        } else {
            if (arg1 !== null && arg1 !== undefined && typeof arg1 !== "boolean") {
                throw new TypeError("O argumento deve ser boolean, null ou undefined.");
            }
            this.dataBus = arg5 ?? new Balloc(arg2 ?? 128, arg3 ?? "32u", arg4 ?? 64);
            this.idxBus = new Balloc(this.dataBus.size, "32u", this.dataBus.headerSize);
            this.#cyclic = arg1 ?? false;
            this.values = this.dataBus.alloc();
            this.idxNext = this.idxBus.alloc();
            this.freeStack = this.idxBus.alloc();
            this.cursorStack = this.idxBus.alloc();
            this.cursorFreeStack = this.idxBus.alloc();
            this.idxBus.push(this.cursorStack, UNKNOWN);
        }
    }

    /**
     * Recupera um índice de nó anteriormente liberado para reutilização imediata.
     *
     * Consulta a pilha `freeStack` mantida no alocador de índices (`idxBus`). Se houver
     * posições recicladas registradas, extrai o último índice desocupado; caso contrário,
     * sinaliza ausência de reciclagem retornando o valor sentinela `UNKNOWN`.
     *
     * @private
     * @returns {number} O identificador inteiro de um nó desocupado pronto para reutilização, ou a constante sentinela `UNKNOWN` (0xFFFFFFFF) quando não há reciclagem disponível.
     */
    #recycleNode() {
        return this.idxBus.occupied(this.freeStack) > 0 ? this.idxBus.pop(this.freeStack) : UNKNOWN;
    }

    /**
     * Aloca logicamente uma posição para abrigar um novo elemento na estrutura da lista.
     *
     * Inicialmente invoca `#recycleNode()` para reaproveitar índices desalocados. Caso não
     * haja nós na pilha de reciclagem, valida a necessidade de redimensionamento (`realloc`)
     * nos barramentos `dataBus` e `idxBus`. Em seguida, define o conteúdo em `values` e
     * reseta a ligação do nó subsequente em `idxNext` para o sentinela `UNKNOWN`.
     *
     * @private
     * @param {*} value Valor a ser gravado no nó alocado.
     * @returns {number} O índice do nó alocado dentro dos barramentos de memória.
     */
    #allocateNode(value) {
        let idx = this.#recycleNode();
        if (idx === UNKNOWN) {
            if (this.dataBus.occupied(this.values) === this.dataBus.length(this.values)) {
                this.dataBus.realloc(this.values);
                this.idxBus.realloc(this.idxNext);
            }
            idx = this.idxBus.occupied(this.idxNext);
            this.dataBus.push(this.values, value);
            this.idxBus.push(this.idxNext, UNKNOWN);
        } else {
            this.dataBus.set(this.values, idx, value);
            this.idxBus.set(this.idxNext, idx, UNKNOWN);
        }
        return idx;
    }

    /**
     * Varre todos os cursores ativos da lista e remapeia referências que apontem para um nó específico.
     *
     * Utilizado primariamente durante operações de remoção (`delete`, `deleteFirst`) para assegurar
     * que cursores secundários apontando para nós removidos sejam sincronizados para o nó subsequente
     * ou marcados como `UNKNOWN` caso não haja substituto válido. Ignora entradas marcadas como `DISABLED`.
     *
     * @private
     * @param {number} idx Identificador do nó que está sendo modificado ou removido.
     * @param {number} newIdx Novo nó para o qual os cursores afetados devem apontar (podendo ser `UNKNOWN`).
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
     * Insere um novo nó imediatamente após o nó atualmente selecionado
     * pelo cursor ativo.
     *
     * A operação insere um valor somente quando a lista estiver vazia. 
     * Caso contrário, não realiza nenhuma alteração e retorna `undefined`.
     *
     * Quando o cursor estiver posicionado, aloca um novo nó e o insere
     * entre o nó atual e seu sucessor, atualizando as conexões em `idxNext`.
     * Se o nó atual for a cauda (`tail`), o novo nó passa a ser a nova cauda.
     *
     * Não altera a posição do cursor ativo nem dos demais cursores.
     *
     * @param {*} value Valor a ser inserido após o nó selecionado.
     * @returns {*} O mesmo valor fornecido em `value`, ou `undefined` se
     * a inserção não puder ser realizada.
     */
    insertNext(value) {
        if (this.#cursor === UNKNOWN) {
            return this.#head === UNKNOWN ? this.insertTail(value): undefined;
        }
        const idx = this.#allocateNode(value);
        const next = this.idxBus.get(this.idxNext, this.#cursor);

        this.idxBus.set(this.idxNext, idx, next);
        this.idxBus.set(this.idxNext, this.#cursor, idx);

        if (this.#tail === this.#cursor) {
            this.#tail = idx;
        }

        return value;
    }

    /**
     * Adiciona um novo elemento ao final (cauda) da lista encadeada.
     *
     * Aloca um novo nó através de `#allocateNode(value)`. Caso a lista esteja vazia (`head === UNKNOWN`),
     * o novo nó se torna simultaneamente a cabeça (`head`) e a cauda (`tail`). Se a lista já contiver
     * elementos, o sucessor da cauda atual é configurado para apontar para o novo nó e a cauda interna
     * é atualizada para este índice.
     *
     * A posição do cursor corrente não é alterada por esta operação.
     *
     * @param {*} value O dado a ser armazenado no nó.
     * @returns {*} O mesmo valor fornecido no parâmetro `value`.
     */
    insertTail(value) {
        const idx = this.#allocateNode(value);
        if (this.#head === UNKNOWN) {
            this.#head = this.#tail = idx;
        } else {
            this.idxBus.set(this.idxNext, this.#tail, idx);
            this.#tail = idx;
        }
        return value;
    }

    /**
     * Adiciona um novo elemento no início (cabeça) da lista encadeada.
     *
     * Se a lista estiver vazia, delega a inclusão para o método `insert(value)`. Caso contrário,
     * aloca um novo nó, faz com que ele aponte para a cabeça atual da lista e atualiza a cabeça
     * para o novo índice alocado.
     *
     * O posicionamento dos cursores existentes permanece inalterado.
     *
     * @param {*} value O dado a ser inserido na primeira posição da lista.
     * @returns {*} O mesmo valor fornecido no parâmetro `value`.
     */
    insertHead(value) {
        if (this.#head === UNKNOWN) {
            return this.insertTail(value);
        }
        const idx = this.#allocateNode(value);
        this.idxBus.set(this.idxNext, idx, this.#head);
        this.#head = idx;
        return value;
    }

    /**
     * Sobrescreve o conteúdo do nó atualmente selecionado pelo cursor ativo.
     *
     * A alteração ocorre in-place no bloco de memória de dados (`dataBus`), sem impactar
     * a topologia da lista, encadeamentos ou ponteiros de cursores.
     *
     * @param {*} value O novo valor a ser atribuído ao nó apontado pelo cursor ativo.
     * @returns {boolean} Retorna `true` se o valor foi atualizado com sucesso, ou `false` se o cursor não estiver selecionando um nó válido (`UNKNOWN`).
     */
    set(value) {
        if (this.#cursor === UNKNOWN) return false;

        this.dataBus.set(this.values, this.#cursor, value);

        return true;
    }

    /**
     * Remove o elemento posicionado imediatamente após o cursor ativo da lista.
     *
     * Identifica o nó sucessor ao nó apontado pelo cursor corrente. Desconecta-o da cadeia lógica
     * ajustando o ponteiro de próximo nó do cursor ativo. Se o nó removido for a cauda da lista,
     * a cauda é redefinida para o nó do cursor atual.
     *
     * Os cursores que porventura estiverem apontando para o nó removido são redirecionados para
     * o elemento posterior (ou para a cabeça, caso a lista opere em modo cíclico e atinja o final).
     * Se o nó desalocado estiver no fim físico da alocação contígua, ocorre pop; caso contrário,
     * o índice é adicionado à pilha de nós livres (`freeStack`).
     *
     * @returns {*} O valor contido no nó removido, ou `undefined` caso o cursor esteja desposicionado (`UNKNOWN`) ou posicionado na cauda da lista.
     */
    deleteNext() {
        if (this.#cursor === UNKNOWN || this.#cursor === this.#tail) {
            return undefined;
        }

        const idx = this.idxBus.get(this.idxNext, this.#cursor);
        const value = this.dataBus.get(this.values, idx);
        const next = this.idxBus.get(this.idxNext, idx);

        this.#updateCursors(idx, this.#cyclic && next === this.#tail ? this.#head : next);

        this.idxBus.set(this.idxNext, this.#cursor, next);

        // Atualiza a cauda independentemente de como o nó será liberado.
        if (this.#tail === idx) {
            this.#tail = this.#cursor;
        }

        if (idx === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
        } else {
            if (
                this.idxBus.occupied(this.freeStack) ===
                this.idxBus.length(this.freeStack)
            ) {
                this.idxBus.realloc(this.freeStack);
            }

            this.idxBus.push(this.freeStack, idx);
        }

        return value;
    }

    /**
     * Remove o primeiro elemento (`head`) da lista encadeada.
     *
     * Desconecta a cabeça atual, promovendo seu sucessor a nova cabeça. Se a lista contiver apenas
     * um elemento, a estrutura é completamente esvaziada e `head`, `tail` e o cursor ativo passam
     * a ser `UNKNOWN`.
     *
     * Cursores apontando para o nó removido são atualizados para apontar para o novo `head` via `#updateCursors`.
     * O índice de memória é reciclado para a pilha `freeStack` ou removido fisicamente se estiver no topo.
     *
     * @returns {*} O valor que estava armazenado no primeiro nó, ou `undefined` caso a lista esteja vazia.
     */
    deleteHead() {
        if (this.#head === UNKNOWN) {
            return undefined;
        }

        const idx = this.#head;
        const value = this.dataBus.get(this.values, idx);
        const next = this.idxBus.get(this.idxNext, idx);

        // Os cursores que apontavam para o nó removido passam para o sucessor.
        this.#updateCursors(idx, next);

        if (idx === this.#tail) {
            this.#head = UNKNOWN;
            this.#tail = UNKNOWN;
            this.#cursor = UNKNOWN;
        } else {
            this.#head = next;

            if (this.#cursor === idx) {
                this.#cursor = next;
            }
        }

        if (idx === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
        } else {
            if (
                this.idxBus.occupied(this.freeStack) ===
                this.idxBus.length(this.freeStack)
            ) {
                this.idxBus.realloc(this.freeStack);
            }

            this.idxBus.push(this.freeStack, idx);
        }

        return value;
    }

    /**
     * Move o cursor ativo para o próximo nó da lista encadeada.
     *
     * Se o cursor estiver desposicionado (`UNKNOWN`), o método o inicializa na cabeça da lista (`head`).
     * Se já estiver posicionado:
     * - Em listas com navegação cíclica (`isCyclic === true`), atingir a cauda (`tail`) faz o cursor retornar para a cabeça (`head`).
     * - Em listas lineares normais, tentar avançar além da cauda falha e mantém o cursor na cauda.
     *
     * @returns {boolean} `true` se o cursor avançou para um nó válido; `false` se a lista estiver vazia ou se não houver próximo nó em modo linear.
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
     * Consulta o valor do próximo nó da lista segundo a trajetória do cursor, sem alterar a posição do cursor ativo.
     *
     * - Se a lista estiver vazia, retorna `undefined`.
     * - Se o cursor estiver desposicionado (`UNKNOWN`), retorna o valor da cabeça (`head`), pois é o próximo nó a ser visitado por `next()`.
     * - Se o cursor estiver na cauda (`tail`): retorna o valor da cabeça (`head`) caso a lista seja cíclica, ou `undefined` em modo linear.
     * - Nos demais cenários, inspeciona o nó sucessor e retorna seu respectivo valor.
     *
     * @returns {*} O valor do nó subsequente na navegação, ou `undefined` caso não haja próximo nó acessível.
     */
    peek() {
        if (this.#head === UNKNOWN) return undefined;

        if (this.#cursor === UNKNOWN) {
            return this.head;
        }

        if (this.#cursor === this.#tail) {
            return this.#cyclic ? this.head : undefined;
        }

        const idx = this.idxBus.get(this.idxNext, this.#cursor);
        return this.dataBus.get(this.values, idx);
    }

    /**
     * Redefine o cursor ativo para o estado desposicionado.
     *
     * Atribui o estado sentinela `UNKNOWN` ao cursor corrente. Consequentemente, uma chamada
     * subsequente a `current` retornará `undefined` e uma invocação de `next()` reiniciará a iteração
     * a partir da cabeça da lista.
     *
     * @returns {void}
     */
    reset() {
        this.#cursor = UNKNOWN;
    }

    /**
     * Esvazia completamente a lista encadeada e redefine as estruturas internas de memória.
     *
     * Libera todos os blocos no `dataBus` e `idxBus`, invoca a coleta de lixo (`gc`) em ambos os
     * barramentos e realoca os blocos para os valores, listas de nós e cursores. Reseta os ponteiros de
     * `head`, `tail` e cursores para o estado inicial.
     *
     * @param {boolean} [cyclic=this.#cyclic] Define se a lista resultante manterá ou alterará a característica cíclica de iteração.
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
        this.idxBus.free(this.freeStack);
        this.idxBus.free(this.cursorStack);
        this.idxBus.free(this.cursorFreeStack);

        this.dataBus.gc();
        this.idxBus.gc();

        this.values = this.dataBus.alloc();
        this.idxNext = this.idxBus.alloc();
        this.freeStack = this.idxBus.alloc();
        this.cursorStack = this.idxBus.alloc();
        this.cursorFreeStack = this.idxBus.alloc();
        this.idxBus.push(this.cursorStack, UNKNOWN);
    }

    /**
     * Registra um novo cursor independente para navegação na lista.
     *
     * Tenta reaproveitar posições desativadas na pilha de cursores livres (`cursorFreeStack`).
     * Caso não haja identificadores reciclados, aloca uma nova posição no barramento de índices.
     * O cursor recém-criado é inicializado no estado desposicionado (`UNKNOWN`).
     *
     * @returns {number} O identificador numérico (ID) do cursor criado.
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
     * Desativa e libera um cursor secundário da lista.
     *
     * O cursor primário padrão (ID 0) não pode ser excluído. Se o cursor removido for o cursor atualmente
     * ativo, o foco é transferido de volta para o cursor padrão 0. O identificador removido é reciclado para
     * `cursorFreeStack` ou desalocado via pop.
     *
     * @param {number} cursor Identificador numérico do cursor a ser desativado.
     * @returns {boolean} Retorna `true` se o cursor foi excluído com sucesso; `false` se o identificador for inválido, for o cursor padrão (0) ou já estiver inativo.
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
     * Altera o cursor ativo para o cursor especificado pelo identificador informado.
     *
     * Salva o estado atual do cursor em execução de volta na pilha de cursores e carrega a posição
     * persistida do novo cursor como ativo. Operações subsequentes dependentes de cursor (`current`, `next`,
     * `set`, `delete`) atuarão sobre a nova posição carregada.
     *
     * @param {number} cursor Identificador numérico do cursor a ser selecionado.
     * @returns {boolean} `true` se o cursor foi ativado com sucesso; `false` se o cursor informado for inválido ou estiver desativado.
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
     * Duplica a posição atual de um cursor existente em um novo cursor independente.
     *
     * Obtém a posição do cursor informado (extraindo diretamente da variável privada caso seja o cursor
     * ativo, ou da pilha interna caso inativo) e atribui esse mesmo nó ao novo cursor criado via `createCursor()`.
     *
     * @param {number} cursor Identificador do cursor de origem cujo posicionamento será copiado.
     * @returns {number | undefined} O identificador do novo cursor clonado, ou `undefined` se o cursor de origem não for válido ou estiver desativado.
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
     * Serializa o estado estrutural e os blocos de dados da lista em formato binário CBOR.
     *
     * Captura os limites da lista (`head`, `tail`), metadados de ciclo, cursores e exporta o dump binário
     * dos blocos mantidos pelo `dataBus` e `idxBus`. O resultado pode ser persistido ou transferido e
     * posteriormente restaurado via `LinkedList.load`.
     *
     * @param {{cursors?: boolean}} [options={cursors:false}] Define se as pilhas de cursores auxiliares devem ser incluídas na serialização.
     * @returns {Uint8Array} Buffer binário contendo a estrutura serializada em CBOR.
     */
    dump(options = { cursors: false, }) {
        this.idxBus.set(this.cursorStack, this.#cursorIdx, this.#cursor);
        return encode({
            format: "LinkedList",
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
                freeStack: this.idxBus.dump(this.freeStack),
                ...(options.cursors && {
                    cursorStack: this.idxBus.dump(this.cursorStack),
                    cursorFreeStack: this.idxBus.dump(this.cursorFreeStack)
                })
            }
        });
    }

    /**
     * Desserializa um pacote binário gerado por `dump()` e recria a instância correspondente da `LinkedList`.
     *
     * Invocação delegada para o construtor usando o token de segurança privado `#token`.
     *
     * @param {Buffer | Uint8Array} data Pacote binário CBOR contendo os dados exportados da lista.
     * @param {{cursors?: boolean}} [options={cursors:false}] Define se o estado de cursores exportado deve ser restaurado.
     * @param {Balloc} [memory] Instância de Balloc compartilhada opcional para acomodar os valores.
     * @returns {LinkedList} Nova instância da lista contendo o estado recuperado.
     * @throws {LinkedListDeserializationError} Lançada quando a desserialização falha por corrupção ou incompatibilidade de dados.
     */
    static load(data, options = { cursors: false, }, memory) {
        return new LinkedList(LinkedList.#token, data, options, memory);
    }

    /**
     * Obtém o valor armazenado no nó atualmente apontado pelo cursor ativo.
     *
     * Não modifica a posição do cursor. Se o cursor estiver desposicionado (`UNKNOWN`), retorna `undefined`.
     *
     * @returns {*} O valor contido no nó atual, ou `undefined` caso não haja nó selecionado.
     */
    get current() {
        return this.#cursor === UNKNOWN ? undefined : this.dataBus.get(this.values, this.#cursor);
    }

    /**
     * Obtém o valor armazenado no primeiro elemento (`head`) da lista encadeada.
     *
     * Não altera a posição de nenhum cursor. Se a lista estiver vazia, retorna `undefined`.
     *
     * @returns {*} O valor da cabeça da lista, ou `undefined` caso esteja vazia.
     */
    get head() {
        return this.#head === UNKNOWN ? undefined : this.dataBus.get(this.values, this.#head);
    }

    /**
     * Obtém o valor armazenado no último elemento (`tail`) da lista encadeada.
     *
     * Não altera a posição de nenhum cursor. Se a lista estiver vazia, retorna `undefined`.
     *
     * @returns {*} O valor da cauda da lista, ou `undefined` caso esteja vazia.
     */
    get tail() {
        return this.#tail === UNKNOWN ? undefined : this.dataBus.get(this.values, this.#tail);
    }

    /**
     * Informa se a lista está configurada para travessia cíclica de elementos.
     *
     * @returns {boolean} `true` caso a navegação retorne ao início após atingir a cauda; `false` se for linear.
     */
    get isCyclic() {
        return this.#cyclic;
    }

    /**
     * Calcula a quantidade lógica de elementos atualmente armazenados na lista.
     *
     * Determinado pela diferença entre as posições totais ocupadas no barramento de índices e os nós marcados na pilha de reciclagem (`freeStack`).
     *
     * @returns {number} O número de nós válidos presentes na lista.
     */
    get length() {
        return this.idxBus.occupied(this.idxNext) - this.idxBus.occupied(this.freeStack);
    }
}

export class LinkedListFactory {

    /**
     * Cria uma fábrica de listas encadeadas associada a uma instância de alocador de memória contíguo compartilhado.
     *
     * @param {number} [memSize=128] Capacidade de memória em bytes alocada para a instância compartilhada de Balloc.
     * @param {string} [bucketSize="32u"] Dimensão e formato dos blocos suportados pelo barramento de alocação.
     * @param {number} [metadataSize=64] Espaço reservado para cabeçalhos e metadados no alocador.
     */
    constructor(memSize = 128, bucketSize = "32u", metadataSize = 64) {
        this.memory = new Balloc(memSize, bucketSize, metadataSize);
    }

    /**
     * Instancia uma nova `LinkedList` utilizando o barramento de memória compartilhado mantido pela fábrica.
     *
     * @param {boolean} [cyclic=false] Define se a nova lista encadeada terá comportamento de iteração cíclico.
     * @returns {LinkedList} Nova instância de `LinkedList` acoplada ao alocador de memória da fábrica.
     */
    createLinkedList(cyclic = false) {
        return new LinkedList(cyclic, null, null, null, this.memory);
    }

    /**
     * Restaura uma `LinkedList` a partir de um dump binário, associando-a à instância de memória compartilhada da fábrica.
     *
     * @param {Buffer | Uint8Array} data Buffer contendo o pacote serializado.
     * @param {{cursors?: boolean}} [options={cursors:false}] Define se o estado dos cursores contidos no pacote deve ser recuperado.
     * @returns {LinkedList} Instância de `LinkedList` restaurada.
     * @throws {LinkedListDeserializationError} Se o pacote binário estiver corrompido ou for incompatível.
     */
    loadLinkedList(data, options = { cursors: false, }) {
        return LinkedList.load(data, options, this.memory);
    }
}

/**
 * Representa uma falha ocorrida durante a desserialização ou restauração
 * de uma instância de LinkedList.
 *
 * Esta exceção permite distinguir erros de reconstrução de estruturas
 * serializadas de outras falhas operacionais da LinkedList.
 *
 * @extends Error
 */
export class LinkedListDeserializationError extends Error {
    /**
     * Inicializa uma nova instância de erro para falhas ocorridas durante a desserialização de listas encadeadas.
     *
     * @param {string} message Mensagem descritiva da falha de desserialização.
     * @param {ErrorOptions} [options] Opções de erro adicionais, incluindo a causa (`cause`) original do erro.
     */
    constructor(message, options) {
        super(message, options);
    }
}
