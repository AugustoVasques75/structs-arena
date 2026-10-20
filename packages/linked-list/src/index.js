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
    

    constructor(cyclic = false, memSize, bucketSize = "32u", metadataSize, memory = new Balloc(memSize, bucketSize, metadataSize)) {
        this.data = memory;
        this.idx = new Balloc(memory.size, "32u", memory.headerSize);
        this.#cyclic = cyclic;
        
        this.value = this.memory.alloc();
        this.next = this.idx.alloc();
        this.freeStack = this.idx.alloc();
    }

    // Se há índices reciclados, reutiliza senão retorna UNKNOWN
    recycleNode() {        
        if (this.idx.occupied(this.freeStack) > 0) {
            const idx = this.idx.pop(this.freeStack);
            return idx;
        }
        return UNKNOWN;
    }

    allocateNode(value) {
        let idx = this.recycleNode();
        if (idx === UNKNOWN) {
            idx = this.idx.occupied(this.next);
            this.data.push(this.value, value);
            this.idx.push(this.next, UNKNOWN);            
        } else {
            this.data.push(this.value, idx, value);
            this.idx.set(this.next, idx, UNKNOWN);   
        }
        return idx;
    }

    insert(value) {
        this.allocateNode(value);        
        if (this.#head === UNKNOWN) {
            this.#head = idx;            
        } 
        this.#tail = idx;
    }

    insertFirst(value) {
        if (this.#head === UNKNOWN) {
            insert(value);
            return;
        }

        const idx = this.allocateNode(value);
        this.idx.set(this.next, idx, this.#head); 
        this.#head = idx;
    }

    delete() {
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
    }

    deleteFirst() {
        if (this.#head === UNKNOWN) {
            return;
        }
        const idx = this.#head;
        const nextIdx = this.idx.get(this.next, idx);
        if (nextIdx === null) {
            this.data.pop(this.value);
            this.idx.pop(this.next);
            this.#head = UNKNOWN;
            this.#tail = UNKNOWN;
        } else {

        }




        
       
        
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
        this.memory = new Balloc(memSize, bucketSize, metadataSize);
        
    }

    createLinkedList(size, cyclic= false) {
        return new LinkedList(this.memory, size);
    }
}

