import Balloc from "balloc";
import { decode, encode } from "cbor-x";

const UNKNOWN = 0xFFFFFFFF >> 0;
const DISABLED = 0xFFFFFFFE >> 0;

const KEYS = 0X00000000 >>> 0;
const VALUES = 0X00000001 >>> 0;



export class SkipList {

    static #lnTable = {};
    #odds;
    #probality = 0;
    #invProbLn = 1;
    #count = 0;
    #height = 0;
    #head = UNKNOWN;

    get #normalizedHeight() {
        return this.#height - 2;
    }

    get #maxHeight() {
        if (this.#count <= 1) return 1;
        return Math.ceil(SkipList.fastLn(this.#count) / this.#invProbLn);
    }

    #getKey(node) {
        return node === UNKNOWN ? undefined : this.dataBus.get(node, 0);
    }

    #createNode(key, value) {
        const words = Math.ceil(this.#odds / 2);
        let level = 0;

        for (let i = 0; i < words; i++) {
            level += Math.clz32(Xorshift32.next() / this.#odds);
        }

        level = Math.floor(level);

        const newNode = this.dataBus.alloc(level);
        this.dataBus.push(newNode, key);                    //índice 0 Reservado para keys no head deve ser UNKNOWN.
        this.dataBus.push(newNode, value);                  //índice 1 Reservado para values no head deve ser UNKNOWN.
        for (let i = 0; i < level; i++) {
            this.dataBus.push(newNode, UNKNOWN);            //índices maiores ou iguais a 2 são ponteiros para skip lanes.            
        }
        return newNode;
    }

    static {
        for (let i = 0; i <= 32; i++) {
            let val = Math.pow(2, i);
            this.#lnTable[val] = Math.log(val);
        }
    }

    constructor(probality = 0.5) {
        this.#probality = probality;
        this.#odds = Math.ceil(1 / this.#probality);
        this.#invProbLn = Math.log(1 / this.#probality)

        this.dataBus = new Balloc(16, "32u");
        this.keys = this.dataBus.alloc();
        this.values = this.dataBus.alloc();
        this.recycle= this.dataBus.alloc();

        this.levels = [{
            next: this.dataBus.alloc(),
            bottom: this.dataBus.alloc(),
            idx: this.dataBus.alloc(),
            recycle: this.dataBus.alloc()
        }];
        //índice 0 de cada nível é o HEAD.
        this.dataBus.push(this.levels[0].next, UNKNOWN);         //a lane é inicializado apontando para UNKNOWN.
        this.dataBus.push(this.levels[0].bottom, UNKNOWN);       //no nível 0 o HEAD não aponta para lane inferior. 
        this.dataBus.push(this.levels[0].idx, UNKNOWN);          //HEAD não possui valor ou chave associada.
    }

    insert(key, value) {
        const update = this.dataBus.alloc(this.levels.length);

        main: for (let height = this.levels.length - 1; height >= 0 ; height--) {
            let current = 0 >>> 0;
            while (true) {
                let next = this.dataBus.get(this.levels[height].next, current);
                if (next === UNKNOWN) {
                    this.dataBus.nudge(update, current);
                    break;
                } 
                let idx = this.dataBus.get(this.levels[height].idx, next);
                let k = this.dataBus.get(this.keys, idx);
                if (k === key) {
                    this.dataBus.set(this.values, idx, value);
                    break main;
                } else if (k < key) {
                    current = next;
                    continue;
                }
                this.dataBus.nudge(update, current);
                break;
            }
        }





        
        this.dataBus.free(update);

/*
        key = typeof key === "number" ? BigInt(key) : key;
        value = typeof value === "number" ? BigInt(value) : value;
        let current = this.#head;
        const update = this.dataBus.alloc(this.#height + VALUES);
        let next;
        let k;
        for (let height = this.#height + VALUES; height > VALUES; height--) {
            next = this.dataBus.get(current, height);
            while ((k = this.#getKey(next)) !== undefined) {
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

        const n = this.#createNode(key, value);





        const nodeLevel = this.dataBus.occupied(n); 

        // Se o novo nó excede a altura atual, o head absorve os níveis novos
        if (nodeLevel > this.#height) {
            for (let h = this.#height; h < nodeLevel; h++) {
                // Os novos níveis do head passam a apontar para o novo nó
                this.dataBus.set(this.#head, h + VALUES, n);
            }
            this.#height = nodeLevel;
        }

        // Insere o novo nó em cada nível onde ele está presente
        for (let h = 0; h < nodeLevel; h++) {
            // Pega o antecessor guardado no update para este nível
            const pred = this.dataBus.get(update, h + VALUES);

            // O sucessor atual do antecessor passa a ser o sucessor do novo nó
            const succ = this.dataBus.get(pred, h + VALUES);
            this.dataBus.set(n, h + VALUES, succ);

            // O antecessor passa a apontar para o novo nó
            this.dataBus.set(pred, h + VALUES, n);
        }

        this.dataBus.free(update);
        return n;
        */
    }
/*
get(key){}
has(key){}
get size(){}
keys(){}
entries(){}
*/

    delete() {

    }

    static fastLn(n) {
        if (n <= 1) return 0;
        if (n >= 4294967296) return this.#lnTable[4294967296];

        let k = 31 - Math.clz32(n);
        let lowerX = 1 << k;
        let upperX = 1 << (k + 1);

        let l1 = this.#lnTable[lowerX];
        let l2 = this.#lnTable[upperX];

        return l1 + (n - lowerX) * (l2 - l1) / (upperX - lowerX);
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

class Xorshift32 {
    static state;

    static {
        const seed = Date.now();
        this.state = (seed === 0 ? 1 : seed) >>> 0;
    }

    static next() {
        let x = this.state;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        this.state = x >>> 1;
        return this.state;
    }

}


