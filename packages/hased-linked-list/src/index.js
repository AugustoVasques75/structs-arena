import Balloc from "balloc";
import { decode, encode } from 'cbor-x';

const UNKNOWN = 0xFFFFFFFF >>> 0;
const DISABLED = 0xFFFFFFFE >>> 0;

const _factoryToken =  Symbol("HashedSingledLinkedListFactory");
const _loadToken =  Symbol("HashedSingledLinkedListFactoryLoad");

export class HashedLinkedList {
    #cyclic = false;
    #head = UNKNOWN;
    #tail = UNKNOWN;
    #cursor = UNKNOWN;
    #cursorIdx = 0;
    static #token = Symbol("HashedSingledLinkedList");


    /**
     * Cria ou restaura uma lista encadeada baseada em Balloc e indexação por tabela hash.
     *
     * Suporta quatro contratos de inicialização identificados operacionalmente:
     * 1. Construção autônoma (padrão): aloca sua própria instância de Balloc com wordType '32u'.
     * 2. Construção via Factory: utiliza token interno e compartilha uma instância externa de Balloc.
     * 3. Restauração autônoma a partir de dump CBOR: decodifica o pacote e carrega os índices em uma nova instância de Balloc.
     * 4. Restauração via Factory a partir de dump CBOR: decodifica o pacote e carrega os índices no Balloc compartilhado fornecido.
     *
     * @overload
     * @param {boolean} [cyclic=false] Define se a navegação além da cauda retorna à cabeça.
     *
     * @overload
     * @param {symbol} factoryToken Token interno `_factoryToken`.
     * @param {boolean} [cyclic=false] Modo cíclico.
     * @param {Balloc} sharedMemory Instância compartilhada de Balloc.
     *
     * @overload
     * @param {symbol} restoreToken Token interno `HashedLinkedList.#token`.
     * @param {Buffer|Uint8Array} serializedData Pacote binário CBOR gerado por `dump()`.
     * @param {{cursors?: boolean}} [options={cursors:false}] Opções de restauração de cursores.
     *
     * @overload
     * @param {symbol} sharedRestoreToken Token interno `_loadToken`.
     * @param {Buffer|Uint8Array} serializedData Pacote binário CBOR.
     * @param {{cursors?: boolean}} [options={cursors:false}] Opções de restauração de cursores.
     * @param {Balloc} sharedMemory Instância compartilhada de Balloc.
     *
     * @throws {TypeError} Se a inicialização padrão receber um argumento que não seja boolean, null ou undefined.
     * @throws {HashedLinkedListDeserializationError} Se a restauração independente falhar por dados inválidos, versão incompatível ou corrupção.
     * @throws {TypeError} Se a restauração via factory identificar cabeçalho ou versão incompatível no pacote.
     */
    constructor(arg1, arg2, arg3, arg4) {
        if (arg1 === HashedLinkedList.#token) {
            try {
                const pack = decode(arg2);
                if (pack.format !== "HashedLinkedList") throw new TypeError(`Não é possivel ler a estrutura. Esperada HashedLinkedList, rebecida v${pack.format??"null"}.`);
                if (pack.version !== 1) throw new RangeError(`Versão de dump inválido. Esperada v1, rebecida v${pack.version??"null"}.`);


                this.#cyclic = pack.cyclic;
                this.#head = pack.head;
                this.#tail = pack.tail;

                const cursors = !pack.cursors ? false : arg3?.cursors ?? false;

                this.#cursor = cursors ? pack.cursor : UNKNOWN;
                this.#cursorIdx = cursors ? pack.cursorIdx : 0;

                this.dataBus = new Balloc(128, "32u", 64);
                this.hashTable = pack.data.values;

                this.idxNext = this.dataBus.load(pack.indexes.idxNext);
                this.freeStack = this.dataBus.load(pack.indexes.freeStack);
                this.cursorStack = cursors ? this.dataBus.load(pack.indexes.cursorStack) : this.dataBus.alloc();
                this.cursorFreeStack = cursors ? this.dataBus.load(pack.indexes.cursorFreeStack) : this.dataBus.alloc();
                if (!cursors) this.dataBus.push(this.cursorStack, UNKNOWN);
                return;
            } catch (e) {
                 throw new HashedLinkedListDeserializationError("Não foi possivel desserializar o pacote de dados. Mais detalhes em cause...", {cause: e});
            }
        } else if (arg1 === _factoryToken) {
            this.dataBus = arg3;
            this.hashTable = Object.create(null);
            this.#cyclic = arg2 ?? false;
            this.idxNext = this.dataBus.alloc();
            this.freeStack = this.dataBus.alloc();
            this.cursorStack = this.dataBus.alloc();
            this.cursorFreeStack = this.dataBus.alloc();
            this.dataBus.push(this.cursorStack, UNKNOWN);
        } else if (arg1 === _loadToken) {
            try {
                const pack = decode(arg2);
                if (pack.format !== "HashedLinkedList") throw new TypeError(`Não é possivel ler a estrutura. Esperada HashedLinkedList, rebecida v${pack.format??"null"}.`);
                if (pack.version !== 1) throw new RangeError(`Versão de dump inválido. Esperada v1, rebecida v${pack.version??"null"}.`);

                this.#cyclic = pack.cyclic;
                this.#head = pack.head;
                this.#tail = pack.tail;

                const cursors = !pack.cursors ? false : arg3?.cursors ?? false;

                this.#cursor = cursors ? pack.cursor : UNKNOWN;
                this.#cursorIdx = cursors ? pack.cursorIdx : 0;

                this.dataBus = arg4;
                this.hashTable = pack.data.values;

                this.idxNext = this.dataBus.load(pack.indexes.idxNext);
                this.freeStack = this.dataBus.load(pack.indexes.freeStack);
                this.cursorStack = cursors ? this.dataBus.load(pack.indexes.cursorStack) : this.dataBus.alloc();
                this.cursorFreeStack = cursors ? this.dataBus.load(pack.indexes.cursorFreeStack) : this.dataBus.alloc();
                if (!cursors) this.dataBus.push(this.cursorStack, UNKNOWN);
                return;
            } catch (e) {
                 throw new HashedLinkedListDeserializationError("Não foi possivel desserializar o pacote de dados. Mais detalhes em cause...", {cause: e});
            }
        } else {
            if (arg1 !== null && arg1 !== undefined && typeof arg1 !== "boolean") {
                throw new TypeError("O argumento deve ser boolean, null ou undefined.");
            }
            this.dataBus = new Balloc(128, "32u", 64);
            this.hashTable = Object.create(null);
            this.#cyclic = arg1 ?? false;
            this.idxNext = this.dataBus.alloc();
            this.freeStack = this.dataBus.alloc();
            this.cursorStack = this.dataBus.alloc();
            this.cursorFreeStack = this.dataBus.alloc();
            this.dataBus.push(this.cursorStack, UNKNOWN);
        }
    }

    /**
     * Obtém um índice de nó anteriormente liberado para reciclagem a partir da pilha de nós livres.
     *
     * Consulta a quantidade de nós em `freeStack`. Se houver itens disponíveis, desempilha e retorna o índice.
     * Caso contrário, retorna a constante sentinela `UNKNOWN`.
     *
     * @private
     * @returns {number} Índice de nó reciclável ou `UNKNOWN` (0xFFFFFFFF) caso a pilha esteja vazia.
     */
    #recycleNode() {
        return this.dataBus.occupied(this.freeStack) > 0 ? this.dataBus.pop(this.freeStack) : UNKNOWN;
    }

    /**
     * Aloca uma posição de nó para armazenar o valor fornecido.
     *
     * Tenta obter um índice reaproveitável via `#recycleNode()`. Se nenhum índice estiver disponível,
     * expande a alocação `idxNext` se necessário, obtém o próximo offset contíguo e insere `UNKNOWN` como próximo ponteiro.
     * Se um nó for reciclado, define seu ponteiro `idxNext` como `UNKNOWN`. Em seguida, vincula o valor fornecido
     * em `hashTable` sob a chave do índice alocado.
     *
     * @private
     * @param {*} value Valor a ser associado ao nó.
     * @returns {number} Índice numérico do nó alocado.
     */
    #allocateNode(value) {
        let idx = this.#recycleNode();
        if (idx === UNKNOWN) {
            if (this.dataBus.occupied(this.idxNext) === this.dataBus.length(this.idxNext)) {
                this.dataBus.realloc(this.idxNext);
            }
            idx = this.dataBus.occupied(this.idxNext);
            this.dataBus.push(this.idxNext, UNKNOWN);
        } else {
            this.dataBus.set(this.idxNext, idx, UNKNOWN);
        }
        this.hashTable[idx] = value;
        return idx;
    }

    /**
     * Atualiza todos os cursores ativos que apontam para um nó específico, redirecionando-os para outro nó.
     *
     * Percorre as posições ocupadas em `cursorStack`, ignorando entradas marcadas como `DISABLED`.
     * Caso o valor armazenado coincida com `idx`, substitui o ponteiro pelo índice `newIdx`.
     *
     * @private
     * @param {number} idx Identificador do nó que está sendo modificado ou removido.
     * @param {number} newIdx Novo identificador a ser atribuído aos cursores afetados (pode ser `UNKNOWN`).
     * @returns {void}
     */
    #updateCursors(idx, newIdx) {
        const length = this.dataBus.occupied(this.cursorStack);
        for (let i = 0; i < length; i++) {
            const cursor = this.dataBus.get(this.cursorStack, i);
            if (cursor === DISABLED) continue;
            if (cursor === idx) this.dataBus.set(this.cursorStack, i, newIdx);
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
        const next = this.dataBus.get(this.idxNext, this.#cursor);

        this.dataBus.set(this.idxNext, idx, next);
        this.dataBus.set(this.idxNext, this.#cursor, idx);

        if (this.#tail === this.#cursor) {
            this.#tail = idx;
        }

        return value;
    }

    /**
     * Insere um valor no final da lista encadeada (cauda).
     *
     * Aloca um novo nó contendo `value`. Se a lista estiver vazia (`head === UNKNOWN`),
     * o novo nó torna-se simultaneamente a cabeça (`head`) e a cauda (`tail`).
     * Caso contrário, atualiza o ponteiro de sucessão do `tail` anterior para apontar
     * para o novo nó e define o novo nó como o novo `tail`.
     * Não altera o cursor ativo nem cursores secundários.
     *
     * @param {*} value Valor a ser inserido.
     * @returns {*} O mesmo valor fornecido no parâmetro `value`.
     */
    insertTail(value) {
        const idx = this.#allocateNode(value);
        if (this.#head === UNKNOWN) {
            this.#head = this.#tail = idx;
        } else {
            this.dataBus.set(this.idxNext, this.#tail, idx);
            this.#tail = idx;
        }
        return value;
    }

    /**
     * Insere um valor no início da lista encadeada (cabeça).
     *
     * Se a lista estiver vazia, delega a operação para `insert(value)`.
     * Caso contrário, aloca um novo nó com `value`, aponta o sucessor do novo nó
     * para o `head` atual e define o novo nó como o novo `head`.
     * Não altera o cursor ativo.
     *
     * @param {*} value Valor a ser inserido no início.
     * @returns {*} O mesmo valor fornecido no parâmetro `value`.
     */
    insertHead(value) {
        if (this.#head === UNKNOWN) {
            return this.insertTail(value);
        }
        const idx = this.#allocateNode(value);
        this.dataBus.set(this.idxNext, idx, this.#head);
        this.#head = idx;
        return value;
    }

    /**
     * Atualiza o valor associado ao nó atualmente selecionado pelo cursor ativo.
     *
     * Se o cursor estiver desposicionado (`UNKNOWN`), nenhuma mutação ocorre e o método retorna `false`.
     * Caso contrário, sobrescreve o valor em `hashTable` na posição apontada pelo cursor e retorna `true`.
     *
     * @param {*} value Novo valor a ser armazenado no nó ativo.
     * @returns {boolean} `true` se o valor foi atualizado; `false` se o cursor não estiver posicionado.
     */
    set(value) {
         if (this.#cursor === UNKNOWN) return false;

        this.hashTable[this.#cursor] = value;

        return true;
    }

    /**
     * Remove o nó imediatamente seguinte ao nó atualmente selecionado pelo cursor ativo.
     *
     * Falha retornando `undefined` se o cursor estiver desposicionado ou se apontar para a cauda (`tail`), pois não há sucessor a remover.
     * O sucessor do nó removido torna-se o novo sucessor do cursor. Se o nó removido for a cauda, o cursor torna-se a nova cauda.
     * Cursores que apontavam para o nó removido são atualizados para o sucessor (ou para `head`, se em modo cíclico e o sucessor for a cauda).
     * O índice do nó removido é reciclado via `freeStack` ou liberado diretamente se estiver no topo de `idxNext`.
     *
     * @returns {*} Valor do nó removido, ou `undefined` se nenhuma remoção pôde ser realizada.
     */
    deleteNext() {
        if (this.#cursor === UNKNOWN || this.#cursor === this.#tail) {
            return undefined;
        }

        const idx = this.dataBus.get(this.idxNext, this.#cursor);
        const value = this.hashTable[idx];
        const next = this.dataBus.get(this.idxNext, idx);

        this.#updateCursors(idx, this.#cyclic && next === this.#tail ? this.#head : next);

        this.dataBus.set(this.idxNext, this.#cursor, next);
        delete this.hashTable[idx];

        // Atualiza a cauda independentemente de como o nó será liberado.
        if (this.#tail === idx) {
            this.#tail = this.#cursor;
        }

        if (idx === this.dataBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.idxNext);
        } else {
            if (this.dataBus.occupied(this.freeStack) === this.dataBus.length(this.freeStack)) {
                this.dataBus.realloc(this.freeStack);
            }

            this.dataBus.push(this.freeStack, idx);
        }

        return value;
    }

    /**
     * Remove o primeiro nó da lista (`head`).
     *
     * Se a lista estiver vazia, retorna `undefined`.
     * Caso contrário, desconecta o `head`, promovendo seu sucessor a novo `head`.
     * Se a lista continha apenas um único nó, `head`, `tail` e o cursor ativo são redefinidos para `UNKNOWN`.
     * Cursores que apontavam para o nó removido são atualizados para apontar para o novo `head`.
     * O índice é devolvido a `freeStack` ou retirado do topo de `idxNext`.
     *
     * @returns {*} Valor armazenado no nó removido, ou `undefined` se a lista estava vazia.
     */
    deleteHead() {
        if (this.#head === UNKNOWN) {
            return undefined;
        }

        const idx = this.#head;
        const value = this.hashTable[idx];
        const next = this.dataBus.get(this.idxNext, idx);

        // Os cursores que apontavam para o nó removido passam para o sucessor.
        this.#updateCursors(idx, next);
        delete this.hashTable[idx];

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

        if (idx === this.dataBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.idxNext);
        } else {
            if (this.dataBus.occupied(this.freeStack) === this.dataBus.length(this.freeStack)) {
                this.dataBus.realloc(this.freeStack);
            }

            this.dataBus.push(this.freeStack, idx);
        }

        return value;
    }

    /**
     * Avança o cursor ativo para o próximo nó da lista.
     *
     * Se a lista estiver vazia, retorna `false` sem alterar o cursor.
     * Se o cursor estiver desposicionado (`UNKNOWN`), posiciona-o em `head` e retorna `true`.
     * Estando sobre um nó:
     * - Se atingir a cauda (`tail`) em modo cíclico (`#cyclic === true`), salta para `head` e retorna `true`.
     * - Se atingir a cauda em modo não cíclico, permanece na cauda e retorna `false`.
     * - Em nós intermediários, avança para o sucessor indicado em `idxNext` e retorna `true`.
     *
     * @returns {boolean} `true` se o cursor avançou ou foi posicionado com sucesso; `false` se o avanço não foi possível.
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
                    this.#cursor = this.dataBus.get(this.idxNext, this.#cursor);
                }
            } else {
                if (this.#cursor === this.#tail) {
                    return false;
                } else {
                    this.#cursor = this.dataBus.get(this.idxNext, this.#cursor);
                }
            }
        }

        return true;
    }

    /**
     * Retorna o valor do nó que seria selecionado pela próxima chamada a `next()`, sem alterar a posição do cursor.
     *
     * Se a lista estiver vazia, retorna `undefined`.
     * Se o cursor estiver desposicionado, retorna o valor de `head`.
     * Se o cursor estiver na cauda (`tail`):
     * - Em modo cíclico, retorna o valor de `head`.
     * - Em modo não cíclico, retorna `undefined`.
     * Nos demais casos, consulta o sucessor do nó atual em `hashTable` e retorna seu valor.
     *
     * @returns {*} Valor do próximo nó na sequência de iteração, ou `undefined` se não houver próximo nó.
     */
    peek() {
        if (this.#head === UNKNOWN) return undefined;

        if (this.#cursor === UNKNOWN) {
            return this.head;
        }

        if (this.#cursor === this.#tail) {
            return this.#cyclic ? this.head : undefined;
        }

        const idx = this.dataBus.get(this.idxNext, this.#cursor);
        return this.hashTable[idx];
    }

    /**
     * Desposiciona o cursor ativo, redefinindo-o para o estado não posicionado (`UNKNOWN`).
     *
     * Não modifica os nós, as conexões da lista nem o estado de outros cursores.
     * Após esta chamada, a propriedade `current` retornará `undefined`, e a próxima chamada a `next()` posicionará o cursor no `head`.
     *
     * @returns {void}
     */
    reset() {
        this.#cursor = UNKNOWN;
    }

    /**
     * Esvazia completamente a lista, desalocando e reinicializando todas as estruturas de memória.
     *
     * Libera as estruturas de índice e pilhas no `dataBus`, remove todas as entradas de `hashTable`,
     * redefine `head`, `tail` e `cursor` para `UNKNOWN`, reinicia o cursor ativo para o cursor padrão (0),
     * invoca o coletor de lixo de `dataBus` duas vezes e aloca novos blocos vazios.
     *
     * @param {boolean} [cyclic=this.#cyclic] Novo comportamento cíclico a ser aplicado à lista.
     * @returns {void}
     */
    clear(cyclic = this.#cyclic) {
        this.#cyclic = cyclic;
        this.#head = UNKNOWN;
        this.#tail = UNKNOWN;
        this.#cursor = UNKNOWN;
        this.#cursorIdx = 0;
        this.dataBus.free(this.idxNext);
        this.dataBus.free(this.freeStack);
        this.dataBus.free(this.cursorStack);
        this.dataBus.free(this.cursorFreeStack);
        for (let member in this.hashTable) delete this.hashTable[member];


        this.dataBus.gc();
        this.dataBus.gc();

        this.idxNext = this.dataBus.alloc();
        this.freeStack = this.dataBus.alloc();
        this.cursorStack = this.dataBus.alloc();
        this.cursorFreeStack = this.dataBus.alloc();
        this.dataBus.push(this.cursorStack, UNKNOWN);
    }

    /**
     * Aloca e registra um novo cursor independente para a lista.
     *
     * Reutiliza um índice de cursor liberado em `cursorFreeStack` se disponível; caso contrário,
     * expande `cursorStack` se necessário e anexa um novo slot inicializado como `UNKNOWN`.
     * O novo cursor inicia desposicionado e sua criação não altera o cursor atualmente ativo.
     *
     * @returns {number} Identificador numérico do novo cursor criado.
     */
    createCursor() {
        if (this.dataBus.occupied(this.cursorFreeStack) > 0) {
            const cursor = this.dataBus.pop(this.cursorFreeStack);
            this.dataBus.set(this.cursorStack, cursor, UNKNOWN);
            return cursor;
        }

        const cursor = this.dataBus.occupied(this.cursorStack);
        if (cursor === this.dataBus.length(this.cursorStack)) this.dataBus.realloc(this.cursorStack);
        this.dataBus.push(this.cursorStack, UNKNOWN);
        return cursor;
    }

    /**
     * Remove um cursor independente previamente alocado.
     *
     * O cursor padrão (índice 0) não pode ser removido.
     * Se o índice fornecido for inválido, fora dos limites ou já estiver desativado (`DISABLED`), retorna `false`.
     * Marca o cursor como `DISABLED`. Se o cursor removido for o cursor atualmente ativo, o cursor ativo é
     * revertido para o cursor padrão (0). Se estiver no topo da pilha, é desempilhado; caso contrário, seu índice
     * é enviado para `cursorFreeStack` para posterior reutilização.
     *
     * @param {number} cursor Identificador do cursor a ser desativado.
     * @returns {boolean} `true` se o cursor foi removido com sucesso; `false` caso seja inválido, o cursor padrão ou já removido.
     */
    deleteCursor(cursor) {
        const length = this.dataBus.occupied(this.cursorStack);
        if (!Number.isInteger(cursor) || cursor <= 0 || cursor >= length) return false;
        if (this.dataBus.get(this.cursorStack, cursor) === DISABLED) return false;

        this.dataBus.set(this.cursorStack, cursor, DISABLED);

        if (this.#cursorIdx === cursor) {
            this.#cursorIdx = 0;
            this.#cursor = this.dataBus.get(this.cursorStack, 0);
        }

        if (cursor === length - 1) {
            this.dataBus.pop(this.cursorStack);
        } else {
            if (this.dataBus.occupied(this.cursorFreeStack) === this.dataBus.length(this.cursorFreeStack)) {
                this.dataBus.realloc(this.cursorFreeStack);
            }
            this.dataBus.push(this.cursorFreeStack, cursor);
        }

        return true;
    }

    /**
     * Altera o cursor ativo para o cursor correspondente ao identificador fornecido.
     *
     * Persiste a posição atual de navegação do cursor ativo anterior em `cursorStack` antes de alternar.
     * Valida se o índice informado é um inteiro válido, se está dentro dos limites e se não está desativado (`DISABLED`).
     * Se for válido, atualiza o índice ativo e restaura a posição interna do novo cursor selecionado.
     *
     * @param {number} cursor Identificador do cursor a ser ativado.
     * @returns {boolean} `true` se o cursor foi ativado com sucesso; `false` se o identificador for inválido ou desativado.
     */
    setCursor(cursor) {
        if (cursor === this.#cursorIdx) return true;
        const length = this.dataBus.occupied(this.cursorStack);
        if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return false;

        const state = this.dataBus.get(this.cursorStack, cursor);
        if (state === DISABLED) return false;

        this.dataBus.set(this.cursorStack, this.#cursorIdx, this.#cursor);
        this.#cursorIdx = cursor;
        this.#cursor = state;

        return true;
    }

    /**
     * Cria um novo cursor independente copiando a posição do cursor de origem informado.
     *
     * Obtém o estado de navegação da origem (lendo da memória local se for o cursor ativo, ou da `cursorStack`
     * para outros cursores). Aloca um novo identificador via `createCursor()` e define seu estado com a posição copiada.
     *
     * @param {number} cursor Identificador do cursor de origem cujo estado será clonado.
     * @returns {number|undefined} Identificador do novo cursor clonado, ou `undefined` se o cursor de origem for inválido ou inativo.
     */
    cloneCursor(cursor) {
        const length = this.dataBus.occupied(this.cursorStack);
        if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return undefined;
        if (this.dataBus.get(this.cursorStack, cursor) === DISABLED) return undefined;

        const state = cursor === this.#cursorIdx ? this.#cursor : this.dataBus.get(this.cursorStack, cursor);
        const clone = this.createCursor();
        this.dataBus.set(this.cursorStack, clone, state);
        return clone;
    }


    /**
     * Serializa o estado estrutural e os dados da lista em um pacote binário codificado em CBOR.
     *
     * O pacote gerado contém os metadados de cabeçalho, versão, limites (`head` e `tail`), modo cíclico,
     * o mapa completo de valores `hashTable` e os dumps das alocações internas de `idxNext` e `freeStack`.
     * Opcionalmente, pode incluir a serialização de cursores adicionais e de seus identificadores livres.
     *
     * @param {{cursors?: boolean}} [options={cursors:false}] Opções de serialização. Se `cursors` for `true`, inclui o estado das pilhas de cursores.
     * @returns {Buffer} Buffer binário CBOR contendo os dados serializados.
     */
    dump(options = { cursors: false, }) {
        return encode({
            format: "HashedLinkedList",
            version: 1,
            cyclic: this.#cyclic,
            type: this.dataBus.wordType,
            head: this.#head,
            tail: this.#tail,
            cursors: options.cursors,
            cursorIdx: options.cursors ? this.#cursorIdx : 0,
            cursor: this.#cursor,
            data: {
                values: this.hashTable
            },
            indexes: {
                idxNext: this.dataBus.dump(this.idxNext),
                freeStack: this.dataBus.dump(this.freeStack),
                ...(options.cursors && {
                    cursorStack: this.dataBus.dump(this.cursorStack),
                    cursorFreeStack: this.dataBus.dump(this.cursorFreeStack)
                })
            }
        });
    }

    /**
     * Restaura uma instância de `HashedLinkedList` a partir de um dump binário serializado.
     *
     * @overload
     * Restaura uma lista em uma nova instância autônoma de Balloc.
     * @param {Buffer|Uint8Array} serializedData Pacote binário serializado por `dump()`.
     * @param {{cursors?: boolean}} [options={cursors:false}] Opções de restauração dos cursores.
     * @returns {HashedLinkedList} Instância restaurada com memória autônoma.
     *
     * @overload
     * Restaura uma lista compartilhando a memória de uma fábrica externa via token interno.
     * @param {symbol} sharedRestoreToken Token interno `_loadToken`.
     * @param {Buffer|Uint8Array} serializedData Pacote binário serializado.
     * @param {{cursors?: boolean}} [options={cursors:false}] Opções de restauração dos cursores.
     * @param {Balloc} sharedMemory Instância compartilhada de Balloc.
     * @returns {HashedLinkedList} Instância restaurada vinculada à memória fornecida.
     *
     * @throws {TypeError|HashedLinkedListDeserializationError} Se o formato, versão ou dados forem inválidos.
     */
    static load(arg1, arg2, arg3, arg4) {
        if (arg1 === _loadToken) {
            return new HashedLinkedList(arg1, arg2, arg3 ?? { cursors: false }, arg4);
        }

        return new HashedLinkedList(HashedLinkedList.#token, arg1, arg2 ?? { cursors: false });
    }

    /**
     * Obtém o valor armazenado no nó atualmente selecionado pelo cursor ativo.
     *
     * Retorna `undefined` se o cursor estiver desposicionado (`UNKNOWN`), o que ocorre antes do primeiro
     * avanço por `next()`, após chamadas a `reset()` ou quando o nó selecionado é invalidado por remoção.
     *
     * @returns {*} Valor do nó atualmente selecionado, ou `undefined` se nenhum nó estiver selecionado.
     */
    get current() {
        return this.#cursor === UNKNOWN ? undefined : this.hashTable[this.#cursor];
    }

    /**
     * Obtém o valor armazenado no primeiro nó da lista (`head`).
     *
     * Não depende nem altera o posicionamento do cursor ativo.
     * Se a lista estiver vazia, retorna `undefined`.
     *
     * @returns {*} Valor do primeiro nó, ou `undefined` se a lista estiver vazia.
     */
    get head() {
        return this.#head === UNKNOWN ? undefined : this.hashTable[this.#head];
    }

    /**
     * Obtém o valor armazenado no último nó da lista (`tail`).
     *
     * Não depende nem altera o posicionamento do cursor ativo.
     * Se a lista estiver vazia, retorna `undefined`.
     *
     * @returns {*} Valor do último nó, ou `undefined` se a lista estiver vazia.
     */
    get tail() {
        return this.#tail === UNKNOWN ? undefined : this.hashTable[this.#tail];
    }

    /**
     * Indica se a lista está configurada em modo de travessia cíclica.
     *
     * Quando `true`, chamadas a `next()` a partir da cauda (`tail`) retornam à cabeça (`head`).
     * Quando `false`, a navegação é interrompida ao alcançar a cauda.
     *
     * @returns {boolean} `true` se o modo cíclico estiver ativo; caso contrário, `false`.
     */
    get isCyclic() {
        return this.#cyclic;
    }

    /**
     * Obtém a quantidade lógica de nós atualmente armazenados na lista.
     *
     * Calculada subtraindo o número de nós livres em `freeStack` da quantidade total de posições alocadas em `idxNext`.
     *
     * @returns {number} Quantidade total de nós presentes na lista.
     */
    get length() {
        return this.dataBus.occupied(this.idxNext) - this.dataBus.occupied(this.freeStack);
    }
}

export class HashedLinkedListFactory {

    /**
     * Cria uma fábrica de listas encadeadas que gerencia e compartilha um barramento de memória comum `Balloc`.
     *
     * Inicializa a instância interna `memory` configurada com tipo de palavra unsigned de 32 bits ('32u').
     *
     * @param {number} [memSize=128] Capacidade inicial da memória compartilhada em bytes.
     * @param {number} [metadataSize=64] Quantidade de bytes reservada para metadados de alocação no Balloc.
     */
    constructor(memSize = 128, metadataSize = 64) {
        this.memory = new Balloc(memSize, "32u", metadataSize);
    }

    /**
     * Instancia uma nova `HashedLinkedList` vinculada ao barramento de memória `Balloc` gerenciado pela fábrica.
     *
     * Permite criar múltiplas listas que compartilham a mesma área de alocação de memória nativa.
     *
     * @param {boolean} [cyclic=false] Define se a lista encadeada criada deve operar em modo cíclico.
     * @returns {HashedLinkedList} Nova instância de `HashedLinkedList` configurada com a memória da fábrica.
     */
    createHashedLinkedList(cyclic = false) {
        return new HashedLinkedList(_factoryToken, cyclic, this.memory);
    }

    /**
     * Reconstrói uma `HashedLinkedList` a partir de um pacote CBOR, carregando seus índices no barramento de memória compartilhado da fábrica.
     *
     * @param {Buffer|Uint8Array} data Pacote binário CBOR previamente exportado via `dump()`.
     * @param {{cursors?: boolean}} [options={cursors:false}] Configurações de restauração de cursores.
     * @returns {HashedLinkedList} Instância reconstituída e conectada ao Balloc da fábrica.
     * @throws {TypeError} Se o dump binário não possuir formato ou versão válidos.
     */
    loadHashedLinkedList(data, options = { cursors: false, }) {
        return HashedLinkedList.load(_loadToken, data, options, this.memory);
    }
}

/**
 * Representa uma falha ocorrida durante a desserialização ou restauração
 * de uma instância de HashedLinkedList.
 *
 * Esta exceção permite distinguir erros de reconstrução de estruturas
 * serializadas de outras falhas operacionais da HashedLinkedList.
 *
 * @extends Error
 */
export class HashedLinkedListDeserializationError  extends Error {

  /**
   * Cria uma instância de erro específica para falhas de desserialização da `HashedLinkedList`.
   *
   * Encapsula erros subjacentes ocorridos durante a decodificação binária CBOR ou na validação do pacote estrutural.
   *
   * @param {string} message Mensagem descritiva do erro.
   * @param {ErrorOptions} [options] Opções adicionais do erro, como a propriedade `cause`.
   */
  constructor(message, options) {
    super(message, options);
  }
}
