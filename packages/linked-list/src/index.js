import Balloc from "balloc"

export default class LinkedList {

    constructor(minSize, maxSize, memory = new Balloc()) {
        const value = memory.alloc(minSize);
        const next = memory.alloc(minSize);
    }
}

