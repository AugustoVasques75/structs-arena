import Balloc from "balloc";
import {DoubledLinkedList} from "@structs-arena/doubled-linked-list";
import {HashedDoubledLinkedList} from "@structs-arena/hashed-doubled-linked-list";
import { decode, encode } from "cbor-x";

const UNKNOWN = 0xFFFFFFFF >>> 0;
const DISABLED = 0xFFFFFFFE >>> 0;


export class SkipList {

    #cursor = 0;

    constructor() {
        this.dataBus = new Balloc(16,"32u");
        this.values = this.dataBus.alloc();
        this.head = this.dataBus.alloc();
        this.dataBus.push(this.head, UNKNOWN);             //Reservado para ponteiros de keys no head deve ser UNKNOWN.
        this.dataBus.push(this.head, UNKNOWN);             //Reservado para ponteiros de values no head deve ser UNKNOWN.
    }

    insert(key, value) {
        let height = this.dataBus.occupied - 1;
        const lanes = this.dataBus.alloc(this.dataBus.occupied - 2);
        let current = this.head;
        while (height > 2) {
            const next = this.dataBus.get(curret, height);
            const val = this.dataBus.get(next, 0);
            if (value < val) {
                this.dataBus.nudge(lanes, next);
                current = next;
                height--;
                continue;
            } else break;            
        }
        this.dataBus.free(lanes);
    }

    delete() {

    }

    createCursor() {

    }

    deleteCursor() {
        
    }

    setCursor() {
        
    }



}


export class SkipListDeserializationError extends Error {
    /**
     * Inicializa o erro de desserialização e preserva a causa original, quando fornecida.
     *
     * O construtor delega a mensagem e as opções ao construtor de `Error` e define
     * explicitamente `name` como `SkipListDeserializationError`.
     * Isso permite identificar a categoria específica da falha sem descartar o erro
     * subjacente armazenado em `cause`.
     *
     * @param {string} message Mensagem que descreve a falha de desserialização.
     * @param {ErrorOptions} [options] Opções padrão de `Error`, incluindo a propriedade
     * `cause` para preservar o erro original.
     */
    constructor(message, options) {
        super(message, options);
        this.name = "SkipListDeserializationError";
    }
}