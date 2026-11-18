import Balloc from "balloc";
import { encode, decode } from "cbor-x";


const UNKNOWN = 0xFFFFFFFF >>> 0;
const IS_HEAD = 0xFFFFFFFE >>> 0;


/**
 * Índices dos campos que compõem cada nó da Skip List.
 *
 * Layout de cada registro:
 *
 *   ____________________________
 *  | KEY | NEXT | BOTTOM | LANE |
 *   ‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾
 *
 * Os registros são armazenados sequencialmente em uma única arena
 * de memória, utilizando o layout Array of Structures (AoS).
 *
 * Cada campo ocupa um elemento Uint32. Os offsets representam
 * índices de elementos na arena, e não posições em bytes.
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
 * Quantidade de elementos Uint32 necessários para representar
 * o registro de um nó.
 *
 * Determina o stride utilizado no cálculo dos offsets dos registros
 * dentro da arena de memória.
 *
 * @constant {number}
 */
const STRIDE = 4;

/**
 * Offset reservado ao HEAD da lane mais elevada.
 *
 * O registro localizado nesse offset representa o ponto de entrada
 * da estrutura e permanece fixo durante as operações de reorganização.
 *
 * @constant {number}
 */
const HEAD = 0;

/**
 * Gerador pseudoaleatório determinístico baseado em Xorshift32.
 *
 * Utilizado para determinar a altura dos nós durante as inserções,
 * aplicando a probabilidade de promoção configurada na Skip List.
 *
 * O estado interno de 32 bits permite reproduzir sequências
 * pseudoaleatórias a partir de uma mesma seed.
 *
 * @private
 */
class Xorshift32 {
    state;

    /**
     * Inicializa o estado interno do gerador.
     *
     * A seed é convertida para um inteiro sem sinal de 32 bits.
     * Caso o resultado seja zero, utiliza-se 1 para evitar o estado
     * degenerado do algoritmo Xorshift32.
     *
     * @param {number} [seed=0x9E3779B9] Valor inicial utilizado como seed.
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
 * A estrutura mantém múltiplas listas horizontais ordenadas,
 * denominadas lanes, organizadas em níveis crescentes.
 *
 * Cada nó pode possuir representações em múltiplas lanes,
 * conectadas verticalmente por referências ao nó correspondente
 * na lane imediatamente inferior.
 *
 * A lane zero contém todos os elementos e constitui a base
 * da estrutura. As lanes superiores funcionam como índices
 * para acelerar as operações de busca, inserção e remoção.
 *
 * O armazenamento estrutural utiliza uma arena contígua de Uint32,
 * gerenciada pelo Balloc. Cada nó ocupa um registro de tamanho fixo,
 * identificado por seu offset na arena.
 *
 * Os slots liberados são mantidos em uma free list para permitir
 * a reutilização da memória. Os valores associados às chaves são
 * armazenados separadamente em um objeto sem protótipo.
 *
 * A estrutura utiliza:
 *
 * - Array of Structures (AoS) para armazenar os registros dos nós.
 * - Xorshift32 para determinar a altura dos nós.
 * - Uma free list para reutilizar slots liberados.
 * - HEADs para representar o início de cada lane.
 * - Referências verticais para conectar nós entre lanes adjacentes.
 * - CBOR para serialização e restauração do estado estrutural.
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
     * Cria uma nova instância de SkipList.
     *
     * Inicializa a arena de memória, o buffer de reciclagem,
     * o gerador pseudoaleatório e o armazenamento auxiliar de valores.
     *
     * A estrutura começa com uma única lane, contendo apenas seu HEAD.
     *
     * Também permite restaurar uma instância a partir de um pacote
     * binário CBOR, utilizando o token privado de desserialização.
     *
     * @param {number} [probability=0.25] Probabilidade de promoção de um nó
     * para a lane imediatamente superior.
     * @param {number} [seed=0x9E3779B9] Seed inicial do gerador pseudoaleatório.
     * @param {number} [size=1024] Capacidade inicial da arena, em elementos Uint32.
     *
     * @throws {RangeError} Se a probabilidade não for finita ou estiver
     * fora do intervalo [0, 1].
     * @throws {SkipListDeserializationError} Se a restauração de um pacote
     * serializado falhar por incompatibilidade ou corrupção dos dados.
     */
    constructor(probability = 0.25, seed = 0x9E3779B9, size = 1024) {
        if (probability === SkipList.#token) {
            try {
                const pack = decode(seed);
                if (pack.format !== "SkipList") throw new TypeError(`Não é possivel ler a estrutura. Esperada SkipList, rebecida v${pack.format ?? "null"}.`);
                if (pack.version !== 1) throw new RangeError(`Versão de dump inválido. Esperada v1, rebecida v${pack.version ?? "null"}.`);
                this.#size = pack.size;
                this.#memory = new Balloc(size, "32u");
                this.#probability = pack.probability;
                this.#threshold = this.#probability * 0x100000000;
                this.#random = new Xorshift32(0x9E3779B9);
                this.#random.state = pack.state;
                this.#arena = this.#memory.load(pack.data.arena);
                this.#recycle = this.#memory.load(pack.data.recycle);
                this.#values = pack.data.values;
                this.#count = pack.count;
                this.#lane0 = pack.lane0;
            } catch (e) {
                throw new SkipListDeserializationError("Não foi possivel desserializar o pacote de dados. Mais detalhes em cause...", { cause: e });
            }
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
     * Retorna a quantidade de slots atualmente não reciclados na arena.
     *
     * O resultado é calculado subtraindo da quantidade total de slots
     * contabilizados aqueles que estão armazenados no buffer de reciclagem.
     *
     * Inclui os HEADs ativos da estrutura. Portanto, não corresponde
     * exclusivamente à quantidade de elementos armazenados na lista.
     *
     * @returns {number} Quantidade de slots não reciclados.
     */
    get count() {
        return this.#count - this.#memory.occupied(this.#recycle);
    }

    /**
     * Retorna a quantidade de lanes existentes na estrutura.
     *
     * O valor é calculado a partir do campo LANE do HEAD localizado
     * no offset inicial da arena, acrescido de uma unidade.
     *
     * Como a numeração das lanes começa em zero, o resultado representa
     * a quantidade de níveis, e não o índice do nível mais elevado.
     *
     * @returns {number} Quantidade atual de lanes.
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
     * Determina a quantidade de lanes em que um novo nó será inserido.
     *
     * Cada promoção é realizada enquanto o próximo valor pseudoaleatório
     * for inferior ao limiar calculado a partir da probabilidade configurada.
     *
     * A altura resultante é limitada à quantidade atual de lanes acrescida
     * de uma unidade, permitindo no máximo a criação de uma nova lane
     * durante uma inserção.
     *
     * @private
     * @returns {number} Quantidade de lanes em que o novo nó será representado.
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
     * Serializa o estado estrutural e os dados associados à Skip List
     * em formato binário CBOR.
     *
     * O pacote contém os metadados de identificação e versão,
     * o estado do gerador pseudoaleatório, a arena de memória,
     * o buffer de reciclagem e o armazenamento auxiliar de valores.
     *
     * O resultado pode ser utilizado pelo método estático load()
     * para reconstruir uma instância da estrutura.
     *
     * @param {object} [options={cursors:false}] Opções de serialização.
     * Atualmente não utilizadas pela implementação.
     *
     * @returns {Uint8Array} Pacote binário contendo o estado serializado em CBOR.
     */
    dump(options = { cursors: false, }) {
        return encode({
            format: "SkipList",
            version: 1,
            size: this.#size,
            count: this.#count,
            probability: this.#probability,
            state: this.#random.state,
            lane0: this.#lane0, 
            data: {
                arena: this.#memory.dump(this.#arena),
                recycle: this.#memory.dump(this.#recycle),
                values: this.#values,
            }
        });
    }

    /**
     * Restaura uma instância de SkipList a partir de um pacote binário CBOR.
     *
     * A reconstrução é delegada ao construtor por meio do token privado
     * utilizado para distinguir a inicialização convencional
     * da operação de desserialização.
     *
     * @param {Buffer | Uint8Array} data Pacote binário contendo o estado
     * previamente exportado por dump().
     *
     * @returns {SkipList} Nova instância contendo o estado restaurado.
     *
     * @throws {SkipListDeserializationError} Se o pacote não puder ser
     * decodificado ou apresentar formato, versão ou dados incompatíveis.
     */
    static load(data) {
        return new SkipList(SkipList.#token, data);
    }

    /**
     * Insere uma chave e seu respectivo valor na Skip List.
     *
     * As chaves são mantidas em ordem crescente na lane zero.
     * Nas lanes superiores, são mantidos apenas os nós promovidos
     * pelo gerador pseudoaleatório.
     *
     * A altura de cada novo nó determina em quantas lanes ele será
     * representado. Caso essa altura ultrapasse a altura atual
     * da estrutura, novos HEADs são criados.
     *
     * Os registros são alocados na arena ou obtidos do buffer
     * de reciclagem, permitindo reutilizar slots previamente liberados.
     *
     * Se a chave já existir, a estrutura não cria novos registros:
     * apenas substitui o valor correspondente no armazenamento auxiliar.
     *
     * @param {number} key Chave inteira não negativa, inferior a IS_HEAD.
     * @param {*} value Valor associado à chave.
     *
     * @throws {RangeError} Se a chave não for um inteiro válido
     * ou estiver fora do intervalo permitido.
     * @throws {Error} Se ocorrer uma inconsistência nos offsets
     * durante a manipulação dos registros.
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
     * Percorre a cadeia vertical de HEADs, eliminando os níveis vazios
     * até encontrar uma lane que contenha elementos ou alcançar a lane zero.
     *
     * Os registros dos HEADs removidos são devolvidos ao buffer
     * de reciclagem, exceto quando correspondem ao último slot
     * contabilizado na arena, situação em que a contagem é reduzida.
     *
     * A operação preserva obrigatoriamente a lane zero.
     *
     * @returns {void}
     * @throws {Error} Se a cadeia vertical de HEADs apresentar
     * uma referência inferior inválida.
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
     * A busca começa no HEAD da lane mais elevada e percorre
     * horizontalmente os nós enquanto suas chaves forem inferiores
     * à chave procurada.
     *
     * Quando não é possível avançar horizontalmente sem ultrapassar
     * a chave procurada, utiliza a referência BOTTOM para descer
     * à lane imediatamente inferior.
     *
     * A busca termina ao localizar a chave ou alcançar o fim
     * da estrutura.
     *
     * @param {number} key Chave procurada.
     *
     * @throws {RangeError} Se a chave não for um inteiro válido
     * ou estiver fora do intervalo permitido.
     *
     * @returns {*} Valor associado à chave ou undefined se ela não existir.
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
     * Utiliza o mesmo mecanismo de navegação hierárquica empregado
     * pelo método get(), percorrendo as lanes superiores e descendo
     * progressivamente até a lane zero quando necessário.
     *
     * @param {number} key Chave procurada.
     *
     * @throws {RangeError} Se a chave não for um inteiro válido
     * ou estiver fora do intervalo permitido.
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
     * Remove todos os elementos da Skip List e reinicializa
     * sua estrutura de armazenamento.
     *
     * Libera a arena e o buffer de reciclagem, executa a coleta
     * de memória do Balloc e aloca novos segmentos utilizando
     * a capacidade inicial configurada na instância.
     *
     * A probabilidade de promoção e o estado do gerador pseudoaleatório
     * são preservados.
     *
     * A estrutura retorna à configuração inicial, com uma única
     * lane contendo apenas seu HEAD.
     *
     * O armazenamento auxiliar de valores também é reinicializado.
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
     * Itera sobre os pares [chave, valor] armazenados na Skip List.
     *
     * A iteração percorre exclusivamente a lane zero, que contém
     * todos os elementos em ordem crescente de chave.
     *
     * Para cada registro encontrado, recupera o valor correspondente
     * no armazenamento auxiliar #values.
     *
     * @yields {[number, *]} Par contendo a chave e seu respectivo valor.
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
     * A iteração é delegada ao gerador entries(), descartando
     * os valores associados a cada elemento.
     *
     * @yields {number} Próxima chave da estrutura.
     */
    *keys() {
        for (const [key] of this.entries()) yield key;
    }

    /**
     * Itera sobre os valores da Skip List na ordem crescente
     * das respectivas chaves.
     *
     * A iteração é delegada ao gerador entries(), descartando
     * as chaves de cada elemento.
     *
     * @yields {*} Próximo valor armazenado.
     */
    *values() {
        for (const [, value] of this.entries()) yield value;
    }

    /**
     * Retorna o iterador padrão da Skip List.
     *
     * O comportamento é equivalente ao método entries(),
     * produzindo pares [chave, valor] em ordem crescente de chave.
     *
     * Permite utilizar a estrutura diretamente em construções
     * iteráveis, como for...of e operações de destructuring.
     *
     * @returns {Iterator<[number, *]>} Iterador de pares [chave, valor].
     */
    [Symbol.iterator]() {
        return this.entries();
    }

}

/**
 * Representa uma falha ocorrida durante a desserialização
 * ou restauração de uma instância de SkipList.
 *
 * Permite distinguir erros de reconstrução de estruturas
 * serializadas de outras falhas operacionais da SkipList.
 *
 * A causa original pode ser preservada por meio da propriedade
 * cause, conforme as opções de Error.
 *
 * @extends Error
 */
export class SkipListDeserializationError extends Error {
    /**
     * Inicializa uma nova exceção de desserialização da SkipList.
     *
     * @param {string} message Mensagem descritiva da falha.
     * @param {ErrorOptions} [options] Opções adicionais da exceção,
     * incluindo a causa original em cause.
     */
    constructor(message, options) {
        super(message, options);
    }
}