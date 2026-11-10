import Balloc from "balloc";
import { DoubledLinkedList } from "@structs-arena/doubled-linked-list";
import { HashedDoubledLinkedList } from "@structs-arena/hashed-doubled-linked-list";
import { decode, encode } from "cbor-x";

const UNKNOWN = 0xFFFFFFFF >>> 0;
const DISABLED = 0xFFFFFFFE >>> 0;

const KEYS = 0X00000000 >>> 0;
const VALUES = 0X00000001 >>> 0;

export class SkipList {

    #probality = 0;
    #count = 0;
    #height = 0;
    #head = UNKNOWN;

    get #normalizedHeight() {
        return this.#height - 2;
    }

    get #maxHeight() {
        return Math.ceil(Math.log(this.#count) / Math.log(1/this.#probality));
    }

    #getKey(node) {
        return node === UNKNOWN ? undefined : this.dataBus.get(node, 0);
    }


    constructor(probality = 0.2) {
        this.#probality = probality;
        this.dataBus = new Balloc(16, "32u");
        this.#head = this.dataBus.alloc();
        this.dataBus.push(this.#head, UNKNOWN);             //índice 0 Reservado para keys no head deve ser UNKNOWN.
        this.dataBus.push(this.#head, UNKNOWN);             //índice 1 Reservado para values no head deve ser UNKNOWN.
        this.dataBus.push(this.#head, UNKNOWN);             //índices maiores ou iguais a 2 são ponteiros para skip lanes.
        this.#height = 1;
    }

    insert(key, value) {
        let current = this.#head;
        const update = this.dataBus.alloc(this.#height + VALUES);
        let next;
        let k;
        for(let height = this.#height + VALUES; height > VALUES ; height--) {
            next = this.dataBus.get(current, height);
            while((k = this.#getKey(next)) !== undefined) {
                if (k === key) {
                    this.dataBus.set(next, VALUES, value);
                    this.dataBus.free(update);
                    return;
                } else if (k < key) {
                    next = this.dataBus.get(next, height);
                    current = next;
                    continue;                    
                }
                this.dataBus.nudge(update, current);
                break;
            }
        }


        this.dataBus.free(update);
    }

    delete() {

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