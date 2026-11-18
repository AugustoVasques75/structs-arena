import Balloc from "balloc";
import {encode, decode} from "cbor-x";


const UNKNOWN = 0xFFFFFFFF >>> 0;
const IS_HEAD = 0xFFFFFFFE >>> 0;


/**
 * Índices dos campos que compõem cada nó da Skip List.
 *
 * Layout:
 *
 *   ____________________________
 *  | KEY | NEXT | BOTTOM | LANE |
 *   ‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾
 *
 * Os campos são armazenados em um único segmento de memória
 * utilizando um layout Array of Structures (AoS).
 *
 * @constant {number} KEY Índice da chave armazenada no nó.
 * @constant {number} NEXT Índice do offset do próximo nó na mesma lane.
 * @constant {number} BOTTOM Índice do offset do nó correspondente na lane inferior.
 * @constant {number} LANE Índice do nível ao qual o nó pertence.
 */
const KEY = 0 >>> 0;
const NEXT = 1 >>> 0;
const BOTTOM = 2 >>> 0;
const LANE = 3 >>> 0;

/**
 * Quantidade de elementos Uint32 necessários para representar um nó.
 *
 * @constant {number}
 */
const STRIDE = 4;

/**
 * Offset inicial da arena, reservado ao HEAD da lane mais elevada.
 *
 * @constant {number}
 */
const HEAD = 0;

/**
 * Gerador pseudoaleatório determinístico baseado em Xorshift32.
 *
 * Utilizado para determinar a altura dos nós durante as inserções.
 * A utilização de uma seed permite reproduzir sequências de níveis
 * em diferentes execuções.
 *
 * @private
 */
class Xorshift32 {
    state;

    /**
     * Inicializa o gerador pseudoaleatório.
     *
     * @param {number} [seed=0x9E3779B9] Estado inicial do gerador.
     * @throws {TypeError} Caso o argumento não possa ser convertido para Uint32.
     */
    constructor(seed = 0x9E3779B9) {
        this.state = seed >>> 0 || 1;
    }

    /**
     * Produz o próximo valor pseudoaleatório de 32 bits.
     *
     * @returns {number} Inteiro sem sinal no intervalo [0, 2³² - 1].
     */
    next() {
        let x = this.state;
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        return this.state = x >>> 0;
    }
}

/**
 * Implementação de uma Skip List indexada por chaves inteiras.
 *
 * A estrutura mantém múltiplas listas horizontais organizadas em
 * diferentes níveis (lanes). Cada nó de uma lane superior possui
 * uma referência ao nó correspondente na lane imediatamente inferior.
 *
 * A memória dos nós é gerenciada pelo Balloc, utilizando uma arena
 * contígua de Uint32. Os offsets dos slots liberados são mantidos
 * em uma estrutura de reciclagem para permitir sua reutilização.
 *
 * Os valores associados às chaves são armazenados separadamente
 * em um objeto sem protótipo.
 *
 * A estrutura utiliza:
 *
 * - Array of Structures (AoS) para armazenar os nós.
 * - Xorshift32 para determinar as alturas dos nós.
 * - Uma free list para reutilizar slots liberados.
 * - HEADs para representar o início de cada lane.
 *
 * @example
 * const list = new SkipList();
 *
 * list.insert(10, "dez");
 * list.insert(20, "vinte");
 *
 * list.get(10); // "dez"
 * list.has(20); // true
 *
 * list.delete(10);
 * list.has(10); // false
 */
export class SkipList {
    #memory;
    #arena;
    #recycle;
    #values;

    #random;
    #probability;
    #threshold;

    #count = 0;       //Número de slots ocupados na arena.
    #lane0 = 0;      //Offset do HEAD do nível 0.
    #size = 0;

    static #token = Symbol("SkipList");

    /**
     * Cria uma nova Skip List.
     *
     * @param {number} [probability=0.25] Probabilidade de promoção de um nó
     * para a lane imediatamente superior.
     * @param {number} [seed=0x9E3779B9] Seed utilizada pelo gerador pseudoaleatório.
     * @param {number} [size=1024] Capacidade inicial da arena de memória.
     *
     * @throws {RangeError} Se a probabilidade não for finita ou estiver
     * fora do intervalo [0, 1].
     */
    constructor(probability = 0.25, seed = 0x9E3779B9, size = 1024) {
        if (probability === SkipList.#token) {

        } else {

            if (!Number.isFinite(probability) || probability < 0 || probability > 1) {
                throw new RangeError("Invalid key");
            }

            this.#size = size;
            this.#memory = new Balloc(size, "32u");
            this.#probability = probability;
            this.#threshold = probability * 0x100000000;
            this.#random = new Xorshift32(seed);

            this.#arena = this.#memory.alloc(size);
            this.#memory.fillAll(this.#arena, 0);

            this.#recycle = this.#memory.alloc();

            this.#memory.withView(this.#arena, view => {
                view.set([
                    IS_HEAD,            //KEY
                    UNKNOWN,            //NEXT
                    UNKNOWN,            //BOTTOM
                    0                   //LANE
                ], HEAD);               //head do nível mais elevado(0)
            });
            this.#count = 1;             //1 slot ocupado pelo head
            this.#values = Object.create(null);
        }
    }

    /**
     * Retorna a quantidade de slots atualmente não reciclados.
     *
     * O resultado inclui os HEADs ativos da estrutura. Portanto,
     * não representa exclusivamente a quantidade de elementos de dados.
     *
     * @returns {number} Quantidade de slots não reciclados.
     */
    get count() {
        return this.#count - this.#memory.occupied(this.#recycle);
    }

    /**
     * Retorna a quantidade de lanes existentes.
     *
     * O HEAD armazenado no offset zero representa a lane mais elevada.
     *
     * @returns {number} Altura atual da Skip List.
     */
    get height() {
        return this.#memory.get(this.#arena, HEAD + LANE) + 1;
    }

    /**
     * Retorna a probabilidade utilizada na promoção dos nós.
     *
     * @returns {number} Probabilidade de promoção.
     */
    get probability() {
        return this.#probability;
    }

    /**
     * Determina a altura aleatória de um novo nó.
     *
     * Cada promoção é realizada enquanto o valor pseudoaleatório
     * estiver abaixo do limiar configurado.
     *
     * A altura máxima é limitada pela altura atual mais uma lane.
     *
     * @private
     * @returns {number} Altura determinada para o novo nó.
     */
    #randomHeight() {
        let height = 1;
        while (height <= this.height && this.#random.next() < this.#threshold) height++;
        return height;
    }

    /**
     * Insere um offset na estrutura de reciclagem.
     *
     * Caso o buffer de reciclagem não possua capacidade disponível,
     * solicita sua realocação antes de tentar novamente a inserção.
     *
     * @private
     * @param {number} offset Offset do slot liberado na arena.
     * @throws {Error} Se a inserção continuar falhando após a realocação.
     */
    #recyclePush(offset) {
        if (this.#memory.push(this.#recycle, offset)) return;

        this.#memory.realloc(this.#recycle);

        if (!this.#memory.push(this.#recycle, offset)) {
            throw new Error("Recycle buffer insertion failed after realloc");
        }
    }

    /**
     * Serializa o estado estrutural e os blocos de dados da lista em formato binário CBOR.
     *
     * @returns {Uint8Array} Buffer binário contendo a estrutura serializada em CBOR.
     */
    dump(options = { cursors: false, }) {
        return encode({
            format: "SkipList",
            version: 1,
            size: this.#size,
            count: this.#count,
            probability: this.#probability,
            state: this.#random.state,            
            data: {
                arena: this.#memory.dump(this.#arena),
                recycle: this.#memory.dump(this.#recycle),
                values: this.#values,
            }
        });
    }

    /**
     * Desserializa um pacote binário gerado por `dump()` e recria a instância correspondente da `SkipList`.
     *
     * Invocação delegada para o construtor usando o token de segurança privado `#token`.
     *
     * @param {Buffer | Uint8Array} data Pacote binário CBOR contendo os dados exportados da lista.
     * @returns {SkipList} Nova instância da lista contendo o estado recuperado.
     * @throws {SkipListDeserializationError} Lançada quando a desserialização falha por corrupção ou incompatibilidade de dados.
     */
    static load(data) {
        return new SkipList(SkipList.#token, data);
    }

    /**
     * Insere uma chave e seu respectivo valor na Skip List.
     *
     * Os nós são inseridos nas lanes determinadas pelo gerador
     * pseudoaleatório. Quando necessário, novos HEADs são criados
     * para ampliar a altura da estrutura.
     *
     * Os slots liberados anteriormente podem ser reutilizados
     * por meio do buffer de reciclagem.
     *
     * A inserção de uma chave já existente não cria novos nós.
     * O valor associado à chave é atualizado.
     *
     * @param {number} key Chave inteira não negativa.
     * @param {*} value Valor associado à chave.
     *
     * @throws {RangeError} Se a chave não for um inteiro válido.
     * @throws {Error} Se ocorrer uma inconsistência nos offsets
     * durante a inserção.
     *
     * @returns {void}
     */
    insert(key, value) {
        if (!Number.isInteger(key) || key < 0 || key >= IS_HEAD) {
            throw new RangeError("Invalid key");
        }

        const nodeheight = this.#randomHeight();
        const height = this.height;
        const headGrowth = Math.max(0, nodeheight - height);
        const growth = (headGrowth + nodeheight) * STRIDE;
        const required = this.#count * STRIDE + growth;
        const capacity = this.#memory.length(this.#arena);

        if (required > capacity) {
            this.#memory.realloc(this.#arena);
            this.#memory.fill(this.#arena, 0, this.#count * STRIDE, null);
        }

        this.#memory.withView(this.#arena, view => {
            let cursor = HEAD;
            let next = UNKNOWN;
            let bottom = UNKNOWN;
            let lane = UNKNOWN;
            let offset = UNKNOWN;
            let upper = UNKNOWN;

            while (nodeheight > this.height) {
                next = view[cursor + NEXT];
                bottom = view[cursor + BOTTOM];
                lane = view[cursor + LANE];
                offset = STRIDE * this.#count;

                if (this.#memory.occupied(this.#recycle) > 0) {
                    offset = this.#memory.pop(this.#recycle);
                } else {
                    this.#count++;
                }

                view.copyWithin(offset, HEAD, HEAD + STRIDE);
                view.set([IS_HEAD, UNKNOWN, offset, lane + 1], 0);

                if (lane === 0) this.#lane0 = offset;
            }

            while (true) {
                next = view[cursor + NEXT];
                bottom = view[cursor + BOTTOM];
                lane = view[cursor + LANE];
                offset = STRIDE * this.#count;

                if (next !== UNKNOWN && view[next + KEY] < key) {
                    cursor = next;
                    continue;
                }

                if (nodeheight <= lane) {
                    cursor = bottom;
                    continue;
                }

                if (next !== UNKNOWN && view[next + KEY] === key) break;

                if (this.#memory.occupied(this.#recycle) > 0) {
                    offset = this.#memory.pop(this.#recycle);
                } else {
                    this.#count++;
                }

                if (offset + STRIDE > view.length) {
                    throw new Error(`Offset out of bounds: key=${key}, offset=${offset}, viewLength=${view.length}, count=${this.#count}`);
                }

                view[offset + KEY] = key;
                view[offset + NEXT] = view[cursor + NEXT];
                view[cursor + NEXT] = offset;
                view[offset + BOTTOM] = UNKNOWN;
                view[offset + LANE] = lane;

                if (upper !== UNKNOWN) {
                    const upperKey = view[upper + KEY];

                    if (upper + STRIDE > view.length || upperKey !== key) {
                        throw new Error(`Invalid upper: key=${key}, upper=${upper}, upperKey=${upperKey}, lane=${lane}, viewLength=${view.length}, count=${this.#count}`);
                    }

                    view[upper + BOTTOM] = offset;
                }

                upper = offset;

                if (lane === 0) break;

                cursor = bottom;
            }
        });

        this.#values[key] = value;
    }

    /**
     * Remove HEADs superiores que não possuem nós associados.
     *
     * A operação reduz a altura da estrutura enquanto as lanes
     * superiores estiverem vazias, preservando pelo menos a lane zero.
     *
     * Os HEADs removidos são reciclados quando seus slots não
     * correspondem ao último slot contabilizado na arena.
     *
     * @returns {void}
     * @throws {Error} Se a cadeia vertical de HEADs estiver inconsistente.
     */
    purge() {
        if (this.#memory.get(this.#arena, HEAD + NEXT) !== UNKNOWN) return;
        if (this.#memory.get(this.#arena, HEAD + LANE) === 0) return;

        this.#memory.withView(this.#arena, view => {
            let next = UNKNOWN;
            let bottom = UNKNOWN;
            let lane = UNKNOWN;
            let offset = UNKNOWN;

            while (true) {
                next = view[HEAD + NEXT];
                bottom = view[HEAD + BOTTOM];
                lane = view[HEAD + LANE];

                if (next !== UNKNOWN || lane === 0) return;
                if (bottom === UNKNOWN) throw new Error("Invalid HEAD chain");

                offset = STRIDE * (this.#count - 1);

                if (bottom === offset) {
                    this.#count--;
                } else {
                    this.#recyclePush(bottom);
                }

                view.copyWithin(HEAD, bottom, bottom + STRIDE);

                if (lane === 1) this.#lane0 = HEAD;
            }
        });
    }

    /**
     * Remove uma chave da Skip List.
     *
     * O nó correspondente é removido de todas as lanes em que aparece.
     * Os slots liberados são enviados ao buffer de reciclagem.
     *
     * Após a remoção, executa purge() para eliminar HEADs superiores
     * que tenham ficado vazios.
     *
     * Quando a estrutura retorna ao estado vazio, o buffer de
     * reciclagem é reinicializado.
     *
     * @param {number} key Chave a ser removida.
     *
     * @throws {RangeError} Se a chave não for um inteiro válido.
     *
     * @returns {void}
     */
    delete(key) {
        if (!Number.isInteger(key) || key < 0 || key >= IS_HEAD) {
            throw new RangeError("Invalid key");
        }

        this.#memory.withView(this.#arena, view => {
            let cursor = HEAD;
            let k = UNKNOWN;
            let next = UNKNOWN;
            let bottom = UNKNOWN;
            let offset = UNKNOWN;             //Offset do último nó na arena.
            while (true) {
                k = view[cursor + KEY];
                next = view[cursor + NEXT];
                bottom = view[cursor + BOTTOM];
                offset = STRIDE * (this.#count - 1);

                if (offset === HEAD) break;
                if (cursor === UNKNOWN) break;
                if (next === UNKNOWN || view[next + KEY] > key) {
                    cursor = bottom;
                    continue;
                }
                if (view[next + KEY] === key) {
                    view[cursor + NEXT] = view[next + NEXT];

                    if (offset === next) {
                        this.#count--;
                    } else {
                        this.#recyclePush(next);
                    }

                    cursor = bottom;
                    continue;
                }
                cursor = next;
            }

        });
        delete this.#values[key];
        this.purge();
        if (this.count === 1) {
            this.#count = 1;
            this.#memory.free(this.#recycle);
            this.#recycle = this.#memory.alloc();
        }
    }

    /**
     * Retorna o valor associado a uma chave.
     *
     * A busca percorre as lanes superiores e utiliza as referências
     * verticais para avançar progressivamente até a lane zero.
     *
     * @param {number} key Chave procurada.
     *
     * @throws {RangeError} Se a chave não for um inteiro válido.
     *
     * @returns {*} Valor associado à chave ou undefined se não existir.
     */
    get(key) {
        if (!Number.isInteger(key) || key < 0 || key >= IS_HEAD) {
            throw new RangeError("Invalid key");
        }

        return this.#memory.withView(this.#arena, view => {
            let cursor = HEAD;
            let k = UNKNOWN;
            let next = UNKNOWN;
            let bottom = UNKNOWN;
            while (true) {
                k = view[cursor + KEY];
                next = view[cursor + NEXT];
                bottom = view[cursor + BOTTOM];

                if (k === key) return this.#values[key];
                if (cursor === UNKNOWN) return undefined;

                if (k === IS_HEAD) {
                    cursor = next === UNKNOWN ? bottom : next;
                    continue;
                }
                if (next === UNKNOWN || view[next + KEY] > key) {
                    cursor = bottom;
                    continue;
                }
                cursor = next;
            }
        });
    }

    /**
     * Verifica se uma chave está presente na Skip List.
     *
     * @param {number} key Chave procurada.
     *
     * @throws {RangeError} Se a chave não for um inteiro válido.
     *
     * @returns {boolean} true se a chave existir; caso contrário, false.
     */
    has(key) {
        if (!Number.isInteger(key) || key < 0 || key >= IS_HEAD) {
            throw new RangeError("Invalid key");
        }

        return this.#memory.withView(this.#arena, view => {
            let cursor = HEAD;
            let k = UNKNOWN;
            let next = UNKNOWN;
            let bottom = UNKNOWN;
            while (true) {
                k = view[cursor + KEY];
                next = view[cursor + NEXT];
                bottom = view[cursor + BOTTOM];

                if (k === key) return true;
                if (cursor === UNKNOWN) return false;

                if (k === IS_HEAD) {
                    cursor = next === UNKNOWN ? bottom : next;
                    continue;
                }
                if (next === UNKNOWN || view[next + KEY] > key) {
                    cursor = bottom;
                    continue;
                }
                cursor = next;
            }
        });
    }

    /**
     * Remove todos os elementos da Skip List e reinicializa sua memória.
     *
     * Libera a arena e o buffer de reciclagem, executa a coleta de
     * memória do Balloc e cria novos segmentos com a capacidade inicial.
     *
     * A estrutura retorna à configuração inicial, com uma única lane
     * e um único HEAD.
     *
     * @returns {void}
     */
    clear() {
        this.#memory.free(this.#arena);
        this.#memory.free(this.#recycle);
        this.#memory.gc();
        this.#arena = this.#memory.alloc(this.#size);
        this.#memory.fillAll(this.#arena, 0);
        this.#recycle = this.#memory.alloc();

        this.#memory.withView(this.#arena, view => {
            view.set([
                IS_HEAD,            //KEY
                UNKNOWN,            //NEXT
                UNKNOWN,            //BOTTOM
                0                   //HEIGHT
            ], HEAD);               //head do nível mais elevado(0)
        });
        this.#count = 1;             //1 slot ocupado pelo head
        this.#lane0 = 0;            //Offset do HEAD do nível 0.
        this.#values = Object.create(null);
    }

    /**
     * Itera sobre os pares [chave, valor] da Skip List.
     *
     * A iteração percorre exclusivamente a lane zero, que contém
     * todos os elementos da estrutura em ordem crescente de chave.
     *
     * Os valores são recuperados do armazenamento auxiliar #values.
     *
     * @yields {[number, *]} Par contendo a chave e o valor associado.
     */
    *entries() {
        let cursor = this.#lane0;
        let k = UNKNOWN;

        while (true) {
            cursor = this.#memory.get(this.#arena, cursor + NEXT);
            if (cursor === UNKNOWN) break;
            k = this.#memory.get(this.#arena, cursor + KEY);
            yield [k, this.#values[k]];

        }
    }

    /**
     * Itera sobre as chaves da Skip List em ordem crescente.
     *
     * @yields {number} Próxima chave.
     */
    *keys() {
        for (const [key] of this.entries()) yield key;
    }

    /**
     * Itera sobre os valores da Skip List na ordem de suas chaves.
     *
     * @yields {*} Próximo valor.
     */
    *values() {
        for (const [, value] of this.entries()) yield value;
    }

    /**
     * Retorna o iterador padrão da Skip List.
     *
     * O comportamento é equivalente ao método entries().
     *
     * @returns {Iterator<[number, *]>} Iterador de pares [chave, valor].
     */
    [Symbol.iterator]() {
        return this.entries();
    }

}

/**
 * Representa uma falha ocorrida durante a desserialização ou restauração
 * de uma instância de LinkedList.
 *
 * Esta exceção permite distinguir erros de reconstrução de estruturas
 * serializadas de outras falhas operacionais da LinkedList.
 *
 * @extends Error
 */
export class SkipListDeserializationError extends Error {
    /**
     * Inicializa uma nova instância de erro para falhas ocorridas durante a desserialização de Skip List.
     *
     * @param {string} message Mensagem descritiva da falha de desserialização.
     * @param {ErrorOptions} [options] Opções de erro adicionais, incluindo a causa (`cause`) original do erro.
     */
    constructor(message, options) {
        super(message, options);
    }
}