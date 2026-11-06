import Balloc from "balloc";
import {DoubledLinkedList} from "@structs-arena/doubled-linked-list"
import { decode, encode } from "cbor-x";

const UNKNOWN = 0xFFFFFFFF >>> 0;
const DISABLED = 0xFFFFFFFE >>> 0;


export class SkipList {

    constructor() {
       this.root = new DoubledLinkedList();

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