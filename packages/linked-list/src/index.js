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
     * Cria uma lista encadeada simples armazenada em blocos de memória Balloc.
     * 
     * @overload
     * Cria os blocos necessários para armazenar os valores dos nós, 
     * os índices dos sucessores e as pilhas auxiliares.
     * Quando uma instância de Balloc é fornecida, ela é utilizada como memória
     * compartilhada para os valores dos nós, enquanto os índices são mantidos
     * em uma instância independente de Balloc.
     * 
     * @param {boolean} [cyclic=false] Define se a navegação por `next()` é
     *                                 cíclica.
     * @param {number} [memSize=128] Tamanho inicial da memória do Balloc
     *                               utilizado para armazenar os valores.
     * @param {string} [bucketSize="32u"] Configuração dos buckets do Balloc
     *                                    utilizado para armazenar os valores.
     * @param {number} [metadataSize=64] Tamanho dos metadados do Balloc
     *                                   utilizado para armazenar os valores.
     * @param {Balloc} [memory] Instância de Balloc compartilhada para armazenar
     *                          os valores. Quando omitida, uma nova instância
     *                          é criada com os parâmetros de memória.
     *
     * @overload
     * 
     * Também permite restaurar uma lista a partir de um pacote serializado
     * produzido por `dump()`. Essa forma de construção é destinada ao uso 
     * interno por `LinkedList.load()`.
     * 
     * @param {symbol} token Token privado da classe que autoriza a restauração.
     * @param {Buffer | Uint8Array} datapack Pacote serializado por `dump()`.
     * @param {{cursors?: boolean}} [options={cursors:false}] Define se os dados
     *        dos cursores presentes no pacote devem ser restaurados.
     * @param {Balloc} [memory] Instância de Balloc utilizada para armazenar os
     *                          valores restaurados. Quando omitida, uma nova
     *                          instância é criada com os parâmetros de memória
     *                          padrão.
     *
     * @throws {LinkedListDeserializationError} Quando o pacote serializado não possui o formato
     *                     ou a versão esperados.
     */
    constructor(arg1, arg2, arg3, arg4, arg5) {
        if (arg1 === LinkedList.#token) {
            try {
                const pack = decode(arg2);
                if (pack.format !== "LinkedList") throw new TypeError(`Não é possivel ler a estrutura. Esperada LinkedList, rebecida v${pack.format??"null"}.`);
                if (pack.version !== 1) throw new RangeError(`Versão de dump inválido. Esperada v1, rebecida v${pack.version??"null"}.`);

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
                throw new LinkedListDeserializationError("Não foi possivel desserializar o pacote de dados. Mais detalhes em cause...", {cause: e});
            }
        } else {
            if (arg1 !== null && arg1 !== undefined && typeof arg1 !== "boolean") {
                throw new TypeError("O argumento deve ser boolean, null ou undefined.");
            }
            this.dataBus = arg5 ?? new Balloc(arg2 ??  128, arg3 ??  "32u", arg4 ??  64);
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
        return this.idxBus.occupied(this.freeStack) > 0 ? this.idxBus.pop(this.freeStack) : UNKNOWN;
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
        const length = this.idxBus.occupied(this.cursorStack);
        for (let i = 0; i < length; i++) {
            const cursor = this.idxBus.get(this.cursorStack, i);
            if (cursor === DISABLED) continue;
            if (cursor === idx) this.idxBus.set(this.cursorStack, i, newIdx);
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
            this.idxBus.set(this.idxNext, this.#tail, idx);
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
        this.idxBus.set(this.idxNext, idx, this.#head);
        this.#head = idx;
        return value;
    }

    /**
     * Atualiza o valor armazenado no nó atualmente selecionado pelo cursor.
     *
     * Substitui o valor associado ao nó selecionado sem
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
         
         this.dataBus.set(this.values, this.#cursor, value);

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
     * Remove o primeiro nó da lista.
     *
     * O `head` é avançado para o sucessor do nó removido. Se o nó removido
     * também estiver selecionado pelo cursor, `current` deixa de selecionar
     * qualquer nó e passa a ser `undefined`.
     *
     * Quando o primeiro nó também é o `tail`, a lista torna-se vazia e
     * `head`, `tail` e `current` são invalidados.
     *
     * Assim como em `delete()`, o índice removido é retirado fisicamente
     * quando ocupa a última posição da alocação; caso contrário, é colocado
     * em `freeStack` para reutilização.
     *
     * @returns {*} Valor do primeiro nó removido, ou `undefined` quando
     *              a lista está vazia.
     */
    deleteFirst() {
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
                this.#cursor = UNKNOWN;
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
     * @returns {boolean} `true` após o avanço, ou `fase` se não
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
     * Retorna o valor que seria selecionado pela próxima chamada a `next()`,
     * sem alterar a posição do cursor.
     *
     * `peek()` observa a próxima posição de navegação sem produzir qualquer
     * efeito sobre `current`. Quando o cursor ainda não foi posicionado,
     * `peek()` retorna o valor de `head`, pois essa é a posição que `next()`
     * selecionaria em seguida.
     *
     * Em uma lista não cíclica, quando `current` está em `tail`, não existe
     * próximo nó e `peek()` retorna `undefined`.
     *
     * Em uma lista cíclica, quando `current` está em `tail`, a próxima posição
     * é `head` e `peek()` retorna o valor do primeiro nó.
     *
     * Quando a lista está vazia, retorna `undefined`.
     *
     * @returns {*} Valor do nó que seria selecionado pela próxima chamada a
     *              `next()`, ou `undefined` quando não existe próxima posição.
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
     * Remove todos os nós e reinicializa os blocos utilizados pela lista.
     *
     * Libera as alocações atuais, executa a coleta de lixo dos alocadores
     * e cria novos blocos vazios para os valores, sucessores e cursores.
     * O cursor ativo retorna ao cursor padrão, identificado por `0`.
     *
     * @param {boolean} [cyclic=this.#cyclic] Define o modo de navegação
     *                                        da lista após a limpeza.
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
        const length = this.idxBus.occupied(this.cursorStack);
        if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return undefined;
        if (this.idxBus.get(this.cursorStack, cursor) === DISABLED) return undefined;

        const state = cursor === this.#cursorIdx ? this.#cursor : this.idxBus.get(this.cursorStack, cursor);
        const clone = this.createCursor();
        this.idxBus.set(this.cursorStack, clone, state);
        return clone;
    }


    /**
     * Serializa o estado da lista.
     *
     * O pacote contém a versão do formato, o modo de navegação, os limites
     * da lista, o índice do cursor ativo e os dados serializados dos blocos
     * de valores, sucessores e pilhas auxiliares.
     *
     * O pacote pode ser utilizado por `LinkedList.load()` para restaurar
     * uma instância da lista.
     *
     * @param {{cursors?: boolean}} [options={cursors:false}] Define se os
     *        dados dos cursores e de suas pilhas auxiliares devem ser incluídos.
     * @returns {Uint8Array} Pacote binário com o estado serializado da lista.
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
     * Restaura uma lista encadeada a partir de um pacote binário.
     *
     * Decodifica os dados produzidos por `dump()` e constrói uma nova
     * instância de `LinkedList`, restaurando os blocos e o estado lógico
     * da lista.
     *
     * Os dados dos cursores são restaurados somente quando estão presentes
     * no pacote e `options.cursors` é `true`.
     *
     * @param {Buffer | Uint8Array} data Pacote serializado produzido por `dump()`.
     * @param {{cursors?: boolean}} [options={cursors:false}] Define se os dados
     *        de cursores presentes no pacote devem ser restaurados.
     * @param {Balloc} [memory] Instância de Balloc utilizada para restaurar
     *                          os valores. Quando omitida, uma nova instância
     *                          é criada.
     * @returns {LinkedList} Nova lista restaurada.
     * @throws {TypeError} Quando o formato ou a versão do pacote são inválidos.
     */
    static load(data, options = { cursors: false, }, memory) {
        return new LinkedList(LinkedList.#token, data, options, memory);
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
        return this.#cursor === UNKNOWN ? undefined : this.dataBus.get(this.values, this.#cursor);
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
        return this.#head === UNKNOWN ? undefined : this.dataBus.get(this.values, this.#head);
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
        return this.#tail === UNKNOWN ? undefined : this.dataBus.get(this.values, this.#tail);
    }

    /**
     * Indica se `next()` utiliza travessia cíclica.
     *
     * Quando verdadeiro, alcançar `tail` faz a próxima movimentação retornar
     * ao `head`. Quando falso, `next()` permanece em `tail` depois de atingir
     * o fim e passa a retornar `false`.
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
        return this.idxBus.occupied(this.idxNext) - this.idxBus.occupied(this.freeStack);
    }
}

export class LinkedListFactory {

    /**
     * Cria uma fábrica que mantém uma instância compartilhada de Balloc.
     *
     * A instância é armazenada em `memory` e posteriormente pode ser
     * utilizada na criação de listas.
     *
     * @param {number} memSize Tamanho inicial da memória do Balloc em bytes.
     * @param {string} bucketSize Configuração dos buckets do Balloc.
     * @param {number} metadataSize Tamanho dos metadados do Balloc.
     */
    constructor(memSize = 128, bucketSize = "32u", metadataSize = 64) {
        this.memory = new Balloc(memSize, bucketSize, metadataSize);
    }

    /**
     * Cria uma instância de `LinkedList` utilizando a memória compartilhada
     * mantida pela factory.
     *
     * @param {boolean} cyclic Define se a navegação deve ser cíclica.
     *                         Padrão: `false`.
     * @returns {LinkedList} Nova instância de `LinkedList`.
     */
    createLinkedList(cyclic = false) {
        return new LinkedList(cyclic, null, null, null, this.memory);
    }

    /**
     * Restaura uma lista encadeada a partir de um pacote serializado,
     * utilizando a memória compartilhada da fábrica.
     *
     * @param {Buffer | Uint8Array} data Pacote produzido por `LinkedList.dump()`.
     * @param {{cursors?: boolean}} [options={cursors:false}] Define se os dados
     *        de cursores presentes no pacote devem ser restaurados.
     * @returns {LinkedList} Nova lista restaurada.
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
   * Cria uma exceção de desserialização.
   *
   * @param {string} message - Descrição da falha de desserialização.
   * @param {ErrorOptions} [options] - Opções da exceção.
   */
  constructor(message, options) {
    super(message, options);
  }
}
