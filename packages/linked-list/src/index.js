import Balloc from "balloc";

const UNKNOWN = 0xFFFFFFFF >>> 0;

export class LinkedList {
    #cyclic = false;
    #head = UNKNOWN;
    #tail = UNKNOWN;
    #current = UNKNOWN;
    #length = 0;
    #nextIndex = 0;

    /**
     * Cria uma lista encadeada simples suportada por blocos de memória Balloc.
     *
     * Os valores, os links dos nós e os índices de nós reutilizáveis são armazenados
     * em alocações Balloc separadas. O nó atual é usado como o cursor de iteração.
     *
     * Quando cyclic é verdadeiro, o último nó aponta de volta para o primeiro.
     *
     * @param {boolean} cyclic Indica se a lista é cíclica.
     * @param {number} memSize Tamanho inicial da memória de valores.
     * @param {string} bucketSize Configuração do bucket de memória de valores.
     * @param {number} metadataSize Tamanho dos metadados para o alocador de valores.
     * @param {Balloc} memory Instância opcional de Balloc para armazenar valores.
     */
    constructor(cyclic = false, memSize = 128, bucketSize = "32u", metadataSize = 64, memory = new Balloc(memSize, bucketSize, metadataSize)) {
        this.data = memory;
        this.idxs = new Balloc(memory.size, "32u", memory.headerSize);
        this.#cyclic = cyclic;
        this.values = this.data.alloc();
        this.idxNext = this.idxs.alloc();
        this.freeStack = this.idxs.alloc();
    }

    /**
     * Recupera um índice de nó previamente liberado da pilha de reciclagem.
     *
     * Remove e retorna o índice mais antigo da pilha.
     * Retorna UNKNOWN quando nenhum índice reutilizável estiver disponível.
     *
     * @returns {number} Índice do nó reutilizável ou UNKNOWN.
     */
    #recycleNode() {
        return this.idxs.occupied(this.freeStack) > 0 ? this.idxs.pull(this.freeStack) : UNKNOWN;
    }

    /**
     * Remove índices liberados que estão no final do intervalo de alocação interno.
     *
     * Começando no último índice abaixo de #nextIndex, verifica se esse índice
     * está presente na pilha de reciclagem. Em caso afirmativo, remove a entrada da pilha
     * e diminui #nextIndex. Para quando o último índice não estiver disponível para
     * remoção ou o intervalo de alocação ficar vazio.
     *
     * @returns {void}
     */
    #trimTail() {
        if (this.#nextIndex > 0) {
            const candidate = this.#nextIndex - 1;

            if (this.idxs.has(this.freeStack, candidate)) {
                const idxs = this.idxs.pick(this.freeStack);
                const idx = idxs.indexOf(candidate);
                this.idxs.copyWithin(this.freeStack, idx,  idx + 1, UNKNOWN);
                this.#nextIndex--;
            }
            
        }
    }

    /**
     * Aloca um nó contendo o valor especificado.
     *
     * Tenta reutilizar um índice obtido da pilha de reciclagem e se
     * bem-sucedido reseta o nó, caso contrário, empilha o metadados
     * do novo nó em seus respectivos blocos. Termina retornando
     * o índice do nó alocado.
     *
     *
     * @param {*} value Valor a ser armazenado no nó.
     * @returns {number} Índice interno do nó alocado.
     */
    #allocateNode(value) {
        let idx = this.#recycleNode();
        if (idx === UNKNOWN) {
            idx = this.idxs.occupied(this.next);
            this.data.push(this.values, value);
            this.idxs.push(this.idxNext, UNKNOWN);
        } else {            
            this.data.set(this.values, idx, value);
            this.idxs.set(this.idxNext, idx, UNKNOWN);            
        }
        return idx;
    }

    /**
     * Adiciona um valor ao final da lista.
     *
     * Se a lista estiver vazia, o novo nó se torna tanto o início quanto o fim.
     * Caso contrário, o antigo fim é conectado ao novo nó, que se torna
     * o novo fim. 
     *
     * @param {*} value Valor a ser inserido.
     * @returns {*} O valor inserido.
     */
    insert(value) {
        const idx = this.#allocateNode(value);
        if (this.#head === UNKNOWN) {
            this.#head = this.#tail = idx;
        } else {
            this.idxs.set(this.idxNext, this.#tail, idx);
            this.#tail = idx;
        }
        //this.data.set(this.values, this.#tail, value);
        return value;
    }

    /**
     * Adiciona um valor ao início da lista.
     *
     * Se a lista estiver vazia, o novo nó se torna tanto o início quanto o fim.
     * Caso contrário, o novo nó se conecta ao antigo início e se torna
     * o novo início. Para listas cíclicas, o fim é conectado ao novo início.
     *
     * @param {*} value Valor a ser inserido no início.
     * @returns {*} O valor inserido.
     */
    insertFirst(value) {
        if (this.#head === UNKNOWN) {
            return this.insert(value);
        }
        const idx = this.#allocateNode(value);
        this.idxs.set(this.idxNext, idx, this.#head);
        this.#head = idx;
        return value;
    }

    /**
     * Remove o próximo nó após ao nó corrente. Se o nó atual for tail ou for desconhecido
     * aborta a remoção e retorna undefinet;
     *
     *
     * @returns {*} Valor do nó removido, ou undefined quando nenhum nó puder ser removido.
     */
    delete() {
        if (this.#current === UNKNOWN || this.#current === this.#tail) return undefined;
        const idx = this.idxs.get(this.next, this.#current);



if (this.#current === UNKNOWN || this.#current === this.#tail) {
            return;
        }
        const idx = this.idx.get(this.next, this.#current);
        const nextIdx = this.idx.get(this.next, idx);
        if ( idx !== this.idx.occupied(this.next) - 1) {
            this.idx.push(this.freeStack, this.#current);
        } else {
            this.data.pop(this.value);
            this.idx.pop(this.next);
        }        
        this.idx.set(this.next, this.#current, nextIdx);  
        if (nextIdx === null) {
            this.#tail = this.#current;
        }






        if (this.#current === UNKNOWN || this.#length === 0) return undefined;

        const removed = this.#current;
        const value = this.data.get(this.values, removed);
        let predecessor = UNKNOWN;
        let node = this.#head;

        while (node !== UNKNOWN && this.idxs.get(this.idxNext, node) !== removed) {
            node = this.idxs.get(this.idxNext, node);
            if (node === this.#head) break;
        }

        if (node !== UNKNOWN && node !== removed && this.idxs.get(this.idxNext, node) === removed) predecessor = node;

        const successor = this.idxs.get(this.idxNext, removed);

        if (this.#length === 1) {
            this.#head = this.#tail = this.#current = UNKNOWN;
            this.#nextIndex = 0;
            this.idxs.clear(this.freeStack);
        } else {
            if (predecessor !== UNKNOWN) this.idxs.set(this.idxNext, predecessor, successor);
            else this.#head = successor;

            if (removed === this.#tail) {
                this.#tail = predecessor;
                this.#nextIndex--;
                this.#trimTail();
            } else {
                this.idxs.push(this.freeStack, removed);
            }

            if (this.#cyclic) this.idxs.set(this.idxNext, this.#tail, this.#head);
            this.#current = successor;
        }

        this.#length--;
        return value;
    }

    /**
     * Remove o primeiro nó da lista.
     *
     * Avança o início para o sucessor. Se o nó removido também for o
     * nó atual, avança o cursor de iteração para o sucessor.
     * Limpa as referências da lista ao remover seu único nó.
     *
     * Para listas cíclicas, atualiza o link do fim para apontar para o novo início.
     *
     * @returns {*} Valor removido, ou undefined quando a lista estiver vazia.
     */
    deleteFirst() {
        if (this.#length === 0 || this.#head === UNKNOWN) return undefined;

        const removed = this.#head;
        const value = this.data.get(this.values, removed);
        const successor = this.idxs.get(this.idxNext, removed);

        if (this.#length === 1) {
            this.#head = this.#tail = this.#current = UNKNOWN;
            this.#nextIndex = 0;
            this.idxs.clear(this.freeStack);
        } else {
            this.#head = successor;

            if (this.#current === removed) this.#current = successor;

            if (this.#cyclic) this.idxs.set(this.idxNext, this.#tail, this.#head);

            if (removed === this.#nextIndex - 1) {
                this.#nextIndex--;
                this.#trimTail();
            } else {
                this.idxs.push(this.freeStack, removed);
            }
        }

        this.#length--;
        return value;
    }

    /**
     * Avança o cursor de iteração e retorna o valor do nó alcançado.
     *
     * Começa no início quando o cursor for indefinido. Caso contrário, avança
     * para o próximo nó. Em uma lista não cíclica, retorna undefined e reinicia
     * o cursor quando a iteração chega ao fim. Em uma lista cíclica, a travessia
     * continua do fim para o início.
     *
     * @returns {*} Valor atual após avançar, ou undefined no fim.
     */
    next() {
        if (this.#tail === this.#head && this.#head == UNKNOWN) return undefined;
        if (this.#length === 0) return undefined;

        if (this.#current === UNKNOWN) this.#current = this.#head;
        else {
            const next = this.idxs.get(this.idxNext, this.#current);

            if (next === this.#head && !this.#cyclic) {
                this.#current = UNKNOWN;
                return undefined;
            }

            this.#current = next;
        }

        return this.data.get(this.values, this.#current);
    }

    /**
     * Reinicia o cursor de iteração.
     *
     * Não modifica valores de nós, links ou comprimento da lista. A próxima chamada para
     * next() iniciará a travessia a partir do início.
     *
     * @returns {void}
     */
    reset() {
        this.#current = UNKNOWN;
    }

    /**
     * Retorna o valor no cursor de iteração atual sem avançá-lo.
     *
     * @returns {*} Valor atual, ou undefined quando nenhum nó estiver selecionado.
     */
    get current() {
        return this.#current === UNKNOWN ? undefined : this.data.get(this.values, this.#current);
    }

    /**
     * Retorna o valor armazenado no nó inicial.
     *
     * @returns {*} Valor inicial, ou undefined quando a lista estiver vazia.
     */
    get head() {
        return this.#head === UNKNOWN ? undefined : this.data.get(this.values, this.#head);
    }

    /**
     * Retorna o valor armazenado no nó final.
     *
     * @returns {*} Valor final, ou undefined quando a lista estiver vazia.
     */
    get tail() {
        return this.#tail === UNKNOWN ? undefined : this.data.get(this.values, this.#tail);
    }

    /**
     * Indica se a lista está configurada para travessia cíclica.
     *
     * @returns {boolean} True se for cíclica, caso contrário false.
     */
    get isCyclic() {
        return this.#cyclic;
    }

    /**
     * Retorna o número lógico atual de nós na lista.
     *
     * @returns {number} Número de nós atualmente na lista.
     */
    get length() {
        return this.idxs.occupied(this.idxNext) - this.idxs.occupied(this.freeStack);;
    }

}

export default class LinkedListFactory {

    /**
     * @param {*} memSize Tamanho inicial da memória em bytes.
     */
    constructor(memSize = 128, bucketSize = "32u", metadataSize = 64) {
        this.memory = new Balloc(memSize, bucketSize, metadataSize);
    }

    createLinkedList(size, cyclic = false) {
        return new LinkedList(this.memory, size);
    }
}