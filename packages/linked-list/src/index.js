import Balloc from "balloc"

/**
 * Flag indicando valor inválido ou desconhecido.
 */
const UNKNOWN = 0xFFFFFFFF >>> 0;

BUCKET_SIZE = Object.freeze(['8u', '16u', '32u', '64u', '8i', '16i', '32i', '64i', '16f', '32f', '64f']);


export class LinkedList {
    constructor(size, cyclic= false, memory= new Balloc()) {
        this.value = this.memory.alloc(size);
        this.next = this.memory.alloc(size);
        this.head = UNKNOWN;
        this.tail = UNKNOWN;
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

