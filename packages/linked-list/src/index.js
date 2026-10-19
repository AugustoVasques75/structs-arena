import Balloc from "balloc";

/**
 * Flag indicando valor inválido ou desconhecido.
 */
const UNKNOWN = 0xFFFFFFFF >>> 0;

BUCKET_SIZE = Object.freeze(['8u', '16u', '32u', '64u', '8i', '16i', '32i', '64i', '16f', '32f', '64f']);


export class LinkedList {
    #cyclic = false;
    #head = UNKNOWN;
    #tail = UNKNOWN;
    #current = UNKNOWN;
    #capacity = 0;
    #freeStack = [];  // Stack de índices reciclados

    constructor(memory, capacity, bucketSize = "32u", cyclic = false) {
        this.memory = memory;
        this.#capacity = capacity;
        this.#cyclic = cyclic;
        
        this.value = this.memory.alloc(capacity, bucketSize);
        this.next = this.memory.alloc(capacity, "32u");
    }

    #allocateNode(value) {
        // Se há índices reciclados, reutiliza
        if (this.#freeStack.length > 0) {
            const idx = this.#freeStack.pop();
            this.memory.set(this.value, idx, value);
            return idx;
        }
        
        // Senão, aloca novo
        const idx = this.memory.push(this.value, value);
        this.memory.push(this.next, UNKNOWN);
        return idx;
    }

    insert(value) {
        const idx = this.#allocateNode(value);
        
        if (this.#head === UNKNOWN) {
            this.#head = idx;
            this.#tail = idx;
            if (this.#cyclic) {
                this.memory.set(this.next, idx, idx);
            } else {
                this.memory.set(this.next, idx, UNKNOWN);
            }
        } else {
            this.memory.set(this.next, this.#tail, idx);
            if (this.#cyclic) {
                this.memory.set(this.next, idx, this.#head);
            } else {
                this.memory.set(this.next, idx, UNKNOWN);
            }
            this.#tail = idx;
        }
    }

    insertFirst(value) {
        const idx = this.#allocateNode(value);
        
        if (this.#head === UNKNOWN) {
            this.#head = idx;
            this.#tail = idx;
            if (this.#cyclic) {
                this.memory.set(this.next, idx, idx);
            } else {
                this.memory.set(this.next, idx, UNKNOWN);
            }
        } else {
            this.memory.set(this.next, idx, this.#head);
            if (this.#cyclic) {
                this.memory.set(this.next, this.#tail, idx);
            }
            this.#head = idx;
        }
    }

    delete(index) {
        // Marca para reciclagem (valor é zeroed, próximo desvinculado)
        this.memory.set(this.value, index, 0);
        this.memory.set(this.next, index, UNKNOWN);
        this.#freeStack.push(index);
        
        // Atualiza ponteiros se necessário
        if (index === this.#head) this.#head = this.memory.get(this.next, index);
        if (index === this.#tail) this.#tail = UNKNOWN;  // Você precisa buscar o anterior
        if (index === this.#current) this.#current = this.#head;
    }

    deleteFirst() {
        if (this.#head === UNKNOWN) return;
        
        const idx = this.#head;
        const nextIdx = this.memory.get(this.next, idx);
        
        this.memory.set(this.value, idx, 0);
        this.memory.set(this.next, idx, UNKNOWN);
        this.#freeStack.push(idx);
        
        if (nextIdx === idx) {  // Cyclic com um único elemento
            this.#head = UNKNOWN;
            this.#tail = UNKNOWN;
        } else {
            this.#head = nextIdx === UNKNOWN ? UNKNOWN : nextIdx;
        }
        
        if (this.#current === idx) this.#current = this.#head;
    }

    next() {
        if (this.#current === UNKNOWN) {
            this.#current = this.#head;
            return this.#head === UNKNOWN ? UNKNOWN : this.memory.get(this.value, this.#head);
        }
        
        const nextIdx = this.memory.get(this.next, this.#current);
        this.#current = nextIdx;
        return nextIdx === UNKNOWN ? UNKNOWN : this.memory.get(this.value, nextIdx);
    }

    get head() {
        return this.#head === UNKNOWN ? UNKNOWN : this.memory.get(this.value, this.#head);
    }

    get tail() {
        return this.#tail === UNKNOWN ? UNKNOWN : this.memory.get(this.value, this.#tail);
    }

    get isCyclic() {
        return this.#cyclic;
    }
}



export default class LinkedListFactory {

    /**
     * 
     * @param {*} memSize - Tamanho inicial da memória em bytes.
     */
    constructor(memSize= 128, bucketSize="32u", metadataSize= 64) {
        this.memory = new Balloc(memSize, bucketSize, metadataSize)
        
    }

    createLinkedList(size, cyclic= false) {
        return new LinkedList(this.memory, size);
    }
}

