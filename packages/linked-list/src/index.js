import Balloc from "balloc";

const UNKNOWN = 0xFFFFFFFF >>> 0;

export class LinkedList {
    #cyclic = false;
    #head = UNKNOWN;
    #tail = UNKNOWN;
    #cursor = UNKNOWN;
    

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
            if (this.data.occupied(this.values) === this.data.length(this.values)) {
                this.data.realloc(this.values);
                this.idxs.realloc(this.idxNext);
            } 
            idx = this.idxs.occupied(this.idxNext);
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
     * Remove o sucessor do nó atual e retorna seu valor. 
     * 
     * Se o nó atual for tail ou for desconhecido aborta a operação e retorna undefined.
     * Caso o nó removido esteja no topo das pilhas de metadados de nós ele é removido de 
     * ambas as pilhas, caso o nó removido não esteja no topo das pilhas de metadados ele só é
     * lançado na pilha de reciclagem de nós.
     *  
     * @returns {*} Valor do nó removido, ou undefined quando nenhum nó puder ser removido.
     */
    delete() {
        if (this.#cursor === UNKNOWN || this.#cursor === this.#tail) return undefined;

        const idx = this.idxs.get(this.idxNext, this.#cursor);
        const value = this.data.get(this.values, idx);
        const next = this.idxs.get(this.idxNext, idx);

        this.idxs.set(this.idxNext, this.#cursor, next);

        if (idx === this.idxs.occupied(this.idxNext) - 1) {
            this.data.pop(this.values);
            this.idxs.pop(this.idxNext);

            if (this.#tail === idx) this.#tail = this.#cursor;
        } else {
            if (this.idxs.occupied(this.freeStack) === this.idxs.length(this.freeStack)) {
                this.idxs.realloc(this.freeStack);
            } 
            this.idxs.push(this.freeStack, idx);
        }

        return value;
    }


    /**
     * Remove o primeiro nó da lista e retorna seu valor.
     *
     * Avança o head para o sucessor. Se o nó removido também for o
     * cursor, cursor passa a ser UNKNOWN.
     *
     * @returns {*} Valor removido, ou undefined quando a lista estiver vazia.
     */
    deleteFirst() {
        if (this.#head === UNKNOWN) return undefined;

        const idx = this.#head;
        const value = this.data.get(this.values, idx);
        const next = this.idxs.get(this.idxNext, idx);

        if (idx === this.#tail) {
            this.#head = this.#tail = UNKNOWN;
            this.#cursor = UNKNOWN;
        } else {
            this.#head = next;
            if (this.#cursor === idx) this.#cursor = UNKNOWN;
        }

        if (idx === this.idxs.occupied(this.idxNext) - 1) {
            this.data.pop(this.values);
            this.idxs.pop(this.idxNext);
        } else {
            if (this.idxs.occupied(this.freeStack) === this.idxs.length(this.freeStack)) {
                this.idxs.realloc(this.freeStack);
            } 
            this.idxs.push(this.freeStack, idx);
        }

        return value;
    }


    /**
     * Avança o cursor de iteração e retorna o valor do nó alcançado.
     *
     * Começa no início quando o cursor for indefinido. Caso contrário, avança
     * para o próximo nó. Em uma lista cíclica o cursor é retorna a head após alcançar
     * tail. Em uma lista não cíclica ao chegar ao final da lista o cursor fixa em tail e
     * retorna umdefined até ser reiniciado com reset.
     *
     * @returns {*} Valor atual após avançar, ou undefined no fim.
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
                    this.#cursor = this.idxs.get(this.idxNext, this.#cursor);
                }
            } else {
                if (this.#cursor === this.#tail) {
                    return undefined;
                } else {
                    this.#cursor = this.idxs.get(this.idxNext, this.#cursor);
                }                

            }
        }

        return this.data.get(this.values, this.#cursor);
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
        this.#cursor = UNKNOWN;
    }

    /**
     * Retorna o valor no cursor de iteração atual sem avançá-lo.
     *
     * @returns {*} Valor atual, ou undefined quando nenhum nó estiver selecionado.
     */
    get current() {
        return this.#cursor === UNKNOWN ? undefined : this.data.get(this.values, this.#cursor);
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
        return this.idxs.occupied(this.idxNext) - this.idxs.occupied(this.freeStack);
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