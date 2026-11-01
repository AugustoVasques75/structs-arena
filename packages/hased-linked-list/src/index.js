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
     * Cria uma lista simplesmente encadeada com armazenamento baseado em Balloc
     * e associação entre índices de nós e valores por meio de uma tabela hash.
     *
     * A construção pode ocorrer em quatro modalidades: criação independente,
     * criação sobre memória compartilhada por uma factory, restauração
     * independente de um pacote serializado ou restauração sobre memória
     * compartilhada.
     *
     * @overload
     * Cria uma lista independente com uma nova instância de Balloc.
     *
     * Inicializa a tabela hash, os índices de sucessores e as pilhas auxiliares
     * utilizadas para reciclagem de nós e gerenciamento de cursores. O cursor
     * padrão é criado inicialmente sem posição selecionada.
     *
     * @param {boolean} [cyclic=false]
     *        Define o comportamento de `next()` ao alcançar o último nó.
     *        Quando `true`, a navegação retorna ao primeiro nó; quando `false`,
     *        termina no último nó.
     *
     * @overload
     * Cria uma lista utilizando uma instância de Balloc compartilhada por uma
     * `HashedLinkedListFactory`.
     *
     * Inicializa as estruturas da lista sobre o alocador fornecido, sem criar
     * outra instância de Balloc. A tabela hash e os índices auxiliares são
     * inicializados para uma lista vazia.
     *
     * @param {symbol} factoryToken
     *        Token interno `_factoryToken`, utilizado para selecionar o caminho
     *        de construção pela factory.
     * @param {boolean} [cyclic=false]
     *        Define se a navegação por `next()` deve ser cíclica.
     * @param {Balloc} sharedMemory
     *        Instância de Balloc compartilhada pela factory, utilizada para
     *        alocar os índices dos sucessores e as pilhas auxiliares.
     *
     * @overload
     * Restaura uma lista a partir de um pacote CBOR produzido por `dump()`,
     * utilizando uma nova instância de Balloc.
     *
     * Recupera o modo de navegação, os limites da lista, a tabela hash e os
     * índices serializados. Os dados dos cursores são restaurados somente
     * quando o pacote os contém e `options.cursors` é `true`.
     *
     * Quando os cursores não são restaurados, são criadas novas pilhas
     * auxiliares e o cursor padrão permanece desposicionado.
     *
     * @param {symbol} restoreToken
     *        Token privado `HashedLinkedList.#token`, utilizado para selecionar
     *        o caminho de restauração independente.
     * @param {Buffer | Uint8Array} serializedData
     *        Pacote CBOR produzido por `dump()`, contendo os dados e os índices
     *        necessários para reconstruir a lista.
     * @param {{cursors?: boolean}} [options={cursors:false}]
     *        Controla a restauração dos cursores. Quando `cursors` é `true`
     *        e o pacote contém seus dados, restaura a pilha de cursores, a pilha
     *        de identificadores recicláveis e o cursor ativo. Caso contrário,
     *        essas estruturas são reinicializadas sem restaurar as posições
     *        serializadas.
     *
     * @overload
     * Restaura uma lista a partir de um pacote CBOR utilizando uma instância
     * de Balloc compartilhada pela factory.
     *
     * Recupera os dados serializados e carrega os índices no alocador fornecido,
     * preservando o compartilhamento da região de memória. A restauração dos
     * cursores segue as mesmas regras da modalidade independente.
     *
     * @param {symbol} sharedRestoreToken
     *        Token interno `_loadToken`, utilizado para selecionar o caminho
     *        de restauração sobre memória compartilhada.
     * @param {Buffer | Uint8Array} serializedData
     *        Pacote CBOR produzido por `dump()`.
     * @param {{cursors?: boolean}} [options={cursors:false}]
     *        Controla a restauração dos cursores serializados.
     * @param {Balloc} sharedMemory
     *        Instância de Balloc na qual os índices serializados serão
     *        carregados e na qual as estruturas auxiliares serão alocadas.
     *
     * @throws {TypeError}
     *         Se o pacote decodificado não possuir `format: "HashedLinkedList"`
     *         e `version: 1`.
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
             const pack = decode(arg2);
            if (pack.format !== "HashedLinkedList" || pack.version !== 1) throw new TypeError("Formato de dump inválido.");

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
     * Obtém um índice de nó disponível para reutilização.
     *
     * Os índices de nós removidos que não podem ser recuperados diretamente
     * do final das alocações são armazenados em `freeStack`. Esta operação
     * remove um desses índices da pilha quando ela não está vazia.
     *
     * @returns {number} Índice de um nó reutilizável ou `UNKNOWN` quando
     *                   não há nenhum índice disponível na pilha de reciclagem.
     */
    #recycleNode() {
        return this.dataBus.occupied(this.freeStack) > 0 ? this.dataBus.pop(this.freeStack) : UNKNOWN;
    }

    /**
     * Aloca um nó para o valor especificado.
     *
     * Primeiro tenta reutilizar um índice proveniente de `freeStack`.
     * Quando nenhum índice pode ser reutilizado, expande as alocações de
     * valores e sucessores quando necessário e cria um novo índice.
     *
     * O nó alocado recebe o valor informado e seu sucessor é inicializado
     * como `UNKNOWN`.
     *
     * @param {*} value Valor a ser armazenado no nó.
     * @returns {number} Índice interno do nó alocado.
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
     * Atualiza a posição dos cursores que estão selecionando um determinado nó.
     *
     * Todos os cursores que atualmente selecionam o nó identificado por `idx`
     * passam a selecionar o nó identificado por `newIdx`.
     *
     * A operação não altera cursores que estejam selecionando outros nós e não
     * modifica a seleção, a posição ou o estado dos demais cursores.
     *
     * `newIdx` pode representar uma posição válida ou `UNKNOWN`, permitindo que
     * a posição de um cursor seja invalidada quando não houver uma posição
     * subsequente válida.
     *
     * @param {number} idx Identificador do nó cuja posição deve ser atualizada.
     * @param {number} newIdx Identificador do novo nó selecionado pelos cursores
     *                         que atualmente selecionam `idx`.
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
     * Insere um valor no final da lista.
     *
     * Em uma lista vazia, o novo nó passa a ser simultaneamente `head` e
     * `tail`. Caso contrário, o sucessor do `tail` anterior passa a apontar
     * para o novo nó, que se torna o novo `tail`.
     *
     * A inserção não altera o cursor. Portanto, `current` permanece
     * selecionando o mesmo nó, ou permanece `undefined` quando o cursor
     * ainda não foi posicionado.
     *
     * @param {*} value Valor a ser armazenado no novo nó.
     * @returns {*} O mesmo valor recebido em `value`.
     */
    insert(value) {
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
     * Insere um valor no início da lista.
     *
     * Em uma lista vazia, delega a inserção para `insert()`. Caso contrário,
     * o novo nó passa a apontar para o `head` anterior e se torna o novo
     * `head`.
     *
     * A inserção não altera o cursor. Consequentemente, `current` continua
     * referenciando o mesmo nó anteriormente selecionado, quando houver um.
     *
     * @param {*} value Valor a ser armazenado no novo nó.
     * @returns {*} O mesmo valor recebido em `value`.
     */
    insertFirst(value) {
        if (this.#head === UNKNOWN) {
            return this.insert(value);
        }
        const idx = this.#allocateNode(value);
        this.dataBus.set(this.idxNext, idx, this.#head);
        this.#head = idx;
        return value;
    }

    /**
     * Atualiza o valor armazenado no nó atualmente selecionado pelo cursor.
     *
     * Substitui o valor associado ao nó selecionado em `hashTable`, sem
     * modificar sua posição, os links da lista ou o estado dos demais
     * cursores.
     *
     * Se o cursor estiver desposicionado, nenhuma alteração é realizada
     * e `false` é retornado.
     *
     * @param {*} value Novo valor a ser armazenado no nó selecionado.
     * @returns {boolean} `true` quando o valor é atualizado; `false` quando
     *                    nenhum nó está selecionado.
     */
    set(value) {
         if (this.#cursor === UNKNOWN) return false;

        this.hashTable[this.#cursor] = value;

        return true;
    }

    /**
     * Remove o nó imediatamente seguinte ao nó atualmente selecionado.
     *
     * A operação depende diretamente de `current`: quando não existe um nó
     * selecionado ou quando `current` corresponde ao `tail`, nenhum nó pode
     * ser removido e `undefined` é retornado.
     *
     * O nó removido é obtido pelo sucessor do cursor. O sucessor desse nó
     * passa a ser o sucessor do cursor, desconectando efetivamente o nó
     * removido da sequência.
     *
     * Quando o nó removido ocupa a última posição física da alocação, ele é
     * removido diretamente de `values` e `idxNext`. Caso contrário, seu índice
     * é colocado em `freeStack` para posterior reutilização.
     *
     * A operação não reposiciona o cursor: `current` continua representando
     * o valor do nó que precede o nó removido.
     *
     * @returns {*} Valor do nó removido, ou `undefined` quando o cursor não
     *              está selecionado ou quando `current` está no `tail`.
     */
    delete() {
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
     * Remove o primeiro nó da lista.
     *
     * Atualiza `head` para o sucessor do nó removido. Se a lista ficar vazia,
     * invalida `head`, `tail` e o cursor ativo.
     *
     * Os demais cursores que selecionavam o nó removido são atualizados
     * para selecionar seu sucessor. Se o cursor ativo selecionava o nó
     * removido, sua posição é invalidada e `current` passa a `undefined`.
     *
     * O índice removido é liberado diretamente quando ocupa o final da
     * alocação; caso contrário, é armazenado em `freeStack` para reutilização.
     *
     * @returns {*} Valor removido, ou `undefined` se a lista estiver vazia.
     */
    deleteFirst() {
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
                this.#cursor = UNKNOWN;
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
     * Avança o cursor ativo e retorna `true` em caso de sucesso.
     *
     * Se o cursor estiver desposicionado, seleciona `head`. Caso contrário,
     * avança para o sucessor do nó atual.
     *
     * Em modo cíclico, avançar a partir de `tail` seleciona `head`.
     * Em modo não cíclico, chamar `next()` quando o cursor já está em `tail`
     * retorna `false` sem alterar sua posição.
     *
     * Se a lista estiver vazia, retorna `false`.
     *
     * @returns {*} `true` após o avanço, ou `false` se não
     *        houver nó selecionável.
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
     * Retorna o valor que `next()` selecionaria, sem avançar o cursor.
     *
     * Se o cursor estiver desposicionado, retorna o valor de `head`.
     * Em modo cíclico, quando o cursor está em `tail`, retorna o valor
     * de `head`; em modo não cíclico, retorna `undefined`.
     *
     * Também retorna `undefined` quando a lista está vazia.
     *
     * @returns {*} Valor da próxima posição de navegação, ou `undefined`
     *        quando não houver próxima posição.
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
     * Desseleciona o nó atualmente selecionado pelo cursor.
     *
     * Depois de `reset()`, `current` passa a ser `undefined`. A próxima
     * chamada a `next()` posicionará novamente o cursor no `head`.
     *
     * A operação não modifica os nós, seus valores, os links ou o
     * comprimento lógico da lista.
     *
     * @returns {void}
     */
    reset() {
        this.#cursor = UNKNOWN;
    }

    /**
     * Remove todos os nós e reinicializa os blocos da lista.
     *
     * Libera os blocos atuais, executa a coleta de lixo do alocador e cria
     * novos blocos vazios. A tabela hash é esvaziada e os limites da lista
     * são invalidados.
     *
     * O cursor padrão continua sendo o cursor ativo, mas fica desposicionado.
     * O modo cíclico é definido pelo argumento `cyclic`.
     *
     * @param {boolean} [cyclic=this.#cyclic] Modo de navegação após a limpeza.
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
     * Cria um novo cursor independente para a lista.
     *
     * O novo cursor é criado em estado não posicionado. Seu `current` é
     * inicialmente `undefined` e sua primeira chamada a `next()` o posicionará
     * no `head`, seguindo as mesmas regras de navegação do cursor padrão.
     *
     * A criação de um cursor não altera o cursor atualmente selecionado, nem
     * modifica os nós, seus valores ou os limites da lista.
     *
     * O identificador retornado é usado posteriormente por `setCursor()` para
     * selecionar o cursor sobre o qual `current`, `next()`, `peek()`, `reset()`
     * e as operações de mutação dependentes do cursor atuarão.
     *
     * @returns {number} Identificador do novo cursor.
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
      * Remove um cursor independente da lista.
      *
      * O cursor padrão, identificado por `0`, não pode ser removido. Quando o
      * identificador não corresponde a um cursor válido ou o cursor já foi
      * removido, a operação não produz qualquer alteração e retorna `false`.
      *
      * Quando o cursor removido é o cursor atualmente selecionado, o cursor
      * padrão passa a ser automaticamente o cursor ativo. O estado de navegação
      * mantido pelo cursor padrão é preservado.
      *
      * A remoção de um cursor não altera a posição, o estado ou a validade dos
      * demais cursores.
      *
      * @param {number} cursor Identificador do cursor a remover.
      * @returns {boolean} `true` quando o cursor foi removido; `false` quando
      *                    o identificador não corresponde a um cursor removível.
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
     * Seleciona o cursor que passará a ser utilizado pelas operações dependentes
     * de navegação.
     *
     * A seleção altera apenas qual estado de cursor é considerado ativo. O
     * posicionamento armazenado no cursor selecionado é preservado, permitindo
     * alternar entre cursores sem perder seus respectivos `current`.
     *
     * O cursor padrão possui identificador `0` e existe desde a criação da
     * lista.
     *
     * Quando o identificador informado não corresponde a um cursor existente,
     * a operação não altera o cursor atualmente selecionado e retorna `false`.
     *
     * @param {number} cursor Identificador do cursor a selecionar.
     * @returns {boolean} `true` quando o cursor foi selecionado; `false` quando
     *                    o identificador não corresponde a um cursor existente.
     */
    setCursor(cursor) {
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
     * Cria um novo cursor independente copiando a posição de outro cursor.
     *
     * O cursor de origem não é alterado. O novo cursor recebe uma cópia do
     * estado de navegação da origem, preservando sua posição atual ou seu
     * estado não posicionado, caso ainda não tenha selecionado um nó.
     *
     * Quando a origem corresponde ao cursor ativo, sua posição é obtida de
     * `#cursor`, que mantém o estado efetivo da navegação. Para cursores
     * inativos, a posição é obtida de `cursorStack`.
     *
     * O novo cursor é criado por `createCursor()`, podendo reutilizar um
     * identificador previamente liberado. A operação não altera qual cursor
     * está ativo nem modifica os nós ou os links da lista.
     *
     * Identificadores inválidos, inexistentes ou pertencentes a cursores
     * removidos são rejeitados sem modificar a lista.
     *
     * @param {number} cursor Identificador do cursor cuja posição será copiada.
     * @returns {number | undefined} Identificador do novo cursor ou `undefined`
     *                               quando o cursor de origem é inválido.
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
     * Serializa o estado da lista em um pacote CBOR.
     *
     * O pacote contém os dados necessários para reconstruir os nós,
     * seus sucessores, os índices recicláveis e, quando solicitado,
     * o estado dos cursores.
     *
     * O pacote pode ser restaurado por `HashedLinkedList.load()` ou pela
     * factory correspondente.
     *
     * @param {{cursors?: boolean}} [options={cursors:false}]
     *        Define se o estado dos cursores deve ser incluído.
     * @returns {Buffer} Pacote CBOR serializado.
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
     * Restaura uma lista a partir de um pacote CBOR produzido por `dump()`.
     *
     * Restaura os nós, seus valores, os índices sucessores e o modo de
     * navegação. Os cursores são restaurados somente se estiverem presentes
     * no pacote e `options.cursors` for `true`.
     *
     * @param {Buffer|Uint8Array} data Pacote serializado.
     * @param {{cursors?: boolean}} [options={cursors:false}]
     *        Define se os cursores disponíveis no pacote serão restaurados.
     * @returns {HashedLinkedList} Nova instância restaurada.
     * @throws {TypeError} Se o formato ou a versão do pacote forem inválidos.
     */
    static load(arg1, arg2, arg3, arg4) {
        if (arg1 === _loadToken) {
            return new HashedLinkedList(arg1, arg2, arg3 ?? { cursors: false }, arg4);
        }

        return new HashedLinkedList(HashedLinkedList.#token, arg1, arg2 ?? { cursors: false });
    }

    /**
     * Retorna o valor do nó atualmente selecionado pelo cursor sem avançá-lo.
     *
     * Esta é a propriedade que representa diretamente o estado atual da
     * iteração: enquanto `next()` movimenta o cursor, `current` apenas
     * observa o nó que ele está selecionando naquele momento.
     *
     * `current` não altera a posição do cursor e pode ser consultado
     * repetidamente sem modificar o estado da lista.
     *
     * Após `reset()`, quando o cursor ainda não foi posicionado por
     * `next()`, ou quando uma operação de remoção o invalida, `current`
     * retorna `undefined`.
     *
     * @returns {*} Valor do nó atualmente selecionado, ou `undefined`
     *              quando nenhum nó está selecionado.
     */
    get current() {
        return this.#cursor === UNKNOWN ? undefined : this.hashTable[this.#cursor];
    }

    /**
     * Retorna o valor armazenado no primeiro nó da lista.
     *
     * `head` representa o início estrutural da lista e não depende da
     * posição do cursor. Portanto, consultar `head` não altera nem substitui
     * o valor exposto por `current`.
     *
     * @returns {*} Valor do primeiro nó, ou `undefined` quando a lista está vazia.
     */
    get head() {
        return this.#head === UNKNOWN ? undefined : this.hashTable[this.#head];
    }

    /**
     * Retorna o valor armazenado no último nó da lista.
     *
     * `tail` representa o fim estrutural da lista e não depende da posição
     * do cursor. A consulta não altera `current`.
     *
     * @returns {*} Valor do último nó, ou `undefined` quando a lista está vazia.
     */
    get tail() {
        return this.#tail === UNKNOWN ? undefined : this.hashTable[this.#tail];
    }

    /**
     * Indica se `next()` utiliza travessia cíclica.
     *
     * Quando verdadeiro, alcançar `tail` faz a próxima movimentação retornar
     * ao `head`. Quando falso, `next()` permanece em `tail` depois de atingir
     * o fim e passa a retornar `undefined`.
     *
     * @returns {boolean} `true` quando a travessia é cíclica; caso contrário,
     *                    `false`.
     */
    get isCyclic() {
        return this.#cyclic;
    }

    /**
     * Retorna o número lógico de nós atualmente presentes na lista.
     *
     * O valor é calculado pela quantidade de índices ocupados em `idxNext`
     * menos a quantidade de índices mantidos em `freeStack`.
     *
     * A propriedade representa a quantidade de nós, não a posição do cursor:
     * alterar `current`, chamar `next()` ou chamar `reset()` não altera
     * `length`.
     *
     * @returns {number} Número lógico de nós presentes na lista.
     */
    get length() {
        return this.dataBus.occupied(this.idxNext) - this.dataBus.occupied(this.freeStack);
    }
}

export class HashedLinkedListFactory {

    /**
     * Cria uma fábrica que mantém uma instância compartilhada de Balloc.
     *
     * A instância é armazenada em `memory` e posteriormente pode ser
     * utilizada na criação de listas.
     *
     * @param {number} memSize Tamanho inicial da memória do Balloc em bytes.
     * @param {number} metadataSize Tamanho dos metadados do Balloc.
     */
    constructor(memSize = 128, metadataSize = 64) {
        this.memory = new Balloc(memSize, "32u", metadataSize);
    }

    /**
     * Cria uma HashedLinkedList utilizando o Balloc compartilhado pela
     * factory.
     *
     * @param {boolean} [cyclic=false] Define se a navegação por `next()`
     *        é cíclica.
     * @returns {HashedLinkedList} Lista criada sobre o armazenamento
     *                             compartilhado da factory.
     */
    createHashedLinkedList(cyclic = false) {
        return new HashedLinkedList(_factoryToken, cyclic, this.memory);
    }

    /**
     * Restaura uma HashedLinkedList utilizando o Balloc compartilhado pela
     * factory.
     *
     * Os dados serializados são carregados no armazenamento da factory,
     * em vez de criar um Balloc independente.
     *
     * @param {Buffer|Uint8Array} data Pacote serializado por `dump()`.
     * @param {{cursors?: boolean}} [options={cursors:false}]
     *        Define se os cursores serializados devem ser restaurados.
     * @returns {HashedLinkedList} Lista restaurada sobre o armazenamento
     *                             compartilhado da factory.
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
   * Cria uma exceção de desserialização.
   *
   * @param {string} message - Descrição da falha de desserialização.
   * @param {ErrorOptions} [options] - Opções da exceção.
   */
  constructor(message, options) {
    super(message, options);
  }
}
