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
     * Os valores dos nós são armazenados em uma alocação de `data`, enquanto
     * os índices dos sucessores e os índices de nós liberados são mantidos em
     * alocações separadas de `idxs`.
     *
     * A lista mantém três posições distintas:
     * - `head`: primeiro nó da lista;
     * - `tail`: último nó da lista;
     * - `current`: valor associado ao nó atualmente selecionado pelo cursor.
     *
     * O cursor é independente de `head` e `tail`. Ele é inicialmente inválido
     * (`UNKNOWN`) e pode ser reposicionado por `next()` e `reset()`.
     *
     * Quando `cyclic` é verdadeiro, `next()` retorna ao `head` depois de
     * alcançar `tail`, permitindo a travessia repetida da lista.
     * @overload
     * @param {boolean} cyclic Define se `next()` deve reiniciar no `head`
     *                         após alcançar `tail`.
     * @param {number} memSize Tamanho inicial da alocação de memória usada
     *                         para armazenar os valores dos nós.
     * @param {string} bucketSize Configuração dos buckets usada pelo Balloc
     *                            que armazena os valores.
     * @param {number} metadataSize Tamanho dos metadados usados pelo Balloc
     *                              que armazena os valores.
     * @param {Balloc} memory Instância de Balloc usada para armazenar os valores.
     *                         Quando omitida, uma nova instância é criada com
     *                         `memSize`, `bucketSize` e `metadataSize`.
     */
    /**
     * Constructor privado para uso interno.
     * 
     * @overload
     * @param {symbol} token Token privado que permite acessar as propriedades
     *                       privadas da instância.
     * 
     * @param {Buffer | Uint8Array} datapack Um pacote de dados para ser carregado no objeto.
     * 
     * @param {Balloc} memory Instância de Balloc usada para armazenar os valores.
     *                         Quando omitida, uma nova instância é criada com
     *                         `memSize`, `bucketSize` e `metadataSize`.
     */
    constructor(arg1, arg2, arg3, arg4, arg5) {
        if (arg1 === LinkedList.#token) {
            const pack = decode(arg2);
            if (pack.format !== "LinkedList" || pack.version !== 1) throw new TypeError("Formato de dump inválido.");

            this.#cyclic = pack.cyclic;
            this.#head = pack.head;
            this.#tail = pack.tail;
            this.#cursorIdx = pack.cursorIdx;

            this.dataBus = arg3 !== null ? arg3: new Balloc(128, pack.type, 64);
            this.values = this.dataBus.load(pack.data.values);

            this.idxBus = new Balloc(128, "32u", 64);
            this.idxNext = this.idxBus.load(pack.indexes.idxNext);
            this.freeStack = this.idxBus.load(pack.indexes.freeStack);
            this.cursorStack = this.idxBus.load(pack.indexes.cursorStack);
            this.cursorFreeStack = this.idxBus.load(pack.indexes.cursorFreeStack);

            this.#cursor = this.idxBus.get(this.cursorStack, this.#cursorIdx);
            return;
        } else {
            this.dataBus = arg5??= new Balloc(arg2??=128, arg3??="32u", arg4??=64);;
            this.idxBus = new Balloc(arg5.size, "32u", arg5.headerSize);
            this.#cyclic = arg1;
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
        if (this.#cursor === UNKNOWN || this.#cursor === this.#tail) return undefined;

        const idx = this.idxBus.get(this.idxNext, this.#cursor);
        const value = this.dataBus.get(this.values, idx);
        const next = this.idxBus.get(this.idxNext, idx);

        this.#updateCursors(idx, this.#cyclic && (next === this.#tail) ? this.#head : next);

        this.idxBus.set(this.idxNext, this.#cursor, next);

        if (idx === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);

            if (this.#tail === idx) this.#tail = this.#cursor;
        } else {
            if (this.idxBus.occupied(this.freeStack) === this.idxBus.length(this.freeStack)) {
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
        if (this.#head === UNKNOWN) return undefined;

        const idx = this.#head;
        const value = this.dataBus.get(this.values, idx);
        const next = this.idxBus.get(this.idxNext, idx);

        this.#updateCursors(idx, this.#cyclic && (next === this.#tail) ? this.#head : next);

        if (idx === this.#tail) {
            this.#head = this.#tail = UNKNOWN;
            this.#cursor = UNKNOWN;
        } else {
            this.#head = next;
            if (this.#cursor === idx) this.#cursor = UNKNOWN;
        }

        if (idx === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
        } else {
            if (this.idxBus.occupied(this.freeStack) === this.idxBus.length(this.freeStack)) {
                this.idxBus.realloc(this.freeStack);
            }
            this.idxBus.push(this.freeStack, idx);
        }

        return value;
    }

    /**
     * Avança o cursor e retorna o valor atualmente selecionado.
     *
     * `current` é o estado observável mais diretamente associado a esta
     * operação: após `next()` retornar, `current` contém exatamente o valor
     * do nó para o qual o cursor foi movido.
     *
     * Quando o cursor está inicialmente inválido, `next()` o posiciona no
     * `head`. Nas chamadas seguintes, avança para o sucessor do nó atual.
     *
     * Em uma lista cíclica, alcançar `tail` faz o cursor retornar ao `head`.
     * Em uma lista não cíclica, alcançar `tail` faz `next()` retornar
     * `undefined` sem alterar o cursor; portanto, `current` continua
     * contendo o valor de `tail`.
     *
     * Quando a lista está vazia, retorna `undefined` e o cursor permanece
     * inválido.
     *
     * @returns {*} Valor selecionado pelo cursor após o avanço, ou
     *              `undefined` quando a lista está vazia ou quando uma
     *              lista não cíclica já está posicionada em `tail`.
     */
    next() {
        if (this.#tail === this.#head && this.#head == UNKNOWN) return undefined;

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
                    return undefined;
                } else {
                    this.#cursor = this.idxBus.get(this.idxNext, this.#cursor);
                }
            }
        }

        return this.dataBus.get(this.values, this.#cursor);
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

    clear(cyclic= this.#cyclic) {
        this.#cyclic = cyclic;
        this.#head = UNKNOWN;
        this.#tail = UNKNOWN;
        this.#cursor = UNKNOWN;
        this.#cursorIdx = 0;
        this.dataBus.free(this.values );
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

    dump() {
        return encode({
            format: "LinkedList",
            version: 1,
            cyclic: this.#cyclic,
            type: this.dataBus.bucketType,
            head: this.#head,
            tail: this.#tail,
            cursorIdx: this.#cursorIdx,
            data: {
                values: this.dataBus.dump(this.values)
            },
            indexes: {
                idxNext: this.idxBus.dump(this.idxNext),
                freeStack: this.idxBus.dump(this.freeStack),
                cursorStack: this.idxBus.dump(this.cursorStack),
                cursorFreeStack: this.idxBus.dump(this.cursorFreeStack)
            }
        });
    }

    static load(data, memory) {
        return new LinkedList(LinkedList.#token, data, memory);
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
     * mantida pela fábrica.
     *
     * @param {boolean} cyclic Define se a navegação deve ser cíclica.
     *                         Padrão: `false`.
     * @returns {LinkedList} Nova instância de `LinkedList`.
     */
    createLinkedList(cyclic = false) {
        return new LinkedList(cyclic, null, null, null, this.memory);
    }

    loadLinkedList(cyclic = false) {
        return LinkedList.load(data, this.memory);
    }
}
