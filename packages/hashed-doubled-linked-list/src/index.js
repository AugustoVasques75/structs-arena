import Balloc from "balloc";
import { decode, encode } from "cbor-x";

const UNKNOWN = 0xFFFFFFFF >>> 0;
const DISABLED = 0xFFFFFFFE >>> 0;

/**
 * Implementa uma lista duplamente ligada indexada, com armazenamento separado para
 * valores e metadados estruturais. Em vez de representar cada elemento por um objeto
 * com referências diretas ao antecessor e ao sucessor, a classe identifica os nós por
 * índices inteiros e mantém seus vínculos em buffers administrados por `Balloc`.
 *
 * Os valores propriamente ditos são armazenados em `dataBus`. O buffer `values`
 * relaciona cada índice de nó à posição de acesso ao valor; `idxNext` e
 * `idxPrevious` registram os índices dos nós sucessor e antecessor. `freeStack`
 * mantém índices liberados que podem ser reutilizados, evitando alocações estruturais
 * desnecessárias. Os valores especiais `UNKNOWN` e `DISABLED` representam,
 * respectivamente, uma posição sem nó associado e um cursor desativado.
 *
 * A lista mantém referências internas para o primeiro e o último nó (`head` e
 * `tail`) e oferece um cursor principal, além de cursores independentes. As operações
 * de navegação e edição que dependem de uma posição atuam sobre o cursor atualmente
 * selecionado. A remoção de um nó também atualiza os cursores que apontavam para ele.
 *
 * A configuração cíclica altera o comportamento de navegação e consulta nas
 * extremidades: em uma lista cíclica, avançar além do último elemento retorna ao
 * primeiro, e recuar antes do primeiro retorna ao último. A estrutura dos buffers
 * continua representando os vínculos entre nós por índices; a ciclicidade é aplicada
 * pelas operações da classe.
 *
 * A classe permite serializar seu estado em CBOR e reconstruí-lo posteriormente.
 * A serialização pode incluir os estados dos cursores, desde que essa opção seja
 * solicitada tanto na gravação quanto na restauração.
 */
export class HashedDoubledLinkedList {
    #cyclic = false;
    #head = UNKNOWN;
    #tail = UNKNOWN;
    #cursor = UNKNOWN;
    #cursorIdx = 0;

    static #token = Symbol("HashedDoubledLinkedList");

    /**
     * Inicializa uma lista vazia ou restaura uma instância a partir de um pacote CBOR.
     *
     * O construtor possui dois modos de operação, selecionados pelo primeiro argumento.
     * No modo público de criação, `arg1` define a ciclicidade e os argumentos seguintes
     * configuram o gerenciador `Balloc`, salvo quando uma instância pronta é fornecida
     * em `arg5`. No modo interno de restauração, `arg1` deve corresponder ao token
     * privado da classe; nesse caso, `arg2` contém os dados serializados, `arg3` contém
     * as opções de carregamento e `arg4` pode fornecer o gerenciador de memória.
     *
     * Na criação normal, são inicializados os buffers de valores, vínculos, nós livres
     * e cursores. O cursor principal é representado pela posição zero de `cursorStack`
     * e começa sem apontar para um nó (`UNKNOWN`).
     *
     * Na restauração, o pacote é decodificado e validado quanto ao identificador de
     * formato e à versão. Os buffers são carregados em `Balloc`; os cursores só são
     * restaurados quando o pacote os contém e a opção `cursors` também está habilitada.
     * Erros ocorridos nesse processo são encapsulados em
     * {@link HashedDoubledLinkedListDeserializationError}, preservando a causa original.
     *
     * @param {boolean|symbol} [arg1=false] Na criação, indica se a lista será cíclica.
     * Na restauração, deve ser o token privado usado por {@link HashedDoubledLinkedList.load}.
     * @param {number|Uint8Array} [arg2=128] Na criação, capacidade inicial de memória.
     * Na restauração, buffer CBOR produzido por {@link dump}.
     * @param {string|Object} [arg3="32u"] Na criação, tipo de bucket de `Balloc`.
     * Na restauração, objeto de opções; `cursors: true` solicita a restauração dos cursores.
     * @param {number|Balloc} [arg4=64] Na criação, tamanho dos metadados de `Balloc`.
     * Na restauração, instância opcional de `Balloc` que receberá os buffers.
     * @param {Balloc} [arg5] Instância opcional de `Balloc` usada no modo de criação.
     */
    constructor(arg1, arg2, arg3, arg4, arg5) {
        if (arg1 === HashedDoubledLinkedList.#token) {
            try {
                const pack = decode(arg2);

                if (pack?.format !== "HashedDoubledLinkedList") {
                    throw new TypeError(`Não é possível ler a estrutura. Esperada HashedDoubledLinkedList, recebida ${pack?.format ?? "null"}.`);
                }

                if (pack.version !== 1) {
                    throw new RangeError(`Versão de dump inválida. Esperada v1, recebida v${pack.version ?? "null"}.`);
                }

                const cursors = pack.cursors === true && arg3?.cursors === true;

                this.#cyclic = pack.cyclic;
                this.#head = pack.head;
                this.#tail = pack.tail;
                this.#cursor = UNKNOWN;
                this.#cursorIdx = 0;

                this.dataBus = pack.data.data;
                this.idxBus = arg4 ?? new Balloc(128, pack.type ?? "32u", 64);

                this.values = this.idxBus.load(pack.data.values);
                this.idxNext = this.idxBus.load(pack.indexes.idxNext);
                this.idxPrevious = this.idxBus.load(pack.indexes.idxPrevious);
                this.freeStack = this.idxBus.load(pack.indexes.freeStack);

                if (cursors) {
                    this.cursorStack = this.idxBus.load(pack.indexes.cursorStack);
                    this.cursorFreeStack = this.idxBus.load(pack.indexes.cursorFreeStack);

                    const length = this.idxBus.occupied(this.cursorStack);

                    if (!Number.isInteger(pack.cursorIdx) || pack.cursorIdx < 0 || pack.cursorIdx >= length) {
                        throw new RangeError("Índice do cursor principal inválido.");
                    }

                    this.#cursorIdx = pack.cursorIdx;
                    this.#cursor = this.idxBus.get(this.cursorStack, this.#cursorIdx);
                } else {
                    this.cursorStack = this.idxBus.alloc();
                    this.cursorFreeStack = this.idxBus.alloc();
                    this.idxBus.push(this.cursorStack, UNKNOWN);
                }
            } catch (e) {
                throw new HashedDoubledLinkedListDeserializationError(
                    "Erro ao desserializar o pacote de dados. Mais informações em `cause`.",
                    { cause: e }
                );
            }
        } else {
            this.dataBus = Object.create(null);
            this.idxBus = arg5 ?? new Balloc(arg2 ?? 128, arg3 ?? "32u", arg4 ?? 64);
            this.#cyclic = arg1 ?? false;

            this.values = this.idxBus.alloc();
            this.idxPrevious = this.idxBus.alloc();
            this.idxNext = this.idxBus.alloc();
            this.freeStack = this.idxBus.alloc();
            this.cursorStack = this.idxBus.alloc();
            this.cursorFreeStack = this.idxBus.alloc();

            this.idxBus.push(this.cursorStack, UNKNOWN);
        }
    }

    /**
     * Recupera um índice de nó anteriormente liberado.
     *
     * Consulta a quantidade de posições disponíveis em `freeStack`. Se houver índices
     * livres, remove e retorna o elemento do topo da pilha, seguindo a política LIFO.
     * A operação apenas recupera o índice: a reinicialização dos vínculos e a associação
     * do novo valor são responsabilidades de {@link #allocateNode}.
     *
     * @private
     * @returns {number} Índice reutilizável retirado de `freeStack`, ou `UNKNOWN` quando
     * não há posições livres.
     */
    #recycleNode() {
        return this.idxBus.occupied(this.freeStack) > 0
            ? this.idxBus.pop(this.freeStack)
            : UNKNOWN;
    }

    /**
     * Reserva um índice para um nó e associa a ele o valor informado.
     *
     * Primeiro tenta reutilizar um índice de `freeStack`. Se não houver índice disponível,
     * utiliza a próxima posição ainda não ocupada de `idxNext` e acrescenta essa posição
     * aos buffers `values`, `idxPrevious` e `idxNext`. Quando os buffers atingem sua
     * capacidade, solicita sua expansão ao gerenciador `Balloc`.
     *
     * Em uma posição reutilizada, restaura a correspondência do índice em `values` e
     * reinicializa os vínculos de antecessor e sucessor como `UNKNOWN`. Em seguida,
     * armazena o valor em `dataBus`, usando o índice do nó como chave. Este método não
     * conecta o nó à sequência lógica da lista nem altera `head` ou `tail`; a operação
     * pública que o invoca deve estabelecer esses vínculos.
     *
     * @private
     * @param {*} value Valor que será armazenado no nó recém-alocado.
     * @returns {number} Índice interno reservado para o novo nó.
     */
    #allocateNode(value) {
        let idx = this.#recycleNode();

        if (idx === UNKNOWN) {
            if (this.idxBus.occupied(this.values) === this.idxBus.length(this.values)) {
                this.idxBus.realloc(this.values);
                this.idxBus.realloc(this.idxPrevious);
                this.idxBus.realloc(this.idxNext);
            }

            idx = this.idxBus.occupied(this.idxNext);

            this.idxBus.push(this.values, idx);
            this.idxBus.push(this.idxPrevious, UNKNOWN);
            this.idxBus.push(this.idxNext, UNKNOWN);
        } else {
            // values armazena o índice de acesso ao dataBus, não o valor.
            this.idxBus.set(this.values, idx, idx);
            this.idxBus.set(this.idxPrevious, idx, UNKNOWN);
            this.idxBus.set(this.idxNext, idx, UNKNOWN);
        }

        this.dataBus[idx] = value;
        return idx;
    }

    /**
     * Libera o índice de um nó removido para que sua posição estrutural possa ser
     * reutilizada ou eliminada do final dos buffers.
     *
     * Quando `idx` corresponde à última posição ocupada, remove a última entrada dos
     * buffers `values`, `idxNext` e `idxPrevious`. Para qualquer outra posição,
     * acrescenta o índice a `freeStack`, expandindo essa pilha se necessário.
     *
     * O método pressupõe que o nó já foi desvinculado da lista e que seu valor foi
     * tratado pela operação chamadora. Não remove diretamente propriedades de `dataBus`
     * nem atualiza cursores.
     *
     * @private
     * @param {number} idx Índice do nó que deixou de pertencer à lista.
     * @returns {void}
     */
    #releaseNode(idx) {
        const last = this.idxBus.occupied(this.idxNext) - 1;

        if (idx === last) {
            this.idxBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
            this.idxBus.pop(this.idxPrevious);
            return;
        }

        if (this.idxBus.occupied(this.freeStack) === this.idxBus.length(this.freeStack)) {
            this.idxBus.realloc(this.freeStack);
        }

        this.idxBus.push(this.freeStack, idx);
    }

    /**
     * Atualiza as posições armazenadas para todos os cursores que apontam para um nó.
     *
     * Percorre as posições ocupadas de `cursorStack`. Cursores marcados como `DISABLED`
     * são ignorados; para os demais, toda ocorrência do índice `idx` é substituída por
     * `newIdx`. O índice zero corresponde ao cursor principal, e os demais identificam
     * cursores independentes.
     *
     * O estado do cursor principal ativo também é mantido em `#cursor`; por isso, a
     * operação de remoção chamadora deve atualizar esse campo quando necessário.
     *
     * @private
     * @param {number} idx Índice do nó que está sendo removido.
     * @param {number} newIdx Índice que substituirá a referência anterior. Pode ser
     * `UNKNOWN` quando os cursores devem ficar sem posição válida.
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
     * Insere um elemento imediatamente depois do nó apontado pelo cursor ativo.
     *
     * A posição do cursor não muda: ele continua apontando para o mesmo nó, e o novo
     * elemento passa a ser seu sucessor. Se o cursor estiver no `tail`, o novo nó passa
     * a ser o último elemento. Nos demais casos, os vínculos entre o cursor, o novo nó
     * e o antigo sucessor são atualizados nas duas direções.
     *
     * A operação exige um cursor ativo válido. Se o cursor estiver em `UNKNOWN`, nenhum
     * nó será alocado e a chamada retornará `undefined`.
     *
     * @param {*} value Valor a ser armazenado no novo elemento.
     * @returns {*} O valor inserido; `undefined` se não houver nó selecionado.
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
     * Insere um elemento imediatamente antes do nó apontado pelo cursor ativo.
     *
     * O cursor permanece na posição original, agora precedida pelo novo elemento.
     * Se o nó selecionado for o `head`, o novo nó passa a ser o primeiro elemento;
     * caso contrário, os vínculos entre o antigo antecessor, o novo nó e o cursor
     * são atualizados em ambas as direções.
     *
     * A operação exige um cursor ativo válido. Quando o cursor está em `UNKNOWN`,
     * nenhum nó é alocado.
     *
     * @param {*} value Valor a ser armazenado no novo elemento.
     * @returns {*} O valor inserido; `undefined` se o cursor não apontar para um nó.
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
     * Insere um elemento no início da lista e atualiza a referência `head`.
     *
     * Se a lista estiver vazia, o novo nó será simultaneamente `head` e `tail`.
     * Caso contrário, o antigo primeiro nó passa a ser sucessor do novo nó, e seu
     * vínculo de antecessor é atualizado. A posição dos cursores existentes não é
     * modificada por esta operação.
     *
     * @param {*} value Valor que será armazenado no novo primeiro elemento.
     * @returns {*} O próprio valor inserido.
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
     * Insere um elemento no final da lista e atualiza a referência `tail`.
     *
     * Se a lista estiver vazia, o novo nó será simultaneamente `head` e `tail`.
     * Caso contrário, o antigo último nó passa a ser antecessor do novo nó, e seu
     * vínculo de próximo elemento é atualizado. Os cursores existentes mantêm suas
     * posições.
     *
     * @param {*} value Valor que será armazenado no novo último elemento.
     * @returns {*} O próprio valor inserido.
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
     * Substitui o valor armazenado no nó apontado pelo cursor ativo.
     *
     * Localiza a posição do valor por meio do índice do nó em `values` e sobrescreve
     * a entrada correspondente em `dataBus`. Não cria nem remove nós, não altera os
     * vínculos da lista e não modifica a posição de nenhum cursor.
     *
     * @param {*} value Novo valor a ser armazenado no nó selecionado.
     * @returns {boolean} `true` quando existe um nó selecionado e seu valor é atualizado;
     * `false` quando o cursor está em `UNKNOWN`, sem realizar alterações.
     */
    set(value) {
        if (this.#cursor === UNKNOWN) return false;

        this.dataBus[this.idxBus.get(this.values, this.#cursor)] = value;
        return true;
    }

    /**
     * Remove o nó apontado pelo cursor ativo e reposiciona os cursores afetados.
     *
     * Se o cursor estiver em `UNKNOWN`, retorna `undefined`. Quando o nó selecionado
     * for o primeiro ou o último da lista, a operação delega a remoção a
     * {@link deleteHead} ou {@link deleteTail}. Para um nó intermediário, conecta
     * diretamente seu antecessor ao sucessor, recupera e apaga o valor em `dataBus`,
     * atualiza todos os cursores que apontavam para o nó removido e libera seu índice.
     *
     * O cursor ativo passa a apontar para o sucessor quando `forward` é `true`, ou
     * para o antecessor quando `forward` é `false`. O argumento determina o destino
     * após a remoção, não qual elemento será removido.
     *
     * @param {boolean} [forward=true] Direção do reposicionamento dos cursores:
     * `true` seleciona o próximo nó; `false` seleciona o nó anterior. Nas remoções
     * de extremidade, aplica-se a regra específica de {@link deleteHead} ou
     * {@link deleteTail}.
     * @returns {*} Valor que estava armazenado no nó removido, ou `undefined` se
     * o cursor ativo não apontar para um nó válido.
     */
    delete(forward = true) {
        if (this.#cursor === UNKNOWN) return undefined;
        if (this.#cursor === this.#head) return this.deleteHead(forward);
        if (this.#cursor === this.#tail) return this.deleteTail(forward);

        const oldNode = this.#cursor;
        const nextNode = this.idxBus.get(this.idxNext, oldNode);
        const previousNode = this.idxBus.get(this.idxPrevious, oldNode);
        const value = this.dataBus[this.idxBus.get(this.values, oldNode)];

        delete this.dataBus[this.idxBus.get(this.values, oldNode)];

        this.idxBus.set(this.idxNext, previousNode, nextNode);
        this.idxBus.set(this.idxPrevious, nextNode, previousNode);

        const target = forward ? nextNode : previousNode;

        this.#updateCursors(oldNode, target);
        this.#cursor = target;

        this.#releaseNode(oldNode);

        return value;
    }

    /**
     * Remove o nó imediatamente anterior ao cursor ativo.
     *
     * Se o cursor não apontar para um nó ou não houver antecessor, retorna `undefined`.
     * Quando o antecessor for o `head`, delega a operação a {@link deleteHead}.
     * Nos demais casos, conecta o antecessor do nó removido diretamente ao cursor,
     * apaga o valor em `dataBus`, atualiza os outros cursores que apontavam para o
     * nó excluído e libera seu índice.
     *
     * O cursor ativo permanece na posição em que estava. O parâmetro `forward` define
     * o destino dos demais cursores afetados: o cursor atual ou o antecessor do nó
     * removido.
     *
     * @param {boolean} [forward=true] Com `true`, os cursores afetados são direcionados
     * ao nó que sucedia o removido (o cursor atual); com `false`, ao antecessor do removido.
     * @returns {*} Valor removido, ou `undefined` se não houver cursor válido ou antecessor.
     */
    deleteBefore(forward = true) {
        if (this.#cursor === UNKNOWN) return undefined;

        const oldNode = this.idxBus.get(this.idxPrevious, this.#cursor);

        if (oldNode === UNKNOWN) return undefined;
        if (oldNode === this.#head) return this.deleteHead(forward);

        const nextNode = this.#cursor;
        const previousNode = this.idxBus.get(this.idxPrevious, oldNode);
        const value = this.dataBus[this.idxBus.get(this.values, oldNode)];

        delete this.dataBus[this.idxBus.get(this.values, oldNode)];

        this.idxBus.set(this.idxNext, previousNode, nextNode);
        this.idxBus.set(this.idxPrevious, nextNode, previousNode);

        this.#updateCursors(oldNode, forward ? nextNode : previousNode);
        this.#releaseNode(oldNode);

        return value;
    }

    /**
     * Remove o nó imediatamente posterior ao cursor ativo.
     *
     * Se o cursor não apontar para um nó ou não houver sucessor, retorna `undefined`.
     * Quando o sucessor for o `tail`, delega a remoção a {@link deleteTail}. Nos demais
     * casos, conecta o cursor diretamente ao sucessor do nó removido, apaga o valor
     * correspondente em `dataBus`, atualiza os outros cursores que apontavam para o
     * nó excluído e libera seu índice.
     *
     * O cursor ativo não é movido. O argumento `forward` define se os demais cursores
     * que apontavam para o nó removido serão direcionados ao sucessor dele ou ao cursor
     * atual, que era seu antecessor.
     *
     * @param {boolean} [forward=true] Com `true`, os cursores afetados passam ao sucessor
     * do nó removido; com `false`, passam ao cursor atual.
     * @returns {*} Valor removido, ou `undefined` se não houver cursor válido ou sucessor.
     */
    deleteAfter(forward = true) {
        if (this.#cursor === UNKNOWN) return undefined;

        const oldNode = this.idxBus.get(this.idxNext, this.#cursor);

        if (oldNode === UNKNOWN) return undefined;
        if (oldNode === this.#tail) return this.deleteTail(forward);

        const nextNode = this.idxBus.get(this.idxNext, oldNode);
        const previousNode = this.#cursor;
        const value = this.dataBus[this.idxBus.get(this.values, oldNode)];

        delete this.dataBus[this.idxBus.get(this.values, oldNode)];

        this.idxBus.set(this.idxNext, previousNode, nextNode);
        this.idxBus.set(this.idxPrevious, nextNode, previousNode);

        this.#updateCursors(oldNode, forward ? nextNode : previousNode);
        this.#releaseNode(oldNode);

        return value;
    }

    /**
     * Remove o primeiro elemento da lista e atualiza a referência `head`.
     *
     * Se a lista estiver vazia, retorna `undefined`. Se houver apenas um nó, define
     * `head` e `tail` como `UNKNOWN`. Caso contrário, o sucessor do nó removido passa
     * a ser o novo `head` e recebe `UNKNOWN` como índice de antecessor.
     *
     * O valor é removido de `dataBus` e o índice do nó é liberado. Os cursores que
     * apontavam para o nó removido são reposicionados no novo `head` quando `forward`
     * é `true`, ou em `UNKNOWN` quando `forward` é `false`. Essa regra também é aplicada
     * ao cursor principal quando ele estava no nó removido.
     *
     * @param {boolean} [forward=true] Define o destino dos cursores que apontavam para
     * o primeiro nó: novo `head` (`true`) ou `UNKNOWN` (`false`).
     * @returns {*} Valor removido; `undefined` se a lista estiver vazia.
     */
    deleteHead(forward = true) {
        if (this.#head === UNKNOWN) return undefined;

        const oldNode = this.#head;
        const value = this.dataBus[this.idxBus.get(this.values, oldNode)];

        delete this.dataBus[this.idxBus.get(this.values, oldNode)];

        let nextNode;

        if (this.#head === this.#tail) {
            nextNode = UNKNOWN;
            this.#tail = UNKNOWN;
        } else {
            nextNode = this.idxBus.get(this.idxNext, oldNode);
            this.idxBus.set(this.idxPrevious, nextNode, UNKNOWN);
        }

        this.#head = nextNode;

        if (this.#cursor === oldNode) {
            this.#cursor = forward ? nextNode : UNKNOWN;
        }

        this.#updateCursors(oldNode, forward ? nextNode : UNKNOWN);
        this.#releaseNode(oldNode);

        return value;
    }

    /**
     * Remove o último elemento da lista e atualiza a referência `tail`.
     *
     * Se a lista estiver vazia, retorna `undefined`. Se houver apenas um nó, define
     * `head` e `tail` como `UNKNOWN`. Caso contrário, o antecessor do nó removido passa
     * a ser o novo `tail` e recebe `UNKNOWN` como índice de sucessor.
     *
     * O valor é removido de `dataBus`, o índice é liberado e os cursores que apontavam
     * para o nó removido são reposicionados no novo `tail` ou em `UNKNOWN`, conforme
     * o argumento `forward`.
     *
     * @param {boolean} [forward=true] Define o destino dos cursores que apontavam para
     * o último nó: novo `tail` (`true`) ou `UNKNOWN` (`false`).
     * @returns {*} Valor removido; `undefined` se a lista estiver vazia.
     */
    deleteTail(forward = true) {
        if (this.#tail === UNKNOWN) return undefined;

        const oldNode = this.#tail;
        const value = this.dataBus[this.idxBus.get(this.values, oldNode)];

        delete this.dataBus[this.idxBus.get(this.values, oldNode)];

        let previousNode;

        if (this.#head === this.#tail) {
            previousNode = UNKNOWN;
            this.#head = UNKNOWN;
        } else {
            previousNode = this.idxBus.get(this.idxPrevious, oldNode);
            this.idxBus.set(this.idxNext, previousNode, UNKNOWN);
        }

        this.#tail = previousNode;

        if (this.#cursor === oldNode) {
            this.#cursor = forward ? previousNode : UNKNOWN;
        }

        this.#updateCursors(oldNode, forward ? previousNode : UNKNOWN);
        this.#releaseNode(oldNode);

        return value;
    }

    /**
     * Avança o cursor ativo para o próximo elemento.
     *
     * Em uma lista vazia, retorna `false`. Se o cursor estiver em `UNKNOWN`, posiciona-o
     * no `head`. Caso contrário, avança para o sucessor. Em listas não cíclicas, tentar
     * avançar quando o cursor já está no `tail` retorna `false` e preserva a posição.
     * Em listas cíclicas, avançar a partir do `tail` reposiciona o cursor no `head`.
     *
     * A operação altera somente o cursor ativo; não modifica os nós nem seus vínculos.
     *
     * @returns {boolean} `true` se o cursor foi posicionado ou avançou; `false` se a
     * lista estiver vazia ou se uma lista não cíclica já estiver no último elemento.
     */
    next() {
        if (this.#head === UNKNOWN) return false;

        if (this.#cursor === UNKNOWN) {
            this.#cursor = this.#head;
        } else if (this.#cyclic) {
            this.#cursor = this.#cursor === this.#tail
                ? this.#head
                : this.idxBus.get(this.idxNext, this.#cursor);
        } else {
            if (this.#cursor === this.#tail) return false;
            this.#cursor = this.idxBus.get(this.idxNext, this.#cursor);
        }

        return true;
    }

    /**
     * Recua o cursor ativo para o elemento anterior.
     *
     * Em uma lista vazia, retorna `false`. Se o cursor estiver em `UNKNOWN`, posiciona-o
     * no `tail`. Caso contrário, recua para o antecessor. Em listas não cíclicas, tentar
     * recuar quando o cursor já está no `head` retorna `false` e preserva a posição.
     * Em listas cíclicas, recuar a partir do `head` reposiciona o cursor no `tail`.
     *
     * A operação altera somente o cursor ativo.
     *
     * @returns {boolean} `true` se o cursor foi posicionado ou recuou; `false` se a
     * lista estiver vazia ou se uma lista não cíclica já estiver no primeiro elemento.
     */
    previous() {
        if (this.#tail === UNKNOWN) return false;

        if (this.#cursor === UNKNOWN) {
            this.#cursor = this.#tail;
        } else if (this.#cyclic) {
            this.#cursor = this.#cursor === this.#head
                ? this.#tail
                : this.idxBus.get(this.idxPrevious, this.#cursor);
        } else {
            if (this.#cursor === this.#head) return false;
            this.#cursor = this.idxBus.get(this.idxPrevious, this.#cursor);
        }

        return true;
    }

    /**
     * Consulta o valor do elemento posterior ao cursor sem mover o cursor.
     *
     * Se a lista estiver vazia, retorna `undefined`. Quando o cursor está em `UNKNOWN`,
     * consulta o `head`. Quando está no `tail`, retorna o valor do `head` em listas
     * cíclicas ou `undefined` em listas não cíclicas. Nas posições intermediárias,
     * consulta o nó indicado por `idxNext`.
     *
     * A operação não altera o cursor nem os vínculos da lista. Como `undefined` pode
     * ser um valor armazenado, o retorno isolado não permite distinguir um elemento
     * inexistente de um elemento cujo conteúdo seja `undefined`.
     *
     * @returns {*} Valor do próximo elemento segundo as regras de posicionamento e
     * ciclicidade, ou `undefined` quando não houver elemento consultável.
     */
    peekAfter() {
        if (this.#head === UNKNOWN) return undefined;

        if (this.#cursor === UNKNOWN) {
            return this.dataBus[this.idxBus.get(this.values, this.#head)];
        }

        if (this.#cursor === this.#tail) {
            return this.#cyclic
                ? this.dataBus[this.idxBus.get(this.values, this.#head)]
                : undefined;
        }

        const idx = this.idxBus.get(this.idxNext, this.#cursor);
        return this.dataBus[this.idxBus.get(this.values, idx)];
    }

    /**
     * Consulta o valor do elemento anterior ao cursor sem mover o cursor.
     *
     * Se a lista estiver vazia, retorna `undefined`. Quando o cursor está em `UNKNOWN`,
     * consulta o `tail`. Quando está no `head`, retorna o valor do `tail` em listas
     * cíclicas ou `undefined` em listas não cíclicas. Nas posições intermediárias,
     * consulta o nó indicado por `idxPrevious`.
     *
     * A operação não altera o cursor nem os vínculos da lista. Como `undefined` pode
     * ser um valor armazenado, o retorno isolado não distingue ausência de elemento
     * de um elemento cujo conteúdo seja `undefined`.
     *
     * @returns {*} Valor do elemento anterior segundo as regras de posicionamento e
     * ciclicidade, ou `undefined` quando não houver elemento consultável.
     */
    peekBefore() {
        if (this.#tail === UNKNOWN) return undefined;

        if (this.#cursor === UNKNOWN) {
            return this.dataBus[this.idxBus.get(this.values, this.#tail)];
        }

        if (this.#cursor === this.#head) {
            return this.#cyclic
                ? this.dataBus[this.idxBus.get(this.values, this.#tail)]
                : undefined;
        }

        const idx = this.idxBus.get(this.idxPrevious, this.#cursor);
        return this.dataBus[this.idxBus.get(this.values, idx)];
    }

    /**
     * Coloca o cursor ativo no estado sem posição (`UNKNOWN`).
     *
     * Não remove elementos, não altera `head` ou `tail` e não modifica os cursores
     * independentes. Após a chamada, `next()` posicionará o cursor no `head`, enquanto
     * `previous()` o posicionará no `tail`, desde que a lista não esteja vazia.
     *
     * @returns {void}
     */
    reset() {
        this.#cursor = UNKNOWN;
    }

    /**
     * Remove todos os elementos e reinicializa os buffers internos da lista.
     *
     * Redefine `head`, `tail`, o cursor principal e seu índice. Libera no gerenciador
     * `Balloc` os buffers de valores, vínculos, nós livres e cursores; substitui
     * `dataBus` por um objeto vazio; executa a coleta de lixo do gerenciador; e aloca
     * novamente os buffers necessários para uma lista vazia.
     *
     * A instância e seu gerenciador de memória são preservados, mas todos os elementos
     * e cursores independentes existentes são descartados. A lista volta a possuir
     * somente o cursor principal, na posição zero de `cursorStack`.
     *
     * @param {boolean} [cyclic=this.#cyclic] Configuração de ciclicidade após a limpeza.
     * Se omitida, mantém o valor atual de `#cyclic`.
     * @returns {void}
     */
    clear(cyclic = this.#cyclic) {
        this.#cyclic = cyclic;
        this.#head = UNKNOWN;
        this.#tail = UNKNOWN;
        this.#cursor = UNKNOWN;
        this.#cursorIdx = 0;

        this.idxBus.free(this.values);
        this.idxBus.free(this.idxNext);
        this.idxBus.free(this.idxPrevious);
        this.idxBus.free(this.freeStack);
        this.idxBus.free(this.cursorStack);
        this.idxBus.free(this.cursorFreeStack);

        this.dataBus = Object.create(null);
        this.idxBus.gc();

        this.values = this.idxBus.alloc();
        this.idxNext = this.idxBus.alloc();
        this.idxPrevious = this.idxBus.alloc();
        this.freeStack = this.idxBus.alloc();
        this.cursorStack = this.idxBus.alloc();
        this.cursorFreeStack = this.idxBus.alloc();

        this.idxBus.push(this.cursorStack, UNKNOWN);
    }

    /**
     * Cria um cursor independente e retorna seu identificador.
     *
     * O identificador zero é reservado ao cursor principal. Os cursores adicionais
     * ocupam posições positivas em `cursorStack`. Se `cursorFreeStack` contiver
     * identificadores reutilizáveis, um deles será recuperado; caso contrário, uma
     * nova posição será acrescentada ao buffer, que será expandido se necessário.
     *
     * O cursor criado começa em `UNKNOWN`, sem selecionar qualquer nó. Sua criação
     * não altera o cursor ativo; a seleção é realizada por {@link setCursor}.
     *
     * @returns {number} Identificador inteiro do cursor criado.
     */
    createCursor() {
        if (this.idxBus.occupied(this.cursorFreeStack) > 0) {
            const cursor = this.idxBus.pop(this.cursorFreeStack);
            this.idxBus.set(this.cursorStack, cursor, UNKNOWN);
            return cursor;
        }

        const cursor = this.idxBus.occupied(this.cursorStack);

        if (cursor === this.idxBus.length(this.cursorStack)) {
            this.idxBus.realloc(this.cursorStack);
        }

        this.idxBus.push(this.cursorStack, UNKNOWN);
        return cursor;
    }

    /**
     * Desativa um cursor independente e libera seu identificador para reutilização.
     *
     * O cursor principal, de identificador zero, não pode ser removido. Também são
     * rejeitados identificadores não inteiros, fora do intervalo ocupado ou já
     * marcados como `DISABLED`. Um cursor válido é marcado como desativado.
     *
     * Se ele ocupar a última posição de `cursorStack`, essa posição é removida.
     * Caso contrário, seu identificador é acrescentado a `cursorFreeStack`. Se o
     * cursor removido era o ativo, o cursor principal passa a ser o ativo novamente
     * e seu estado é restaurado de `cursorStack`.
     *
     * @param {number} cursor Identificador do cursor independente a ser desativado.
     * @returns {boolean} `true` quando a exclusão é realizada; `false` quando o
     * identificador é inválido, corresponde ao cursor principal ou já está desativado.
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
     * Seleciona o cursor que será utilizado pelas operações dependentes de posição.
     *
     * Antes da troca, salva em `cursorStack` o estado do cursor atualmente ativo.
     * Em seguida, carrega o estado associado ao identificador solicitado em `#cursor`
     * e atualiza `#cursorIdx`. O identificador zero seleciona o cursor principal.
     *
     * A seleção é rejeitada para identificadores não inteiros, negativos, fora do
     * intervalo ocupado ou marcados como `DISABLED`. Selecionar o cursor que já está
     * ativo retorna sucesso sem alterar seu estado.
     *
     * @param {number} cursor Identificador do cursor que deverá se tornar ativo.
     * @returns {boolean} `true` se a seleção for aceita; `false` se o identificador
     * for inválido ou corresponder a um cursor desativado.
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
     * Cria um novo cursor independente com a mesma posição de outro cursor.
     *
     * Valida o identificador de origem e rejeita posições inexistentes ou desativadas.
     * Se a origem for o cursor ativo, copia o estado de `#cursor`; caso contrário,
     * obtém o estado diretamente de `cursorStack`. Em seguida, cria um cursor por
     * meio de {@link createCursor} e grava nele a posição copiada.
     *
     * A cópia possui identificador próprio e passa a evoluir independentemente da
     * origem. A operação não seleciona o novo cursor como ativo e não modifica a
     * posição do cursor de origem.
     *
     * @param {number} cursor Identificador do cursor cuja posição será clonada.
     * @returns {number|undefined} Identificador do novo cursor, ou `undefined` se a
     * origem não existir ou estiver desativada.
     */
    cloneCursor(cursor) {
        const length = this.idxBus.occupied(this.cursorStack);

        if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return undefined;
        if (this.idxBus.get(this.cursorStack, cursor) === DISABLED) return undefined;

        const state = cursor === this.#cursorIdx
            ? this.#cursor
            : this.idxBus.get(this.cursorStack, cursor);

        const clone = this.createCursor();
        this.idxBus.set(this.cursorStack, clone, state);

        return clone;
    }

    /**
     * Serializa o estado atual da lista em um buffer binário CBOR.
     *
     * O pacote inclui o identificador do formato, a versão do esquema, a configuração
     * de ciclicidade, os índices de `head` e `tail`, o tipo de bucket, os dados
     * armazenados e os buffers necessários para reconstruir os valores e os vínculos
     * entre nós. Antes de gerar o pacote, sincroniza o estado do cursor ativo com sua
     * posição em `cursorStack`.
     *
     * Por padrão, os cursores independentes não são incluídos. Quando `options.cursors`
     * é `true`, o pacote também contém `cursorStack`, `cursorFreeStack` e o índice do
     * cursor que estava ativo. Para restaurar esses estados, a opção correspondente
     * também precisa ser habilitada durante o carregamento.
     *
     * @param {Object} [options={ cursors: false }] Opções de serialização.
     * @param {boolean} [options.cursors=false] Se `true`, inclui os estados e as
     * estruturas de gerenciamento dos cursores. Se omitido ou `false`, serializa
     * somente os dados e índices da lista.
     * @returns {Uint8Array} Buffer CBOR que representa o estado serializado e pode
     * ser fornecido a {@link HashedDoubledLinkedList.load}.
     */
    dump(options = { cursors: false }) {
        this.idxBus.set(this.cursorStack, this.#cursorIdx, this.#cursor);

        return encode({
            format: "HashedDoubledLinkedList",
            version: 1,
            cyclic: this.#cyclic,
            type: this.dataBus.wordType,
            head: this.#head,
            tail: this.#tail,
            cursors: options.cursors,
            cursorIdx: options.cursors ? this.#cursorIdx : 0,
            cursor: this.#cursor,
            data: {
                values: this.idxBus.dump(this.values),
                data: this.dataBus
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
     * Reconstrói uma lista a partir de um buffer CBOR produzido por {@link dump}.
     *
     * Encaminha os dados ao construtor em seu modo interno de desserialização. O
     * pacote é decodificado, validado quanto ao formato e à versão, e seus buffers
     * são carregados em um gerenciador `Balloc`. Se `memory` for fornecido, ele será
     * utilizado como destino; caso contrário, o construtor criará um gerenciador.
     *
     * Os estados dos cursores só são restaurados quando o pacote os contém e
     * `options.cursors` é `true`. Caso contrário, a instância restaurada terá apenas
     * o cursor principal, inicialmente sem posição válida.
     *
     * @static
     * @param {Uint8Array} data Buffer CBOR contendo o estado serializado da lista.
     * @param {Object} [options={ cursors: false }] Opções de restauração.
     * @param {boolean} [options.cursors=false] Solicita a restauração dos cursores,
     * desde que eles tenham sido incluídos no pacote original.
     * @param {Balloc} [memory] Gerenciador de memória no qual os buffers serão carregados.
     * Se omitido, um novo gerenciador será criado.
     * @returns {HashedDoubledLinkedList} Nova instância reconstruída.
     * @throws {HashedDoubledLinkedListDeserializationError} Se houver falha na
     * decodificação, validação ou restauração do pacote.
     */
    static load(data, options = { cursors: false }, memory) {
        return new HashedDoubledLinkedList(
            HashedDoubledLinkedList.#token,
            data,
            options,
            memory
        );
    }

    /**
     * Retorna o valor armazenado no nó apontado pelo cursor ativo.
     *
     * Se o cursor estiver em `UNKNOWN`, não existe nó selecionado e o resultado será
     * `undefined`. Caso contrário, o índice do nó é utilizado para localizar o valor
     * correspondente em `dataBus`. A consulta não altera a posição do cursor.
     *
     * Como `undefined` também pode ser armazenado como valor, esse retorno não permite,
     * isoladamente, distinguir ausência de nó de um nó cujo valor seja `undefined`.
     *
     * @returns {*} Valor do nó atual ou `undefined` quando o cursor não aponta para
     * um nó válido.
     */
    get current() {
        return this.#cursor === UNKNOWN
            ? undefined
            : this.dataBus[this.idxBus.get(this.values, this.#cursor)];
    }

    /**
     * Retorna o valor armazenado no último nó da lista.
     *
     * A consulta utiliza a referência interna `#tail` e não depende da posição do
     * cursor ativo. Não altera a estrutura nem o estado dos cursores.
     *
     * @returns {*} Valor do último elemento, ou `undefined` quando a lista está vazia.
     * Um último elemento cujo valor seja `undefined` produz o mesmo retorno.
     */
    get tail() {
        return this.#tail === UNKNOWN
            ? undefined
            : this.dataBus[this.idxBus.get(this.values, this.#tail)];
    }

    /**
     * Informa se a lista está configurada para navegação cíclica.
     *
     * Quando `true`, a navegação pode passar do `tail` ao `head` e do `head` ao
     * `tail`. Quando `false`, as operações de navegação respeitam as extremidades.
     * A propriedade é somente leitura; a configuração é definida na criação ou
     * modificada por {@link clear}.
     *
     * @returns {boolean} `true` se a lista for cíclica; caso contrário, `false`.
     */
    get isCyclic() {
        return this.#cyclic;
    }

    /**
     * Retorna a quantidade de nós atualmente pertencentes à lista.
     *
     * O valor é calculado pela diferença entre a quantidade de posições ocupadas em
     * `idxNext` e a quantidade de índices armazenados em `freeStack`. Assim, posições
     * liberadas que aguardam reutilização não são contabilizadas como elementos válidos.
     *
     * A propriedade não representa a capacidade reservada dos buffers nem mantém um
     * contador independente; seu resultado é calculado a partir do estado do gerenciador.
     *
     * @returns {number} Quantidade atual de elementos válidos da lista.
     */
    get length() {
        return this.idxBus.occupied(this.idxNext) - this.idxBus.occupied(this.freeStack);
    }
}

/**
 * Fábrica de listas {@link HashedDoubledLinkedList} que compartilham um mesmo
 * gerenciador de memória `Balloc`.
 *
 * A fábrica cria uma instância de `Balloc` e a fornece às listas criadas ou
 * restauradas por seus métodos. O compartilhamento ocorre no nível do gerenciador
 * de buffers: cada lista mantém seus próprios dados, índices e vínculos, mas utiliza
 * a mesma infraestrutura de alocação de memória.
 */
export class HashedDoubledLinkedListFactory {
    /**
     * Cria o gerenciador de memória compartilhado pelas listas desta fábrica.
     *
     * Valida os limites de `memSize` e `metadataSize` antes de instanciar `Balloc`.
     * Ambos devem ser inteiros seguros; a capacidade inicial deve estar entre 2 e
     * `0x80000000`, e o tamanho dos metadados entre 16 e `0x80000000`, inclusive.
     * O tipo de bucket é encaminhado ao construtor de `Balloc`, que é responsável
     * por validar sua configuração.
     *
     * @param {number} [memSize=128] Capacidade inicial de memória. Deve ser um inteiro
     * seguro entre 2 e `0x80000000`.
     * @param {string} [bucketSize="32u"] Tipo de bucket reconhecido por `Balloc`.
     * @param {number} [metadataSize=64] Tamanho inicial dos metadados. Deve ser um
     * inteiro seguro entre 16 e `0x80000000`.
     * @throws {RangeError} Se `memSize` ou `metadataSize` não forem inteiros seguros
     * ou estiverem fora dos limites aceitos.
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
     * Cria uma lista vazia utilizando o gerenciador de memória compartilhado pela fábrica.
     *
     * A nova instância recebe `this.memory` como seu gerenciador `Balloc`, não criando
     * um gerenciador independente. Os buffers e os dados lógicos da lista continuam
     * pertencendo à instância criada, embora sua alocação seja administrada pelo
     * gerenciador comum.
     *
     * @param {boolean} [cyclic=false] Define se a navegação da lista será cíclica.
     * @returns {HashedDoubledLinkedList} Nova lista vazia associada a `this.memory`.
     */
    createHashedDoubledLinkedList(cyclic = false) {
        return new HashedDoubledLinkedList(cyclic, null, null, null, this.memory);
    }

    /**
     * Restaura uma lista serializada utilizando o gerenciador de memória da fábrica.
     *
     * Encaminha o buffer e as opções para {@link HashedDoubledLinkedList.load},
     * fornecendo `this.memory` como gerenciador de destino. A lista restaurada passa,
     * portanto, a utilizar a mesma instância de `Balloc` das demais listas administradas
     * por esta fábrica.
     *
     * A restauração dos cursores depende de eles terem sido incluídos no pacote e de
     * `options.cursors` estar habilitado.
     *
     * @param {Uint8Array} data Buffer CBOR produzido por {@link HashedDoubledLinkedList.dump}.
     * @param {Object} [options={ cursors: false }] Opções encaminhadas ao método estático
     * `load`.
     * @param {boolean} [options.cursors=false] Solicita a restauração dos cursores,
     * caso seus estados estejam presentes no pacote.
     * @returns {HashedDoubledLinkedList} Instância restaurada e associada ao gerenciador
     * compartilhado da fábrica.
     * @throws {HashedDoubledLinkedListDeserializationError} Se a desserialização falhar.
     */
    loadHashedDoubledLinkedList(data, options = { cursors: false }) {
        return HashedDoubledLinkedList.load(data, options, this.memory);
    }
}

/**
 * Erro específico para falhas ocorridas durante a desserialização de uma
 * {@link HashedDoubledLinkedList}.
 *
 * Permite que o código consumidor trate de maneira uniforme falhas de decodificação
 * CBOR, incompatibilidade do identificador de formato, versão não suportada ou
 * inconsistências encontradas durante a restauração dos buffers e dos cursores.
 * A causa original pode ser consultada pela propriedade padrão `cause` de `Error`,
 * quando tiver sido fornecida ao construtor.
 */
export class HashedDoubledLinkedListDeserializationError extends Error {
    /**
     * Inicializa o erro de desserialização e preserva a causa original, quando fornecida.
     *
     * O construtor delega a mensagem e as opções ao construtor de `Error` e define
     * explicitamente `name` como `HashedDoubledLinkedListDeserializationError`.
     * Isso permite identificar a categoria específica da falha sem descartar o erro
     * subjacente armazenado em `cause`.
     *
     * @param {string} message Mensagem que descreve a falha de desserialização.
     * @param {ErrorOptions} [options] Opções padrão de `Error`, incluindo a propriedade
     * `cause` para preservar o erro original.
     */
    constructor(message, options) {
        super(message, options);
        this.name = "HashedDoubledLinkedListDeserializationError";
    }
}