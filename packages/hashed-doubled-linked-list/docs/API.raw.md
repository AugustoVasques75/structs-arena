## 1. `HashedDoubledLinkedList`

- Implementa uma lista duplamente ligada indexada com separação estrita entre dados brutos e metadados estruturais de topologia. Em vez de alocar nós convencionais baseados em objetos conectados por referências diretas do runtime, a classe gerencia os nós por identificadores numéricos inteiros (índices), manipulando suas relações de adjacência (`idxNext` e `idxPrevious`) e posições de valores (`values`) através de buffers de memória contígua administrados por instâncias do `Balloc`. Os dados associados aos nós residem em um barramento estruturado (`dataBus`). A reutilização de identificadores desvinculados é governada por uma pilha LIFO (`freeStack`), prevenindo a fragmentação e alocações repetitivas. A estrutura provê ainda um mecanismo avançado de cursores posicionais independentes, navegação unidirecional ou bidirecional com suporte a topologias cíclicas ou lineares, além de capacidades nativas de serialização e desserialização compacta via CBOR.

- Balloc é um alocador de memória baseado em bump allocation e pode ser encontrado em:

📦 **[Balloc NPM Package](https://www.npmjs.com/package/balloc)** | 🔗 **[Repositório Balloc no GitHub](https://github.com/AugustoVasques75/balloc)**

A API Balloc pode ser encontrada em:

| Idioma | Link |
|---|---|
| Arabic | [API — balloc.ar.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.ar.md) |
| Chinese | [API — balloc.zh.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.zh.md) |
| Spanish | [API — balloc.es.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.es.md) |
| English | [API — balloc.en.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.en.md) |
| Japanese | [API — balloc.ja.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.ja.md) |
| Portuguese | [API — balloc.pt.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.pt.md) |

---
O cbor-x package é um pacote extremamente rápido em conformidade com a implementação CBOR NodeJS/JavaScript.
📦 **[cbor-x NPM Package](https://www.npmjs.com/package/cbor-x)**  | **[Repositório cbor-x no GitHub](https://github.com/kriszyp/cbor-x)**

## Árvore ontológica da API

- `Object`
  - `Error`
    - `HashedDoubledLinkedListDeserializationError`: Tratamento tipado de erros durante a decodificação/desserialização CBOR de listas.
  - `HashedDoubledLinkedListFactory`: Fábrica estruturada de listas interligadas com compartilhamento de arena de memória `Balloc`.
  - `HashedDoubledLinkedList`: Estrutura de dados principal implementando lista duplamente ligada indexada em buffers compactos.

### 1.1. Constructors

#### `new HashedDoubledLinkedList(arg1, arg2, arg3, arg4, arg5)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público (com variante interna discriminada por token privado).
  - Natureza: Construtor.
  - Dependências internas: `Balloc`, `decode`, `#cyclic`, `#head`, `#tail`, `#cursor`, `#cursorIdx`, `dataBus`, `idxBus`, `values`, `idxPrevious`, `idxNext`, `freeStack`, `cursorStack`, `cursorFreeStack`.

- **Operação**:
  Inicializa uma nova lista duplamente ligada vazia em memória ou restaura o estado integral de uma instância persistida a partir de um buffer serializado em CBOR. O construtor atua de modo bimodal com base no tipo e valor de `arg1`:
  1. **Modo Público de Criação** (`arg1 !== HashedDoubledLinkedList.#token`): Instancia um barramento de dados (`dataBus = Object.create(null)`), inicializa ou adota o gerenciador `Balloc` em `idxBus` e aloca 6 descritores de buffer (`values`, `idxPrevious`, `idxNext`, `freeStack`, `cursorStack`, `cursorFreeStack`), inserindo a sentinela `UNKNOWN` na posição 0 de `cursorStack` (cursor principal inativo).
  2. **Modo Interno de Restauração** (`arg1 === HashedDoubledLinkedList.#token`): Decodifica a carga CBOR fornecida em `arg2`, valida se o cabeçalho possui `format === 'HashedDoubledLinkedList'` e `version === 1`, restaura as estruturas fundamentais em `idxBus` (novo ou fornecido via `arg4`), e condicionalmente restaura cursores adicionais caso tanto o pacote quanto o objeto de opções `arg3.cursors` estejam com a flag habilitada.

- **Parâmetros**:
  - `arg1` (`boolean|symbol`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo (avalia como `false` via operador `??`).
    - Mutabilidade: Imutável.
    - Restrições: No modo interno, deve ser estritamente o símbolo privado `#token`. No modo público, define se a lista será cíclica.
    - Valor padrão: `false` (no modo público).
  - `arg2` (`number|Uint8Array`):
    - Obrigatório: Não (no modo público); Sim (no modo interno de desserialização).
    - Nulidade: Não Aceita Nulo (no modo interno); Aceita Nulo (no modo público, recai em 128).
    - Mutabilidade: Imutável.
    - Restrições: No modo público, capacidade inicial de alocação de `Balloc`. No modo interno, buffer contendo dados codificados em CBOR.
    - Valor padrão: `128` (no modo público).
  - `arg3` (`string|Object`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: No modo público, define o tipo de bucket do `Balloc`. No modo interno, objeto de configuração de restauração (ex: `{ cursors: boolean }`).
    - Valor padrão: `"32u"` (no modo público).
  - `arg4` (`number|Balloc`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Mutável.
    - Restrições: No modo público, tamanho de metadados do `Balloc`. No modo interno, instância de `Balloc` compartilhada para carregar os buffers.
    - Valor padrão: `64` (no modo público).
  - `arg5` (`Balloc`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Mutável.
    - Restrições: Instância opcional de `Balloc` injetada externamente para uso direto no modo de criação.
    - Valor padrão: `undefined`.

- **Retorno**:
  - Tipo: `HashedDoubledLinkedList`.
  - Significado: Nova instância configurada da lista duplamente ligada.
  - Garantias: Estrutura completamente alocada em memória com cursores e pilhas sincronizadas.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Caso chamado com o token privado, `arg2` deve representar uma carga binária decodificável como CBOR válido, contendo as chaves de layout esperadas e versão 1.

- **Pós-condições**:
  1. Buffers de memória contígua (`values`, `idxPrevious`, `idxNext`, `freeStack`, `cursorStack`, `cursorFreeStack`) encontram-se alocados.
  2. A posição 0 de `cursorStack` está ocupada pelo cursor principal com valor inicial `UNKNOWN` (ou com a posição deserializada).

- **Efeitos Colaterais**:
  1. Alocação de memória no alocador `Balloc`.

- **Comportamento e Transições de Estado**:
  1. [Não Instanciado] → `new HashedDoubledLinkedList(...)` → [Instância Inicializada]: Criação dos mapas lógicos e reserva física de índices estruturais.

- **Invariantes Preservados**:
  1. Posição `0` de `cursorStack` é reservada exclusivamente para o cursor principal.

- **Condições Impeditivas**:
  1. Falha na decodificação do buffer CBOR.
  2. Atributo `format !== "HashedDoubledLinkedList"` no pacote serializado.
  3. Atributo `version !== 1` no pacote serializado.
  4. Parâmetro `pack.cursorIdx` inválido na restauração com cursores ativos.

- **Tratamento de Falhas**:
  - Mecanismo: Lançamento de exceção tipada `HashedDoubledLinkedListDeserializationError` (no modo desserialização).
  - Recuperação: Tratamento no chamador via inspeção do erro e sua propriedade `cause`.
  - Estado após falha: Operação abortada, instância não criada.

- **Interações e Dependências**:
  1. `Balloc`: Alocação, redimensionamento e carregamento de dumps de memória.
  2. `decode` (`cbor-x`): Decodificação binária dos dados.

- **Complexidade**:
  - Temporal: O(1) na inicialização comum; O(N) na desserialização de N nós.
  - Espacial: O(1) na inicialização; O(N) para conter os dados desserializados.
  - Amortizada: Não Determinada.

- **Observabilidade**:
  1. Instância inicializada contendo `.length === 0` (no modo de criação) ou `.length` equivalente aos nós válidos desserializados.

- **Casos-Limite**:
  1. Criação com valores nulos para capacidade: assume fallbacks padrão de `128`, `"32u"` e `64`.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Segregação estrita entre barramento chave-valor (`dataBus`) e tabelas indexadas em buffers lineares compactos.
  - Implementação: Linhas 78 a 136.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
constructor(arg1, arg2, arg3, arg4, arg5) {
    if (arg1 === HashedDoubledLinkedList.#token) {
        try {
            const pack = decode(arg2);

            if (pack?.format !== "HashedDoubledLinkedList") {
                throw new TypeError(`Não é possível ler a estrutura. Esperada HashedDoubledLinkedList, recebida ${pack?.format ?? "null"}.`);
            }

            if (pack.version !== 1) {
                throw new RangeError(`Versão de dump inválida. Esperada v1, recebida v${pack.version ?? "null"}.`);
            }

            const cursors = pack.cursors === true && arg3?.cursors === true;

            this.#cyclic = pack.cyclic;
            this.#head = pack.head;
            this.#tail = pack.tail;
            this.#cursor = UNKNOWN;
            this.#cursorIdx = 0;

            this.dataBus = pack.data.data;
            this.idxBus = arg4 ?? new Balloc(128, pack.type ?? "32u", 64);

            this.values = this.idxBus.load(pack.data.values);
            this.idxNext = this.idxBus.load(pack.indexes.idxNext);
            this.idxPrevious = this.idxBus.load(pack.indexes.idxPrevious);
            this.freeStack = this.idxBus.load(pack.indexes.freeStack);

            if (cursors) {
                this.cursorStack = this.idxBus.load(pack.indexes.cursorStack);
                this.cursorFreeStack = this.idxBus.load(pack.indexes.cursorFreeStack);

                const length = this.idxBus.occupied(this.cursorStack);

                if (!Number.isInteger(pack.cursorIdx) || pack.cursorIdx < 0 || pack.cursorIdx >= length) {
                    throw new RangeError("Índice do cursor principal inválido.");
                }

                this.#cursorIdx = pack.cursorIdx;
                this.#cursor = this.idxBus.get(this.cursorStack, this.#cursorIdx);
            } else {
                this.cursorStack = this.idxBus.alloc();
                this.cursorFreeStack = this.idxBus.alloc();
                this.idxBus.push(this.cursorStack, UNKNOWN);
            }
        } catch (e) {
            throw new HashedDoubledLinkedListDeserializationError(
                "Erro ao desserializar o pacote de dados. Mais informações em `cause`.",
                { cause: e }
            );
        }
    } else {
        this.dataBus = Object.create(null);
        this.idxBus = arg5 ?? new Balloc(arg2 ?? 128, arg3 ?? "32u", arg4 ?? 64);
        this.#cyclic = arg1 ?? false;

        this.values = this.idxBus.alloc();
        this.idxPrevious = this.idxBus.alloc();
        this.idxNext = this.idxBus.alloc();
        this.freeStack = this.idxBus.alloc();
        this.cursorStack = this.idxBus.alloc();
        this.cursorFreeStack = this.idxBus.alloc();

        this.idxBus.push(this.cursorStack, UNKNOWN);
    }
}
```

---

### 1.2. Métodos públicos

#### `insertAfter(value)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador.
  - Dependências internas: `#cursor`, `#head`, `#tail`, `#allocateNode`, `idxBus`, `idxNext`, `idxPrevious`.

- **Operação**:
  Insere um novo elemento com valor `value` imediatamente após o nó apontado pelo cursor ativo no momento. Caso o cursor esteja desassociado (`UNKNOWN`), a operação aborta sem efeitos e retorna `undefined`. Se a lista estiver vazia (`#head === UNKNOWN`), o novo nó torna-se concorrentemente `head` e `tail`. Se o cursor apontava para o `tail`, o novo nó assume a ponta final (`#tail`). Caso contrário, costura os apontamentos duplos entre o nó ativo, o novo nó e o sucessor prévio.

- **Parâmetros**:
  - `value` (`*`):
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Mutável.
    - Restrições: Nenhuma.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: O próprio valor inserido ou `undefined` se não houver nó selecionado no cursor ativo.
  - Garantias: Se retornado valor válido, o nó foi fisicamente alocado e ligado na lista.
  - Ausência de retorno: Condicional (quando `#cursor === UNKNOWN`).

- **Pré-condições**:
  1. O cursor ativo deve estar posicionado sobre um nó válido (`#cursor !== UNKNOWN`).

- **Pós-condições**:
  1. Um novo nó é vinculado como sucessor do cursor ativo.
  2. A quantidade de nós da lista é incrementada em 1.
  3. A posição do cursor ativo permanece inalterada.

- **Efeitos Colaterais**:
  1. Possível realocação de buffers no `Balloc`.
  2. Atualização dos índices `idxNext`, `idxPrevious` e `values`.

- **Comportamento e Transições de Estado**:
  1. [Cursor Ativo no Nó X] → `insertAfter(V)` → [Nó X tem sucessor Nó Y com valor V].

- **Invariantes Preservados**:
  1. Bidirecionalidade da lista: `idxPrevious[idxNext[X]] === X` (para nós internos).

- **Condições Impeditivas**:
  1. `#cursor === UNKNOWN`.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Posicionar previamente o cursor via `next()`, `previous()` ou `setCursor()`.
  - Estado após falha: Preservado integralmente.

- **Interações e Dependências**:
  1. `#allocateNode(value)`: Obtém novo índice livre e vincula ao `dataBus`.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1) amortizado.
  - Amortizada: O(1), exceto quando há disparo de `realloc` dos buffers estruturais.

- **Observabilidade**:
  1. `this.length` incrementado; `this.peekAfter()` passa a enxergar `value`.

- **Casos-Limite**:
  1. Cursor posicionado na cauda (`#tail`): atualiza `#tail = newNode`.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Inserção pontual sem movimentar a referência do cursor.
  - Implementação: Linhas 245 a 266.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
insertAfter(value) {
    if (this.#cursor === UNKNOWN) return undefined;

    const newNode = this.#allocateNode(value);

    if (this.#head === UNKNOWN) {
        this.#head = this.#tail = newNode;
    } else {
        const nextNode = this.idxBus.get(this.idxNext, this.#cursor);

        this.idxBus.set(this.idxNext, this.#cursor, newNode);
        this.idxBus.set(this.idxPrevious, newNode, this.#cursor);

        if (this.#cursor === this.#tail) {
            this.#tail = newNode;
        } else {
            this.idxBus.set(this.idxNext, newNode, nextNode);
            this.idxBus.set(this.idxPrevious, nextNode, newNode);
        }
    }

    return value;
}
```

---

#### `insertBefore(value)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador.
  - Dependências internas: `#cursor`, `#head`, `#tail`, `#allocateNode`, `idxBus`, `idxPrevious`, `idxNext`.

- **Operação**:
  Insere um novo elemento com valor `value` imediatamente antes da posição indicada pelo cursor ativo. Se o cursor estiver em `UNKNOWN`, a operação não executa e retorna `undefined`. Caso a lista esteja vazia, inicializa `head` e `tail` com o novo nó. Caso o cursor aponte para o `head`, atualiza `#head` para o novo nó. Em posições intermediárias, reconecta os índices adjacentes mantendo a coesão bidirecional.

- **Parâmetros**:
  - `value` (`*`):
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Mutável.
    - Restrições: Nenhuma.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: O próprio valor inserido ou `undefined` caso o cursor esteja inativo.
  - Garantias: Persistência estrutural imediata do novo nó nos buffers.
  - Ausência de retorno: Condicional.

- **Pré-condições**:
  1. `#cursor !== UNKNOWN`.

- **Pós-condições**:
  1. O novo elemento antecede diretamente o nó referenciado pelo cursor ativo.
  2. O cursor permanece apontando para o nó original.

- **Efeitos Colaterais**:
  1. Consumo de índice livre em `freeStack` ou avanço do topo dos buffers em `idxBus`.

- **Comportamento e Transições de Estado**:
  1. [Cursor Ativo no Nó X] → `insertBefore(V)` → [Nó Y antecede Nó X com valor V].

- **Invariantes Preservados**:
  1. Integridade dos nós vizinhos e bidirecionalidade dos vínculos.

- **Condições Impeditivas**:
  1. `#cursor === UNKNOWN`.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Reajuste prévio do cursor.
  - Estado após falha: Inalterado.

- **Interações e Dependências**:
  1. `#allocateNode(value)`.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1) amortizado.
  - Amortizada: O(1).

- **Observabilidade**:
  1. `this.length` incrementado; `this.peekBefore()` passa a enxergar `value`.

- **Casos-Limite**:
  1. Cursor posicionado no primeiro nó (`#head`): atualiza a referência `#head`.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Estabilidade do ponteiro do cursor durante inserções precedentes.
  - Implementação: Linhas 279 a 300.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
insertBefore(value) {
    if (this.#cursor === UNKNOWN) return undefined;

    const newNode = this.#allocateNode(value);

    if (this.#head === UNKNOWN) {
        this.#head = this.#tail = newNode;
    } else {
        const previousNode = this.idxBus.get(this.idxPrevious, this.#cursor);

        this.idxBus.set(this.idxPrevious, this.#cursor, newNode);
        this.idxBus.set(this.idxNext, newNode, this.#cursor);

        if (this.#cursor === this.#head) {
            this.#head = newNode;
        } else {
            this.idxBus.set(this.idxPrevious, newNode, previousNode);
            this.idxBus.set(this.idxNext, previousNode, newNode);
        }
    }

    return value;
}
```

---

#### `insertHead(value)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador.
  - Dependências internas: `#allocateNode`, `#head`, `#tail`, `idxBus`, `idxPrevious`, `idxNext`.

- **Operação**:
  Aloca um novo nó contendo `value` e o vincula na cabeça lógica da lista, atualizando a referência interna `#head`. Se a lista estiver vazia, `#head` e `#tail` convergem para o novo índice. Caso contrário, o antigo nó em `#head` tem seu apontador de retrocesso redirecionado ao novo nó, que por sua vez define seu sucessor como o antigo `#head`. Os cursores existentes não têm suas posições alteradas.

- **Parâmetros**:
  - `value` (`*`):
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Mutável.
    - Restrições: Nenhuma.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: O próprio valor inserido.
  - Garantias: O novo elemento passa a ser o primeiro nó navegável da lista.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. `#head` armazena o índice do nó recém-criado.
  2. `this.length` é incrementado em 1 unidade.

- **Efeitos Colaterais**:
  1. Alocação em buffers e gravação em `dataBus`.

- **Comportamento e Transições de Estado**:
  1. [Lista qualquer] → `insertHead(V)` → [Novo Nó V é a cabeça da lista].

- **Invariantes Preservados**:
  1. Se a lista continha nós, o antigo `#head` aponta retroativamente para o novo nó.

- **Condições Impeditivas**:
  1. Falha de capacidade do alocador caso limites rígidos de memória sejam violados.

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de erro do alocador `Balloc`.
  - Recuperação: Não Existe.
  - Estado após falha: Indeterminado se a falha ocorrer durante alocação parcial.

- **Interações e Dependências**:
  1. `#allocateNode(value)`.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1) amortizado.
  - Amortizada: O(1).

- **Observabilidade**:
  1. `this.length` cresce em 1.

- **Casos-Limite**:
  1. Lista vazia: define concomitantemente `#head` e `#tail`.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Ponto de entrada independente de cursor para adição na cabeça.
  - Implementação: Linhas 311 a 323.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
insertHead(value) {
    const newNode = this.#allocateNode(value);

    if (this.#head === UNKNOWN) {
        this.#head = this.#tail = newNode;
    } else {
        this.idxBus.set(this.idxPrevious, this.#head, newNode);
        this.idxBus.set(this.idxNext, newNode, this.#head);
        this.#head = newNode;
    }

    return value;
}
```

---

#### `insertTail(value)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador.
  - Dependências internas: `#allocateNode`, `#head`, `#tail`, `idxBus`, `idxNext`, `idxPrevious`.

- **Operação**:
  Aloca um novo nó contendo `value` e o conecta como o último elemento da lista, atualizando a referência interna `#tail`. Se a lista estiver vazia, o novo nó torna-se `#head` e `#tail`. Se contiver elementos, o antigo `#tail` tem seu `idxNext` vinculado ao novo nó, e este tem seu `idxPrevious` apontado para o antigo `#tail`. Cursores existentes mantêm suas posições.

- **Parâmetros**:
  - `value` (`*`):
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Mutável.
    - Restrições: Nenhuma.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: O próprio valor inserido.
  - Garantias: O novo elemento passa a ser o último nó da lista.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. `#tail` reflete o índice do novo elemento.
  2. `this.tail` passa a retornar `value`.

- **Efeitos Colaterais**:
  1. Alocação em buffers e atualização de dicionário em `dataBus`.

- **Comportamento e Transições de Estado**:
  1. [Lista qualquer] → `insertTail(V)` → [Novo Nó V é a cauda da lista].

- **Invariantes Preservados**:
  1. Antigo último nó agora possui sucessor válido.

- **Condições Impeditivas**:
  1. Nenhuma na camada da classe.

- **Tratamento de Falhas**:
  - Mecanismo: Propagação.
  - Recuperação: Não Existe.
  - Estado após falha: Preservado ou indeterminado se exaurir memória.

- **Interações e Dependências**:
  1. `#allocateNode(value)`.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1) amortizado.
  - Amortizada: O(1).

- **Observabilidade**:
  1. `this.tail === value`; `this.length` incrementado.

- **Casos-Limite**:
  1. Lista vazia: sincroniza `#head` e `#tail` com o mesmo nó alocado.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Operação O(1) de inserção ao final.
  - Implementação: Linhas 334 a 346.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
insertTail(value) {
    const newNode = this.#allocateNode(value);

    if (this.#head === UNKNOWN) {
        this.#head = this.#tail = newNode;
    } else {
        this.idxBus.set(this.idxNext, this.#tail, newNode);
        this.idxBus.set(this.idxPrevious, newNode, this.#tail);
        this.#tail = newNode;
    }

    return value;
}
```

---

#### `set(value)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador.
  - Dependências internas: `#cursor`, `dataBus`, `idxBus`, `values`.

- **Operação**:
  Substitui o valor contido no elemento atualmente apontado pelo cursor ativo. Consulta o mapeamento do índice no buffer `values` e sobrescreve o campo correspondente em `dataBus`. A operação não altera a topologia dos nós nem desloca cursores.

- **Parâmetros**:
  - `value` (`*`):
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Mutável.
    - Restrições: Nenhuma.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` caso a atualização ocorra com sucesso; `false` se `#cursor === UNKNOWN`.
  - Garantias: Nenhuma modificação é feita em `dataBus` caso retorne `false`.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Deve haver um nó selecionado pelo cursor ativo (`#cursor !== UNKNOWN`) para sucesso.

- **Pós-condições**:
  1. O valor em `dataBus` correspondente ao nó do cursor é modificado para `value`.

- **Efeitos Colaterais**:
  1. Mutação da propriedade interna do objeto `dataBus`.

- **Comportamento e Transições de Estado**:
  1. [Cursor em Nó X com Valor Antigo] → `set(Novo)` → [Cursor em Nó X com Valor Novo].

- **Invariantes Preservados**:
  1. Topologia, identificadores de nós e conexões de vizinhança permanecem intactos.

- **Condições Impeditivas**:
  1. `#cursor === UNKNOWN`.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Booleano (`false`).
  - Recuperação: Posicionar o cursor antes de invocar `set`.
  - Estado após falha: Preservado integralmente.

- **Interações e Dependências**:
  1. `this.idxBus.get(this.values, this.#cursor)`: Busca chave de acesso a dados.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. `this.current` passa a refletir o novo valor.

- **Casos-Limite**:
  1. Invocação com cursor inativo: retorna `false` de forma segura.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Atualização in-place sem alocação ou reestruturação.
  - Implementação: Linhas 358 a 363.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
set(value) {
    if (this.#cursor === UNKNOWN) return false;

    this.dataBus[this.idxBus.get(this.values, this.#cursor)] = value;
    return true;
}
```

---

#### `delete(forward = true)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador / Destruidor.
  - Dependências internas: `#cursor`, `#head`, `#tail`, `deleteHead`, `deleteTail`, `idxBus`, `dataBus`, `values`, `idxNext`, `idxPrevious`, `#updateCursors`, `#releaseNode`.

- **Operação**:
  Remove da lista o elemento apontado pelo cursor ativo. Delega para `deleteHead` ou `deleteTail` caso o nó esteja nas extremidades. Em nós intermediários, bypassa os apontadores vizinhos conectando o antecessor diretamente ao sucessor, apaga a chave em `dataBus`, redireciona todos os cursores vinculados ao nó removido para o sucessor (se `forward === true`) ou para o antecessor (se `forward === false`), reposiciona o cursor ativo e devolve o identificador do nó para reutilização através de `#releaseNode`.

- **Parâmetros**:
  - `forward` (`boolean`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo (avalia conforme verdade lógica).
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: `true`.

- **Retorno**:
  - Tipo: `*`.
  - Significado: O valor previamente associado ao nó removido, ou `undefined` caso o cursor esteja em `UNKNOWN`.
  - Garantias: Nó removido da sequência e metadados liberados para reciclagem.
  - Ausência de retorno: Condicional.

- **Pré-condições**:
  1. `#cursor !== UNKNOWN`.

- **Pós-condições**:
  1. Nó retirado da lista.
  2. Chave de acesso correspondente deletada de `dataBus`.
  3. `this.length` reduzido em 1.
  4. Cursores apontados para o elemento são reposicionados conforme `forward`.

- **Efeitos Colaterais**:
  1. Execução de `delete this.dataBus[...]`.
  2. Atualização iterativa de `cursorStack` e empilhamento em `freeStack`.

- **Comportamento e Transições de Estado**:
  1. [Cursor Ativo no Nó X] → `delete(true)` → [Nó X eliminado; Cursor Ativo repousa no antigo sucessor de X].

- **Invariantes Preservados**:
  1. Coesão bidirecional entre o nó antecessor e sucessor remanescentes.

- **Condições Impeditivas**:
  1. `#cursor === UNKNOWN`.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Reposicionar o cursor antes da invocação.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `#updateCursors(oldNode, target)`: Sincroniza outros cursores.
  2. `#releaseNode(oldNode)`: Devolve identificador ao pool.

- **Complexidade**:
  - Temporal: O(C), onde C é o número de cursores ocupados em `cursorStack`.
  - Espacial: O(1).
  - Amortizada: O(1) quando o número de cursores é fixo e baixo.

- **Observabilidade**:
  1. Decremento em `this.length`.

- **Casos-Limite**:
  1. Nó removido é a cabeça: invoca `deleteHead(forward)`.
  2. Nó removido é a cauda: invoca `deleteTail(forward)`.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Atualização atômica de cursores órfãos após deleção.
  - Implementação: Linhas 382 a 405.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
delete(forward = true) {
    if (this.#cursor === UNKNOWN) return undefined;
    if (this.#cursor === this.#head) return this.deleteHead(forward);
    if (this.#cursor === this.#tail) return this.deleteTail(forward);

    const oldNode = this.#cursor;
    const nextNode = this.idxBus.get(this.idxNext, oldNode);
    const previousNode = this.idxBus.get(this.idxPrevious, oldNode);
    const value = this.dataBus[this.idxBus.get(this.values, oldNode)];

    delete this.dataBus[this.idxBus.get(this.values, oldNode)];

    this.idxBus.set(this.idxNext, previousNode, nextNode);
    this.idxBus.set(this.idxPrevious, nextNode, previousNode);

    const target = forward ? nextNode : previousNode;

    this.#updateCursors(oldNode, target);
    this.#cursor = target;

    this.#releaseNode(oldNode);

    return value;
}
```

---

#### `deleteBefore(forward = true)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador / Destruidor.
  - Dependências internas: `#cursor`, `idxBus`, `idxPrevious`, `idxNext`, `#head`, `deleteHead`, `dataBus`, `values`, `#updateCursors`, `#releaseNode`.

- **Operação**:
  Exclui o nó imediatamente anterior ao cursor ativo. Caso o cursor esteja inativo ou não haja antecessor (`idxPrevious === UNKNOWN`), a função retorna `undefined`. Se o antecessor for a cabeça (`#head`), delega para `deleteHead(forward)`. Caso contrário, remove o nó intermediário, reconecta o antecessor deste diretamente ao nó do cursor, apaga os dados, redireciona outros cursores afetados para o nó do cursor atual (`forward === true`) ou para o antecessor remoto (`forward === false`), liberando a estrutura do nó removido. O cursor ativo não tem sua posição alterada.

- **Parâmetros**:
  - `forward` (`boolean`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: `true`.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor contido no nó anterior removido, ou `undefined` se inexistente.
  - Garantias: Nó anterior completamente desacoplado.
  - Ausência de retorno: Condicional.

- **Pré-condições**:
  1. `#cursor !== UNKNOWN` e o nó referenciado deve possuir antecessor válido.

- **Pós-condições**:
  1. O nó antecedente é eliminado; o novo antecessor do cursor passa a ser o anterior ao removido.
  2. O cursor ativo preserva sua posição.

- **Efeitos Colaterais**:
  1. Mutação em `dataBus` e nos buffers de índices.

- **Comportamento e Transições de Estado**:
  1. [Cursor em Nó X, antecedido por Nó Y] → `deleteBefore()` → [Nó Y removido; Nó anterior a Y torna-se vizinho direto de X].

- **Invariantes Preservados**:
  1. Posição inalterada do cursor ativo.

- **Condições Impeditivas**:
  1. `#cursor === UNKNOWN`.
  2. Antecessor do cursor ativo é `UNKNOWN`.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Verificar existência de antecessor via `peekBefore()`.
  - Estado após falha: Inalterado.

- **Interações e Dependências**:
  1. `#updateCursors(oldNode, forward ? nextNode : previousNode)`.
  2. `#releaseNode(oldNode)`.

- **Complexidade**:
  - Temporal: O(C), proporcional aos cursores alocados.
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Redução de `this.length` em 1.

- **Casos-Limite**:
  1. Antecessor é a cabeça da lista: delega execução para `deleteHead(forward)`.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Remoção relativa sem mover o ponteiro de inspeção.
  - Implementação: Linhas 419 a 440.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
deleteBefore(forward = true) {
    if (this.#cursor === UNKNOWN) return undefined;

    const oldNode = this.idxBus.get(this.idxPrevious, this.#cursor);

    if (oldNode === UNKNOWN) return undefined;
    if (oldNode === this.#head) return this.deleteHead(forward);

    const nextNode = this.#cursor;
    const previousNode = this.idxBus.get(this.idxPrevious, oldNode);
    const value = this.dataBus[this.idxBus.get(this.values, oldNode)];

    delete this.dataBus[this.idxBus.get(this.values, oldNode)];

    this.idxBus.set(this.idxNext, previousNode, nextNode);
    this.idxBus.set(this.idxPrevious, nextNode, previousNode);

    this.#updateCursors(oldNode, forward ? nextNode : previousNode);
    this.#releaseNode(oldNode);

    return value;
}
```

---

#### `deleteAfter(forward = true)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador / Destruidor.
  - Dependências internas: `#cursor`, `idxBus`, `idxNext`, `idxPrevious`, `#tail`, `deleteTail`, `dataBus`, `values`, `#updateCursors`, `#releaseNode`.

- **Operação**:
  Exclui o elemento imediatamente posterior ao nó do cursor ativo. Retorna `undefined` se o cursor estiver em `UNKNOWN` ou se não houver nó subsequente. Caso o sucessor seja o `tail`, repassa o fluxo a `deleteTail(forward)`. Nos demais casos, liga diretamente o nó do cursor ativo ao sucessor do elemento removido, limpa os dados em `dataBus`, atualiza os cursores independentes e libera o índice estrutural via `#releaseNode`. O cursor ativo permanece inalterado.

- **Parâmetros**:
  - `forward` (`boolean`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: `true`.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor que pertencia ao nó removido, ou `undefined` caso não haja sucessor.
  - Garantias: Desvinculação completa do elemento.
  - Ausência de retorno: Condicional.

- **Pré-condições**:
  1. `#cursor !== UNKNOWN` e sucessor do cursor válido (`idxNext !== UNKNOWN`).

- **Pós-condições**:
  1. Nó sucessor desvinculado e excluído.
  2. `this.length` decresce em 1.

- **Efeitos Colaterais**:
  1. Mutação em dicionário e buffers de índices.

- **Comportamento e Transições de Estado**:
  1. [Cursor em Nó X, sucedido por Nó Y] → `deleteAfter()` → [Nó Y removido; Sucessor de Y torna-se sucessor direto de X].

- **Invariantes Preservados**:
  1. Posição inalterada do cursor ativo.

- **Condições Impeditivas**:
  1. `#cursor === UNKNOWN`.
  2. Sucessor imediato é `UNKNOWN`.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não Existe.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `#updateCursors(oldNode, forward ? nextNode : previousNode)`.
  2. `#releaseNode(oldNode)`.

- **Complexidade**:
  - Temporal: O(C), dependente do total de cursores alocados.
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Decremento em `this.length`.

- **Casos-Limite**:
  1. Sucessor do cursor é a cauda da lista: delega execução para `deleteTail(forward)`.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Deleção descendente segura.
  - Implementação: Linhas 454 a 475.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
deleteAfter(forward = true) {
    if (this.#cursor === UNKNOWN) return undefined;

    const oldNode = this.idxBus.get(this.idxNext, this.#cursor);

    if (oldNode === UNKNOWN) return undefined;
    if (oldNode === this.#tail) return this.deleteTail(forward);

    const nextNode = this.idxBus.get(this.idxNext, oldNode);
    const previousNode = this.#cursor;
    const value = this.dataBus[this.idxBus.get(this.values, oldNode)];

    delete this.dataBus[this.idxBus.get(this.values, oldNode)];

    this.idxBus.set(this.idxNext, previousNode, nextNode);
    this.idxBus.set(this.idxPrevious, nextNode, previousNode);

    this.#updateCursors(oldNode, forward ? nextNode : previousNode);
    this.#releaseNode(oldNode);

    return value;
}
```

---

#### `deleteHead(forward = true)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador / Destruidor.
  - Dependências internas: `#head`, `#tail`, `#cursor`, `dataBus`, `values`, `idxBus`, `idxNext`, `idxPrevious`, `#updateCursors`, `#releaseNode`.

- **Operação**:
  Exclui o primeiro nó da lista (`#head`). Retorna `undefined` se a lista já estiver vazia. Havendo apenas um elemento (`#head === #tail`), redefine ambos como `UNKNOWN`. Em listas com múltiplos elementos, promove o sucessor a novo `#head` e define seu `idxPrevious` como `UNKNOWN`. Remove os dados de `dataBus`, devolve o identificador estrutural via `#releaseNode` e atualiza todos os cursores (incluindo o ativo, se este residia na cabeça) para o novo `#head` se `forward === true`, ou para `UNKNOWN` se `forward === false`.

- **Parâmetros**:
  - `forward` (`boolean`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: `true`.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor contido no antigo elemento da cabeça, ou `undefined` se a lista estava vazia.
  - Garantias: `#head` reposicionado no próximo nó ou em `UNKNOWN`.
  - Ausência de retorno: Condicional.

- **Pré-condições**:
  1. `#head !== UNKNOWN` para que haja exclusão efetiva.

- **Pós-condições**:
  1. Antigo primeiro nó retirado dos apontamentos e desalocado.
  2. `this.length` decresce em 1.

- **Efeitos Colaterais**:
  1. Limpeza de dados em `dataBus` e atualização de múltiplos cursores.

- **Comportamento e Transições de Estado**:
  1. [Lista com Nós] → `deleteHead()` → [Segundo nó torna-se nova cabeça].

- **Invariantes Preservados**:
  1. O novo `#head` não possui nó antecessor (`idxPrevious === UNKNOWN`).

- **Condições Impeditivas**:
  1. Lista vazia (`#head === UNKNOWN`).

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não Existe.
  - Estado após falha: Inalterado.

- **Interações e Dependências**:
  1. `#updateCursors(oldNode, forward ? nextNode : UNKNOWN)`.
  2. `#releaseNode(oldNode)`.

- **Complexidade**:
  - Temporal: O(C), linear em relação à quantidade de cursores alocados.
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. `this.length` reduzido.

- **Casos-Limite**:
  1. Lista com nó único: zera a estrutura redefinindo `#head` e `#tail` como `UNKNOWN`.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Suporte a descarte de extremidade com política seletiva de órfãos (`forward`).
  - Implementação: Linhas 491 a 520.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
deleteHead(forward = true) {
    if (this.#head === UNKNOWN) return undefined;

    const oldNode = this.#head;
    const value = this.dataBus[this.idxBus.get(this.values, oldNode)];

    delete this.dataBus[this.idxBus.get(this.values, oldNode)];

    let nextNode;

    if (this.#head === this.#tail) {
        nextNode = UNKNOWN;
        this.#tail = UNKNOWN;
    } else {
        nextNode = this.idxBus.get(this.idxNext, oldNode);
        this.idxBus.set(this.idxPrevious, nextNode, UNKNOWN);
    }

    this.#head = nextNode;

    if (this.#cursor === oldNode) {
        this.#cursor = forward ? nextNode : UNKNOWN;
    }

    this.#updateCursors(oldNode, forward ? nextNode : UNKNOWN);
    this.#releaseNode(oldNode);

    return value;
}
```

---

#### `deleteTail(forward = true)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador / Destruidor.
  - Dependências internas: `#tail`, `#head`, `#cursor`, `dataBus`, `values`, `idxBus`, `idxPrevious`, `idxNext`, `#updateCursors`, `#releaseNode`.

- **Operação**:
  Remove o último elemento da lista (`#tail`). Retorna `undefined` se a lista estiver desprovida de elementos. Se contiver nó único, esvazia a lista fixando `#head` e `#tail` em `UNKNOWN`. Em listas com múltiplos elementos, redefine `#tail` como o antecessor do nó excluído e marca o `idxNext` deste novo `#tail` como `UNKNOWN`. Apaga o registro em `dataBus`, recicla o identificador e atualiza todos os cursores associados ao nó final para o novo `#tail` (se `forward === true`) ou para `UNKNOWN` (se `forward === false`).

- **Parâmetros**:
  - `forward` (`boolean`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: `true`.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor do último nó excluído, ou `undefined` se vazia.
  - Garantias: Desvinculação definitiva do último elemento.
  - Ausência de retorno: Condicional.

- **Pré-condições**:
  1. `#tail !== UNKNOWN`.

- **Pós-condições**:
  1. `#tail` atualizado para o nó anterior ou `UNKNOWN`.
  2. `this.length` reduzido em 1.

- **Efeitos Colaterais**:
  1. Mutação em `dataBus`, buffers e atualização em `cursorStack`.

- **Comportamento e Transições de Estado**:
  1. [Lista com Nós] → `deleteTail()` → [Penúltimo nó torna-se nova cauda].

- **Invariantes Preservados**:
  1. Novo `#tail` possui `idxNext === UNKNOWN`.

- **Condições Impeditivas**:
  1. `#tail === UNKNOWN`.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não Existe.
  - Estado após falha: Inalterado.

- **Interações e Dependências**:
  1. `#updateCursors(oldNode, forward ? previousNode : UNKNOWN)`.
  2. `#releaseNode(oldNode)`.

- **Complexidade**:
  - Temporal: O(C), linear no total de cursores alocados.
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Mudança em `this.tail` e decremento em `this.length`.

- **Casos-Limite**:
  1. Único nó na lista: anula referências estruturais tornando a lista vazia.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Tratamento simétrico a `deleteHead` para fechamento de extremidade.
  - Implementação: Linhas 533 a 562.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
deleteTail(forward = true) {
    if (this.#tail === UNKNOWN) return undefined;

    const oldNode = this.#tail;
    const value = this.dataBus[this.idxBus.get(this.values, oldNode)];

    delete this.dataBus[this.idxBus.get(this.values, oldNode)];

    let previousNode;

    if (this.#head === this.#tail) {
        previousNode = UNKNOWN;
        this.#head = UNKNOWN;
    } else {
        previousNode = this.idxBus.get(this.idxPrevious, oldNode);
        this.idxBus.set(this.idxNext, previousNode, UNKNOWN);
    }

    this.#tail = previousNode;

    if (this.#cursor === oldNode) {
        this.#cursor = forward ? previousNode : UNKNOWN;
    }

    this.#updateCursors(oldNode, forward ? previousNode : UNKNOWN);
    this.#releaseNode(oldNode);

    return value;
}
```

---

#### `next()`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador / Navegador.
  - Dependências internas: `#head`, `#tail`, `#cursor`, `#cyclic`, `idxBus`, `idxNext`.

- **Operação**:
  Desloca o cursor ativo para o próximo elemento da lista. Se a lista estiver vazia, retorna `false`. Se o cursor estiver desassociado (`UNKNOWN`), posiciona-o sobre a cabeça (`#head`) e retorna `true`. Em listas não cíclicas, se o cursor já se encontra no `tail`, a movimentação é rejeitada, retornando `false` sem alterar a posição. Em listas cíclicas (`#cyclic === true`), avançar a partir do `tail` faz o cursor dar a volta (*wrap-around*) para o `head`. Em nós intermediários, avança para o índice apontado por `idxNext`.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` se o cursor avançou ou foi posicionado com sucesso; `false` se a lista estiver vazia ou já estiver no final de uma lista não cíclica.
  - Garantias: Se `true`, `#cursor` aponta para um nó válido.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. `#head !== UNKNOWN` para permitir navegação.

- **Pós-condições**:
  1. `#cursor` passa a armazenar o índice do nó subsequente (ou `#head`).

- **Efeitos Colaterais**:
  1. Mutação do campo privado `#cursor`.

- **Comportamento e Transições de Estado**:
  1. [Cursor em UNKNOWN] → `next()` → [Cursor em HEAD].
  2. [Cursor em Nó X] → `next()` → [Cursor em Nó Next].
  3. [Cursor em TAIL (Cíclico)] → `next()` → [Cursor em HEAD].
  4. [Cursor em TAIL (Não Cíclico)] → `next()` → [Permanece em TAIL, retorna false].

- **Invariantes Preservados**:
  1. Estrutura dos nós, índices e dados permanecem intactos.

- **Condições Impeditivas**:
  1. `#head === UNKNOWN`.
  2. Lista não cíclica com cursor posicionado em `#tail`.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Booleano (`false`).
  - Recuperação: Não Existe.
  - Estado após falha: Posição do cursor mantida inalterada.

- **Interações e Dependências**:
  1. `this.idxBus.get(this.idxNext, this.#cursor)`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. `this.current` passa a refletir o valor do novo nó selecionado.

- **Casos-Limite**:
  1. Lista unitária: em modo cíclico, saltar do tail converge novamente para o head (o próprio nó).

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Suporte transparente à topologia toroidal/cíclica.
  - Implementação: Linhas 575 a 590.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
next() {
    if (this.#head === UNKNOWN) return false;

    if (this.#cursor === UNKNOWN) {
        this.#cursor = this.#head;
    } else if (this.#cyclic) {
        this.#cursor = this.#cursor === this.#tail
            ? this.#head
            : this.idxBus.get(this.idxNext, this.#cursor);
    } else {
        if (this.#cursor === this.#tail) return false;
        this.#cursor = this.idxBus.get(this.idxNext, this.#cursor);
    }

    return true;
}
```

---

#### `previous()`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador / Navegador.
  - Dependências internas: `#tail`, `#head`, `#cursor`, `#cyclic`, `idxBus`, `idxPrevious`.

- **Operação**:
  Recua o cursor ativo para o elemento anterior na lista. Se a lista estiver vazia (`#tail === UNKNOWN`), retorna `false`. Se o cursor estiver em `UNKNOWN`, posiciona-o diretamente na cauda (`#tail`) e retorna `true`. Em listas lineares não cíclicas, se o cursor já repousa no `head`, recuar retorna `false` sem mover o cursor. Em listas cíclicas, recuar a partir de `head` redireciona o cursor para `tail`. Em nós internos, recua para a posição registrada em `idxPrevious`.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` se o cursor recuou ou foi inicializado com sucesso; `false` se a lista for vazia ou se já estiver na cabeça de uma lista não cíclica.
  - Garantias: Se `true`, `#cursor` aponta para nó válido.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. `#tail !== UNKNOWN`.

- **Pós-condições**:
  1. `#cursor` atualizado para o nó anterior (ou `#tail`).

- **Efeitos Colaterais**:
  1. Modificação do estado privado `#cursor`.

- **Comportamento e Transições de Estado**:
  1. [Cursor em UNKNOWN] → `previous()` → [Cursor em TAIL].
  2. [Cursor em Nó X] → `previous()` → [Cursor em Nó Previous].
  3. [Cursor em HEAD (Cíclico)] → `previous()` → [Cursor em TAIL].
  4. [Cursor em HEAD (Não Cíclico)] → `previous()` → [Permanece em HEAD, retorna false].

- **Invariantes Preservados**:
  1. Nós e dados inalterados.

- **Condições Impeditivas**:
  1. `#tail === UNKNOWN`.
  2. Cursor em `#head` em topologia não cíclica.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Booleano (`false`).
  - Recuperação: Não Existe.
  - Estado após falha: Posição preservada.

- **Interações e Dependências**:
  1. `this.idxBus.get(this.idxPrevious, this.#cursor)`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. `this.current` passa a retornar o valor do elemento precedente.

- **Casos-Limite**:
  1. Cursor já no início da lista em modo linear: retorna `false` sem perder posição.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Recuo bidirecional simétrico com verificação cíclica.
  - Implementação: Linhas 603 a 618.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
previous() {
    if (this.#tail === UNKNOWN) return false;

    if (this.#cursor === UNKNOWN) {
        this.#cursor = this.#tail;
    } else if (this.#cyclic) {
        this.#cursor = this.#cursor === this.#head
            ? this.#tail
            : this.idxBus.get(this.idxPrevious, this.#cursor);
    } else {
        if (this.#cursor === this.#head) return false;
        this.#cursor = this.idxBus.get(this.idxPrevious, this.#cursor);
    }

    return true;
}
```

---

#### `peekAfter()`

- **Identificação**:
  - Categoria: Consulta.
  - Visibilidade: Público.
  - Natureza: Consultivo.
  - Dependências internas: `#head`, `#cursor`, `#tail`, `#cyclic`, `dataBus`, `idxBus`, `values`, `idxNext`.

- **Operação**:
  Inspeciona e retorna o valor do elemento que sucede o cursor ativo sem deslocar o cursor. Retorna `undefined` caso a lista esteja vazia. Se o cursor estiver inativo (`UNKNOWN`), consulta o valor localizado no `#head`. Se o cursor estiver na cauda (`#tail`), retorna o valor de `#head` em listas cíclicas ou `undefined` em listas lineares. Em nós intermediários, recupera o nó registrado em `idxNext` e obtém seu valor em `dataBus`.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor do próximo nó lógico ou `undefined` se inexistente.
  - Garantias: O estado da lista e a posição do cursor permanecem estritamente intactos.
  - Ausência de retorno: Condicional.

- **Pré-condições**:
  1. Lista não vazia para obtenção de valores definidos.

- **Pós-condições**:
  1. Nenhuma alteração de estado.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. [Qualquer Estado] → `peekAfter()` → [Mesmo Estado]: Retorna valor inspecionado.

- **Invariantes Preservados**:
  1. Posições de cursores e contagens de nós preservadas.

- **Condições Impeditivas**:
  1. `#head === UNKNOWN`.
  2. `#cursor === #tail` em listas lineares.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não Existe.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `this.dataBus[this.idxBus.get(this.values, idx)]`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Nenhuma mutação observável.

- **Casos-Limite**:
  1. Valor contido no nó é explicitamente `undefined`: indistinguível externamente da ausência de nó.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Inspeção sem mutação de cursores.
  - Implementação: Linhas 633 a 647.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
peekAfter() {
    if (this.#head === UNKNOWN) return undefined;

    if (this.#cursor === UNKNOWN) {
        return this.dataBus[this.idxBus.get(this.values, this.#head)];
    }

    if (this.#cursor === this.#tail) {
        return this.#cyclic
            ? this.dataBus[this.idxBus.get(this.values, this.#head)]
            : undefined;
    }

    const idx = this.idxBus.get(this.idxNext, this.#cursor);
    return this.dataBus[this.idxBus.get(this.values, idx)];
}
```

---

#### `peekBefore()`

- **Identificação**:
  - Categoria: Consulta.
  - Visibilidade: Público.
  - Natureza: Consultivo.
  - Dependências internas: `#tail`, `#cursor`, `#head`, `#cyclic`, `dataBus`, `idxBus`, `values`, `idxPrevious`.

- **Operação**:
  Inspeciona e retorna o valor do elemento precedente ao cursor ativo sem alterá-lo. Retorna `undefined` se a lista estiver vazia. Se o cursor estiver em `UNKNOWN`, inspeciona o valor da cauda (`#tail`). Se o cursor repousa em `#head`, retorna o valor de `#tail` em topologia cíclica ou `undefined` em topologia não cíclica. Nas posições intermediárias, recupera o nó associado em `idxPrevious` e extrai o dado de `dataBus`.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor do elemento anterior ou `undefined`.
  - Garantias: Ausência de qualquer efeito colateral sobre os ponteiros.
  - Ausência de retorno: Condicional.

- **Pré-condições**:
  1. Lista contendo ao menos um elemento.

- **Pós-condições**:
  1. Nenhuma alteração estrutural.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. [Qualquer Estado] → `peekBefore()` → [Mesmo Estado]: Retorna valor inspecionado.

- **Invariantes Preservados**:
  1. Integridade de todos os cursores e buffers.

- **Condições Impeditivas**:
  1. `#tail === UNKNOWN`.
  2. `#cursor === #head` em lista não cíclica.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não Existe.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `this.dataBus[this.idxBus.get(this.values, idx)]`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Nenhuma.

- **Casos-Limite**:
  1. Elemento anterior armazenando o valor `undefined`.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Simetria com `peekAfter()`.
  - Implementação: Linhas 662 a 676.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
peekBefore() {
    if (this.#tail === UNKNOWN) return undefined;

    if (this.#cursor === UNKNOWN) {
        return this.dataBus[this.idxBus.get(this.values, this.#tail)];
    }

    if (this.#cursor === this.#head) {
        return this.#cyclic
            ? this.dataBus[this.idxBus.get(this.values, this.#tail)]
            : undefined;
    }

    const idx = this.idxBus.get(this.idxPrevious, this.#cursor);
    return this.dataBus[this.idxBus.get(this.values, idx)];
}
```

---

#### `reset()`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador.
  - Dependências internas: `#cursor`.

- **Operação**:
  Redefine o cursor ativo para o estado desacoplado (`UNKNOWN`). Não remove elementos, não altera `head` ou `tail`, e não modifica os cursores independentes registrados. Após o reset, uma chamada subsequente a `next()` posicionará o cursor no `head`, enquanto `previous()` o posicionará no `tail` (caso a lista contenha nós).

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `void`.
  - Significado: Não possui valor de retorno.
  - Garantias: `#cursor` recebe a constante `UNKNOWN`.
  - Ausência de retorno: Sim.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. `this.current === undefined`.
  2. `#cursor === UNKNOWN`.

- **Efeitos Colaterais**:
  1. Mutação da variável de instância privada `#cursor`.

- **Comportamento e Transições de Estado**:
  1. [Cursor em Nó X] → `reset()` → [Cursor em UNKNOWN].

- **Invariantes Preservados**:
  1. Nós da lista e dados permanecem intactos.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Não Aplicável.
  - Recuperação: Não Aplicável.
  - Estado após falha: Não Aplicável.

- **Interações e Dependências**:
  1. Nenhuma.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. `this.current` torna-se `undefined`.

- **Casos-Limite**:
  1. Invocação repetitiva com cursor já em `UNKNOWN`: idempotente.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Desassociação rápida do cursor de navegação.
  - Implementação: Linhas 687 a 689.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
reset() {
    this.#cursor = UNKNOWN;
}
```

---

#### `clear(cyclic = this.#cyclic)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador / Destruidor.
  - Dependências internas: `#cyclic`, `#head`, `#tail`, `#cursor`, `#cursorIdx`, `idxBus`, `values`, `idxNext`, `idxPrevious`, `freeStack`, `cursorStack`, `cursorFreeStack`, `dataBus`.

- **Operação**:
  Esvazia completamente a lista, desaloca todos os buffers estruturais associados no `idxBus`, força a coleta de lixo do alocador de memória (`idxBus.gc()`), e aloca novas estruturas zeradas. Apenas o cursor principal é recriado (na posição 0 de `cursorStack` com valor `UNKNOWN`). Todos os nós, dados em `dataBus` e cursores independentes são destruídos. A ciclicidade pode ser redefinida via parâmetro opcional.

- **Parâmetros**:
  - `cyclic` (`boolean`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo (reavalia via falsy/default).
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: `this.#cyclic`.

- **Retorno**:
  - Tipo: `void`.
  - Significado: Nenhum retorno.
  - Garantias: Lista completamente esvaziada e memória de buffers reciclada.
  - Ausência de retorno: Sim.

- **Pré-condições**:
  1. Instância de `idxBus` deve estar operacional.

- **Pós-condições**:
  1. `#head === UNKNOWN`, `#tail === UNKNOWN`, `#cursor === UNKNOWN`, `#cursorIdx === 0`.
  2. `this.length === 0`.
  3. `cursorStack` contém apenas 1 elemento (`UNKNOWN`).
  4. `dataBus` aponta para novo objeto vazio.

- **Efeitos Colaterais**:
  1. Invocação de métodos de liberação e coleta de lixo em `Balloc`.
  2. Perda irreversível de todos os nós e cursores existentes.

- **Comportamento e Transições de Estado**:
  1. [Lista com N nós e C cursores] → `clear()` → [Lista zerada, 0 nós, 1 cursor desassociado].

- **Invariantes Preservados**:
  1. Posição 0 de `cursorStack` reservada ao cursor principal.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de exceção se `idxBus` falhar.
  - Recuperação: Não Existe.
  - Estado após falha: Indeterminado caso ocorra falha de alocação no meio do processo.

- **Interações e Dependências**:
  1. `this.idxBus.free(...)`, `this.idxBus.gc()`, `this.idxBus.alloc()`, `this.idxBus.push(...)`.

- **Complexidade**:
  - Temporal: O(B + G), onde B é a liberação dos descritores e G o custo da coleta de lixo do `Balloc`.
  - Espacial: O(1) de alocação primária.
  - Amortizada: Não Determinada.

- **Observabilidade**:
  1. `this.length === 0`, `this.current === undefined`, `this.tail === undefined`.

- **Casos-Limite**:
  1. Invocação em lista já vazia: recicla e realoca os descritores normalmente.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Liberação em massa com garbage collection explícita da arena `Balloc`.
  - Implementação: Linhas 705 a 730.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
clear(cyclic = this.#cyclic) {
    this.#cyclic = cyclic;
    this.#head = UNKNOWN;
    this.#tail = UNKNOWN;
    this.#cursor = UNKNOWN;
    this.#cursorIdx = 0;

    this.idxBus.free(this.values);
    this.idxBus.free(this.idxNext);
    this.idxBus.free(this.idxPrevious);
    this.idxBus.free(this.freeStack);
    this.idxBus.free(this.cursorStack);
    this.idxBus.free(this.cursorFreeStack);

    this.dataBus = Object.create(null);
    this.idxBus.gc();

    this.values = this.idxBus.alloc();
    this.idxNext = this.idxBus.alloc();
    this.idxPrevious = this.idxBus.alloc();
    this.freeStack = this.idxBus.alloc();
    this.cursorStack = this.idxBus.alloc();
    this.cursorFreeStack = this.idxBus.alloc();

    this.idxBus.push(this.cursorStack, UNKNOWN);
}
```

---

#### `createCursor()`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Fábrica / Modificador.
  - Dependências internas: `idxBus`, `cursorFreeStack`, `cursorStack`.

- **Operação**:
  Cria um cursor independente e retorna seu identificador numérico inteiro. Se existirem identificadores reciclados em `cursorFreeStack`, consome o topo da pilha LIFO e inicializa sua posição em `cursorStack` com `UNKNOWN`. Caso contrário, aloca um novo índice correspondente à quantidade de posições ocupadas em `cursorStack` (realocando o buffer se atingir a capacidade) e empilha `UNKNOWN`. A criação de um cursor não altera o cursor ativo corrente.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `number`.
  - Significado: Identificador inteiro do cursor criado (sempre > 0).
  - Garantias: Identificador válido para uso em `setCursor()`, `cloneCursor()` e `deleteCursor()`.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Buffers de cursores íntegros.

- **Pós-condições**:
  1. Novo identificador gerado apontando internamente para `UNKNOWN` em `cursorStack`.

- **Efeitos Colaterais**:
  1. Modificação de `cursorFreeStack` ou expansão de `cursorStack`.

- **Comportamento e Transições de Estado**:
  1. [N Cursores alocados] → `createCursor()` → [Retorna ID N+1; total de cursores cresce].

- **Invariantes Preservados**:
  1. Posição 0 de `cursorStack` permanece inalterada como cursor principal.

- **Condições Impeditivas**:
  1. Falha de alocação de memória no alocador `Balloc`.

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de erro do alocador.
  - Recuperação: Não Existe.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `this.idxBus.occupied`, `this.idxBus.pop`, `this.idxBus.set`, `this.idxBus.realloc`, `this.idxBus.push`.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1) amortizado.
  - Amortizada: O(1).

- **Observabilidade**:
  1. Novo identificador retornado aceito com sucesso por `setCursor(id)`.

- **Casos-Limite**:
  1. Reutilização de cursores liberados via `deleteCursor` priorizada sobre novas alocações.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Gerenciamento de múltiplos cursores desacoplados em buffers com reciclagem.
  - Implementação: Linhas 743 a 759.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
createCursor() {
    if (this.idxBus.occupied(this.cursorFreeStack) > 0) {
        const cursor = this.idxBus.pop(this.cursorFreeStack);
        this.idxBus.set(this.cursorStack, cursor, UNKNOWN);
        return cursor;
    }

    const cursor = this.idxBus.occupied(this.cursorStack);

    if (cursor === this.idxBus.length(this.cursorStack)) {
        this.idxBus.realloc(this.cursorStack);
    }

    this.idxBus.push(this.cursorStack, UNKNOWN);
    return cursor;
}
```

---

#### `deleteCursor(cursor)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Destruidor / Modificador.
  - Dependências internas: `idxBus`, `cursorStack`, `#cursorIdx`, `#cursor`, `cursorFreeStack`.

- **Operação**:
  Desativa um cursor independente e disponibiliza seu identificador para reciclagem. A deleção do cursor principal (`cursor === 0`) é terminantemente proibida. O identificador deve ser inteiro, maior que zero e menor que a quantidade ocupada em `cursorStack`. Caso o cursor já esteja com a flag `DISABLED`, retorna `false`. Ao desativar, marca o slot em `cursorStack` como `DISABLED`. Se o cursor desativado era o cursor ativo (`#cursorIdx === cursor`), a seleção é revertida para o cursor principal (`#cursorIdx = 0`), restaurando seu estado. Se o cursor ocupava a última posição de `cursorStack`, a posição é removida via `pop`; caso contrário, é empilhada em `cursorFreeStack`.

- **Parâmetros**:
  - `cursor` (`number`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser um número inteiro, estritamente positivo (`> 0`), pertencente aos limites ocupados de `cursorStack` e não desativado previamente.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` caso a deleção tenha ocorrido; `false` caso o cursor seja inválido, seja o cursor principal ou já esteja inativo.
  - Garantias: Se `true`, o cursor não pode mais ser utilizado até eventual recriação.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. `Number.isInteger(cursor) && cursor > 0 && cursor < cursorStack.length`.

- **Pós-condições**:
  1. Slot marcado como `DISABLED` e índice disponibilizado para reúso.
  2. Se ativo, o cursor principal assume a atividade.

- **Efeitos Colaterais**:
  1. Reversão automática de `#cursorIdx` para 0 caso o cursor ativo tenha sido o removido.

- **Comportamento e Transições de Estado**:
  1. [Cursor C ativo] → `deleteCursor(C)` → [Cursor C marcado como DISABLED; Cursor 0 torna-se ativo].

- **Invariantes Preservados**:
  1. Cursor principal (`0`) jamais é desativado ou liberado.

- **Condições Impeditivas**:
  1. `cursor <= 0` ou não inteiro.
  2. `cursor >= occupied(cursorStack)`.
  3. Slot do cursor já marcado como `DISABLED`.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Booleano (`false`).
  - Recuperação: Não Existe.
  - Estado após falha: Inalterado.

- **Interações e Dependências**:
  1. `this.idxBus.set`, `this.idxBus.get`, `this.idxBus.pop`, `this.idxBus.push`.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1) amortizado.
  - Amortizada: O(1).

- **Observabilidade**:
  1. Chamadas subsequentes a `setCursor(cursor)` com este ID falharão retornando `false`.

- **Casos-Limite**:
  1. Tentativa de deletar o cursor 0: rejeitado imediatamente retornando `false`.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Isolamento de cursores com fallback seguro para o cursor 0.
  - Implementação: Linhas 774 a 800.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
deleteCursor(cursor) {
    const length = this.idxBus.occupied(this.cursorStack);

    if (!Number.isInteger(cursor) || cursor <= 0 || cursor >= length) return false;
    if (this.idxBus.get(this.cursorStack, cursor) === DISABLED) return false;

    this.idxBus.set(this.cursorStack, cursor, DISABLED);

    if (this.#cursorIdx === cursor) {
        this.#cursorIdx = 0;
        this.#cursor = this.idxBus.get(this.cursorStack, 0);
    }

    if (cursor === length - 1) {
        this.idxBus.pop(this.cursorStack);
    } else {
        if (this.idxBus.occupied(this.cursorFreeStack) === this.idxBus.length(this.cursorFreeStack)) {
            this.idxBus.realloc(this.cursorFreeStack);
        }

        this.idxBus.push(this.cursorFreeStack, cursor);
    }

    return true;
}
```

---

#### `setCursor(cursor)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador / Navegador.
  - Dependências internas: `#cursorIdx`, `#cursor`, `idxBus`, `cursorStack`.

- **Operação**:
  Define qual cursor responderá pelas operações posicionais subsequentes (ex: `next`, `previous`, `insertAfter`, `delete`). Se o cursor solicitado já for o ativo corrente (`cursor === this.#cursorIdx`), retorna `true` imediatamente. Valida se o índice é inteiro, não negativo, dentro dos limites e não desativado (`DISABLED`). Havendo sucesso, salva o estado do cursor ativo corrente em `cursorStack[#cursorIdx]`, carrega o estado do novo cursor em `#cursor` e atualiza `#cursorIdx`.

- **Parâmetros**:
  - `cursor` (`number`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser inteiro `>= 0`, inferior a `occupied(cursorStack)` e não estar desativado.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` se o cursor foi ativado com êxito; `false` se o identificador for inválido ou pertencer a cursor desativado.
  - Garantias: O estado posicional do cursor substituído é salvo integralmente no buffer antes da alternância.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. O identificador informado deve representar um cursor ativo válido.

- **Pós-condições**:
  1. `#cursorIdx` recebe `cursor`.
  2. `#cursor` recebe a posição apontada pelo cursor selecionado.

- **Efeitos Colaterais**:
  1. Persistência em memória do estado do cursor ativo anterior.

- **Comportamento e Transições de Estado**:
  1. [Cursor Ativo A com posição X] → `setCursor(B)` → [Posição X salva no slot A; Cursor Ativo torna-se B com posição Y].

- **Invariantes Preservados**:
  1. Apenas um cursor encontra-se ativo em um dado momento.

- **Condições Impeditivas**:
  1. `!Number.isInteger(cursor)`.
  2. `cursor < 0 || cursor >= occupied(cursorStack)`.
  3. Slot do cursor alvo com valor `DISABLED`.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Booleano (`false`).
  - Recuperação: Não Existe.
  - Estado após falha: Cursor ativo original permanece intacto.

- **Interações e Dependências**:
  1. `this.idxBus.set(this.cursorStack, this.#cursorIdx, this.#cursor)`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. `this.current` passa a refletir o elemento correspondente ao novo cursor ativado.

- **Casos-Limite**:
  1. `cursor === this.#cursorIdx`: atalho sem operações de escrita, retorna `true`.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Troca de contexto leve de cursor com bufferização interna.
  - Implementação: Linhas 816 a 833.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
setCursor(cursor) {
    if (cursor === this.#cursorIdx) return true;

    const length = this.idxBus.occupied(this.cursorStack);

    if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return false;

    const state = this.idxBus.get(this.cursorStack, cursor);
    if (state === DISABLED) return false;

    this.idxBus.set(this.cursorStack, this.#cursorIdx, this.#cursor);

    this.#cursorIdx = cursor;
    this.#cursor = state;

    return true;
}
```

---

#### `cloneCursor(cursor)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Fábrica.
  - Dependências internas: `idxBus`, `cursorStack`, `#cursorIdx`, `#cursor`, `createCursor`.

- **Operação**:
  Cria um novo cursor independente clonando o estado posicional de um cursor de origem. Rejeita origens inválidas, fora de limite ou marcadas como `DISABLED`, retornando `undefined`. Se a origem for o cursor ativo, extrai o estado atual diretamente da propriedade privada `#cursor`; caso contrário, recupera de `cursorStack`. Invoca `createCursor()` para obter um novo identificador e grava a posição copiada no novo slot de `cursorStack`. O cursor criado passa a operar autonomamente e não se torna o ativo.

- **Parâmetros**:
  - `cursor` (`number`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser inteiro `>= 0`, inferior a `occupied(cursorStack)` e não ser `DISABLED`.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `number|undefined`.
  - Significado: Identificador do cursor clone criado, ou `undefined` em caso de cursor de origem inválido.
  - Garantias: Novo cursor aponta para o mesmo nó estrutural que a origem apontava no momento do clone.
  - Ausência de retorno: Condicional.

- **Pré-condições**:
  1. O cursor informado em `cursor` deve existir e estar habilitado.

- **Pós-condições**:
  1. Novo cursor criado e posicionado.
  2. Cursor ativo e cursor de origem não sofrem mutações.

- **Efeitos Colaterais**:
  1. Consumo ou expansão de cursores em `cursorStack`.

- **Comportamento e Transições de Estado**:
  1. [Cursor Origem aponta para Nó K] → `cloneCursor(Origem)` → [Novo Cursor Clone criado apontando para Nó K].

- **Invariantes Preservados**:
  1. Isolamento completo entre a evolução do clone e a evolução da origem.

- **Condições Impeditivas**:
  1. `!Number.isInteger(cursor)`.
  2. `cursor < 0 || cursor >= occupied(cursorStack)`.
  3. Slot do cursor de origem marcado como `DISABLED`.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não Existe.
  - Estado após falha: Inalterado.

- **Interações e Dependências**:
  1. `this.createCursor()`.
  2. `this.idxBus.set(this.cursorStack, clone, state)`.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1) amortizado.
  - Amortizada: O(1).

- **Observabilidade**:
  1. Identificador de retorno aceito por `setCursor`.

- **Casos-Limite**:
  1. Clonagem do cursor ativo: obtém estado pontual sem exigir persistência prévia em buffer.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Clonagem O(1) de apontadores estruturais.
  - Implementação: Linhas 848 a 862.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
cloneCursor(cursor) {
    const length = this.idxBus.occupied(this.cursorStack);

    if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return undefined;
    if (this.idxBus.get(this.cursorStack, cursor) === DISABLED) return undefined;

    const state = cursor === this.#cursorIdx
        ? this.#cursor
        : this.idxBus.get(this.cursorStack, cursor);

    const clone = this.createCursor();
    this.idxBus.set(this.cursorStack, clone, state);

    return clone;
}
```

---

#### `dump(options = { cursors: false })`

- **Identificação**:
  - Categoria: Transformação.
  - Visibilidade: Público.
  - Natureza: Transformador / Serializador.
  - Dependências internas: `encode` (`cbor-x`), `idxBus`, `cursorStack`, `#cursorIdx`, `#cursor`, `#cyclic`, `dataBus`, `#head`, `#tail`, `values`, `idxNext`, `idxPrevious`, `freeStack`, `cursorFreeStack`.

- **Operação**:
  Serializa todo o estado da lista em um array binário compacto codificado em CBOR (`Uint8Array`). Sincroniza previamente o estado do cursor ativo no slot de `cursorStack`. Compila os metadados da estrutura (`format`, `version: 1`, `cyclic`, `head`, `tail`, `type`), os buffers de dados (`dataBus` e dump de `values`) e as cadeias de índices estruturais (`idxNext`, `idxPrevious`, `freeStack`). Se `options.cursors === true`, inclui na carga serializada os buffers `cursorStack`, `cursorFreeStack` e o índice `#cursorIdx`.

- **Parâmetros**:
  - `options` (`Object`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: `{ cursors: false }`.
  - `options.cursors` (`boolean`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: `false`.

- **Retorno**:
  - Tipo: `Uint8Array`.
  - Significado: Pacote binário CBOR representando o snapshot da lista.
  - Garantias: Carga recuperável via `HashedDoubledLinkedList.load`.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. O cursor ativo tem sua posição persistida no buffer `cursorStack`.

- **Efeitos Colaterais**:
  1. Gravação em `cursorStack`.

- **Comportamento e Transições de Estado**:
  1. [Lista em Memória] → `dump()` → [Binário CBOR gerado; Lista preservada].

- **Invariantes Preservados**:
  1. Integridade de dumps gerados pelo gerenciador `idxBus`.

- **Condições Impeditivas**:
  1. Falha de serialização da biblioteca `cbor-x` (ex: referências circulares em `dataBus`).

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de exceção da codificação.
  - Recuperação: Não Existe.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `encode` (`cbor-x`).
  2. `this.idxBus.dump(...)`.

- **Complexidade**:
  - Temporal: O(N) onde N é o volume de dados e nós da lista.
  - Espacial: O(N) para construção do buffer de retorno.
  - Amortizada: Não Determinada.

- **Observabilidade**:
  1. Geração de `Uint8Array` decodificável.

- **Casos-Limite**:
  1. Lista vazia: produz dump consistente com `#head` e `#tail` em `UNKNOWN`.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Serialização rápida em conformidade CBOR.
  - Implementação: Linhas 880 a 908.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
dump(options = { cursors: false }) {
    this.idxBus.set(this.cursorStack, this.#cursorIdx, this.#cursor);

    return encode({
        format: "HashedDoubledLinkedList",
        version: 1,
        cyclic: this.#cyclic,
        type: this.dataBus.wordType,
        head: this.#head,
        tail: this.#tail,
        cursors: options.cursors,
        cursorIdx: options.cursors ? this.#cursorIdx : 0,
        cursor: this.#cursor,
        data: {
            values: this.idxBus.dump(this.values),
            data: this.dataBus
        },
        indexes: {
            idxNext: this.idxBus.dump(this.idxNext),
            idxPrevious: this.idxBus.dump(this.idxPrevious),
            freeStack: this.idxBus.dump(this.freeStack),
            ...(options.cursors && {
                cursorStack: this.idxBus.dump(this.cursorStack),
                cursorFreeStack: this.idxBus.dump(this.cursorFreeStack)
            })
        }
    });
}
```

---

#### `static load(data, options = { cursors: false }, memory)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público (Estático).
  - Natureza: Fábrica.
  - Dependências internas: `HashedDoubledLinkedList`, `#token`.

- **Operação**:
  Método de conveniência que reconstrói e instancia uma `HashedDoubledLinkedList` a partir de um pacote CBOR previamente criado por `dump()`. Invoca internamente o construtor da classe fornecendo o token privado restrito `#token`, passando os dados serializados (`data`), as opções (`options`) e a arena de memória de destino (`memory`), caso seja informada.

- **Parâmetros**:
  - `data` (`Uint8Array`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve conter payload CBOR compatível.
    - Valor padrão: Nenhum.
  - `options` (`Object`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: `{ cursors: false }`.
  - `options.cursors` (`boolean`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: `false`.
  - `memory` (`Balloc`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Mutável.
    - Restrições: Instância ativa de `Balloc`.
    - Valor padrão: `undefined`.

- **Retorno**:
  - Tipo: `HashedDoubledLinkedList`.
  - Significado: Instância completamente reconstituída.
  - Garantias: Todos os apontamentos e elementos restaurados conforme o dump.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. `data` deve ser um buffer válido produzido por `dump()`.

- **Pós-condições**:
  1. Nova instância criada em memória.

- **Efeitos Colaterais**:
  1. Alocações no gerenciador de memória `Balloc`.

- **Comportamento e Transições de Estado**:
  1. [Buffer CBOR] → `load(data)` → [Instância HashedDoubledLinkedList pronta].

- **Invariantes Preservados**:
  1. Correspondência estrita de versão (`v1`) e formato.

- **Condições Impeditivas**:
  1. Carga com formato ou versão incompatível.
  2. Falha de parse CBOR.

- **Tratamento de Falhas**:
  - Mecanismo: Lançamento de `HashedDoubledLinkedListDeserializationError`.
  - Recuperação: Capturar a exceção e inspecionar a causa em `.cause`.
  - Estado após falha: Instância não construída.

- **Interações e Dependências**:
  1. Construtor privado `new HashedDoubledLinkedList(HashedDoubledLinkedList.#token, ...)`.

- **Complexidade**:
  - Temporal: O(N) onde N é o tamanho do payload serializado.
  - Espacial: O(N) de memória alocada na arena.
  - Amortizada: Não Determinada.

- **Observabilidade**:
  1. Instância resultante com `.length` correspondente ao estado serializado original.

- **Casos-Limite**:
  1. Desserialização com `options.cursors: true` em pacote sem cursores gravados: inicializa cursores default com segurança.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Ponto de entrada canônico para desserialização estática.
  - Implementação: Linhas 930 a 937.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
static load(data, options = { cursors: false }, memory) {
    return new HashedDoubledLinkedList(
        HashedDoubledLinkedList.#token,
        data,
        options,
        memory
    );
}
```

---

### 1.3. Propriedades públicas

#### `get current`

- **Identificação**:
  - Categoria: Consulta.
  - Visibilidade: Público.
  - Natureza: Consultivo.
  - Dependências internas: `#cursor`, `dataBus`, `idxBus`, `values`.

- **Operação**:
  Retorna o valor contido no elemento apontado pelo cursor ativo no instante da leitura. Caso `#cursor === UNKNOWN`, retorna `undefined`. A leitura não provoca nenhum deslocamento no cursor ativo nem altera os descritores de buffers.

- **Parâmetros**:
  - Não Aplicável (Getter).

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor contido no nó selecionado pelo cursor, ou `undefined` se inativo.
  - Garantias: Nenhuma modificação no estado da lista.
  - Ausência de retorno: Condicional.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Inalteradas.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. [Cursor no Nó X com valor V] → `this.current` → [Retorna V; estado permanece inalterado].

- **Invariantes Preservados**:
  1. Total integridade posicional do cursor.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não Existe.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `this.dataBus[this.idxBus.get(this.values, this.#cursor)]`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Consulta limpa de valor.

- **Casos-Limite**:
  1. Nó contendo explicitamente o valor `undefined` produz retorno idêntico a um cursor sem posição.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Acesso direto O(1) via índice ao barramento de valores.
  - Implementação: Linhas 950 a 954.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
get current() {
    return this.#cursor === UNKNOWN
        ? undefined
        : this.dataBus[this.idxBus.get(this.values, this.#cursor)];
}
```

---

#### `get tail`

- **Identificação**:
  - Categoria: Consulta.
  - Visibilidade: Público.
  - Natureza: Consultivo.
  - Dependências internas: `#tail`, `dataBus`, `idxBus`, `values`.

- **Operação**:
  Recupera o valor do último elemento da lista através do apontador estrutural `#tail`. Não depende do cursor ativo, não o altera e independe do identificador atualmente selecionado em `#cursorIdx`. Retorna `undefined` se a lista estiver vazia.

- **Parâmetros**:
  - Não Aplicável (Getter).

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor contido no último nó da lista ou `undefined` se vazia.
  - Garantias: Leitura pura sem efeitos colaterais.
  - Ausência de retorno: Condicional.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Nenhuma mutação de estado.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. [Lista não vazia] → `this.tail` → [Retorna valor do nó final; estado inalterado].

- **Invariantes Preservados**:
  1. Referências `#tail` preservadas.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não Existe.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `this.dataBus[this.idxBus.get(this.values, this.#tail)]`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Consulta do último item inserido.

- **Casos-Limite**:
  1. Lista vazia (`#tail === UNKNOWN`): retorna `undefined`.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Consulta O(1) à extremidade final.
  - Implementação: Linhas 965 a 969.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
get tail() {
    return this.#tail === UNKNOWN
        ? undefined
        : this.dataBus[this.idxBus.get(this.values, this.#tail)];
}
```

---

#### `get isCyclic`

- **Identificação**:
  - Categoria: Consulta.
  - Visibilidade: Público.
  - Natureza: Predicado.
  - Dependências internas: `#cyclic`.

- **Operação**:
  Retorna o estado da configuração de navegação da lista em relação à sua ciclicidade. Se `true`, indica que operações de avanço e recuo transitam de ponta a ponta continuamente.

- **Parâmetros**:
  - Não Aplicável (Getter).

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` caso a lista seja cíclica; `false` se linear.
  - Garantias: Valor imutável exceto por invocação expressa de `clear(cyclic)`.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Inalteradas.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. [Qualquer Estado] → `this.isCyclic` → [Retorna boolean].

- **Invariantes Preservados**:
  1. Preservação da propriedade privada `#cyclic`.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Não Aplicável.
  - Recuperação: Não Aplicável.
  - Estado após falha: Não Aplicável.

- **Interações e Dependências**:
  1. Nenhuma.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Predicado puro de inspeção.

- **Casos-Limite**:
  1. Nenhuma variação de contorno.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Exposição da topologia de navegação.
  - Implementação: Linhas 980 a 982.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
get isCyclic() {
    return this.#cyclic;
}
```

---

#### `get length`

- **Identificação**:
  - Categoria: Consulta.
  - Visibilidade: Público.
  - Natureza: Consultivo.
  - Dependências internas: `idxBus`, `idxNext`, `freeStack`.

- **Operação**:
  Calcula dinamicamente e retorna o número total de nós ativos presentes na lista. A quantidade é obtida subtraindo-se o número de posições recicladas prontas para reuso em `freeStack` da quantidade total de posições ocupadas em `idxNext`.

- **Parâmetros**:
  - Não Aplicável (Getter).

- **Retorno**:
  - Tipo: `number`.
  - Significado: Quantidade exata de elementos válidos contidos na lista.
  - Garantias: Reflete a topologia atual sem manter contadores duplicados suscetíveis a desvio.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Buffers estruturais íntegros.

- **Pós-condições**:
  1. Inalteradas.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. [Qualquer Estado] → `this.length` → [Retorna inteiro >= 0].

- **Invariantes Preservados**:
  1. `occupied(idxNext) >= occupied(freeStack)`.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Não Aplicável.
  - Recuperação: Não Aplicável.
  - Estado após falha: Não Aplicável.

- **Interações e Dependências**:
  1. `this.idxBus.occupied(this.idxNext)`.
  2. `this.idxBus.occupied(this.freeStack)`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Leitura de cardinalidade da estrutura.

- **Casos-Limite**:
  1. Lista vazia: retorna `0`.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Cálculo instantâneo via métricas de buffer O(1).
  - Implementação: Linhas 995 a 997.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
get length() {
    return this.idxBus.occupied(this.idxNext) - this.idxBus.occupied(this.freeStack);
}
```

---

## 2. Classes acessórias

### `HashedDoubledLinkedListFactory`
- Fábrica de instâncias de `HashedDoubledLinkedList` concebida para permitir o compartilhamento de um único gerenciador de memória `Balloc` entre múltiplas listas interligadas. A infraestrutura física de alocação de buffers é unificada em `this.memory`, permitindo a otimização de arenas contíguas de memória enquanto cada lista preserva isoladamente seus próprios grafos de dados, cursores e nós lógicos.
- Balloc é um alocador de memória baseado em bump allocation e pode ser encontrado em:

📦 **[Balloc NPM Package](https://www.npmjs.com/package/balloc)** | 🔗 **[Repositório Balloc no GitHub](https://github.com/AugustoVasques75/balloc)**

A API Balloc pode ser encontrada em:

| Idioma | Link |
|---|---|
| Arabic | [API — balloc.ar.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.ar.md) |
| Chinese | [API — balloc.zh.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.zh.md) |
| Spanish | [API — balloc.es.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.es.md) |
| English | [API — balloc.en.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.en.md) |
| Japanese | [API — balloc.ja.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.ja.md) |
| Portuguese | [API — balloc.pt.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.pt.md) |

---
O cbor-x package é um pacote extremamente rápido em conformidade com a implementação CBOR NodeJS/JavaScript.
📦 **[cbor-x NPM Package](https://www.npmjs.com/package/cbor-x)**  | **[Repositório cbor-x no GitHub](https://github.com/kriszyp/cbor-x)**

#### `new HashedDoubledLinkedListFactory(memSize = 128, bucketSize = "32u", metadataSize = 64)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Construtor / Fábrica.
  - Dependências internas: `Balloc`, `memory`.

- **Operação**:
  Valida rigorosamente os parâmetros de dimensionamento da memória compartilhada antes de alocar a arena. Confirma se `memSize` e `metadataSize` são números inteiros seguros (`Number.isSafeInteger`) e se obedecem aos limites estabelecidos (`memSize >= 2` e `<= 0x80000000`; `metadataSize >= 16` e `<= 0x80000000`). Instancia o gerenciador de buffers `Balloc` e armazena na propriedade de instância `this.memory`.

- **Parâmetros**:
  - `memSize` (`number`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo (sujeito à validação de limites numéricos).
    - Mutabilidade: Imutável.
    - Restrições: Deve ser inteiro seguro entre 2 e 2.147.483.648 (`0x80000000`).
    - Valor padrão: `128`.
  - `bucketSize` (`string`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Formato de bucket reconhecido pela especificação do `Balloc`.
    - Valor padrão: `"32u"`.
  - `metadataSize` (`number`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo (sujeito à validação de limites numéricos).
    - Mutabilidade: Imutável.
    - Restrições: Deve ser inteiro seguro entre 16 e 2.147.483.648 (`0x80000000`).
    - Valor padrão: `64`.

- **Retorno**:
  - Tipo: `HashedDoubledLinkedListFactory`.
  - Significado: Instância da fábrica associada à arena de memória `Balloc` criada.
  - Garantias: `this.memory` inicializado e operável.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. `memSize` e `metadataSize` devem estar contidos nas faixas numéricas de segurança.

- **Pós-condições**:
  1. `this.memory` configurado.

- **Efeitos Colaterais**:
  1. Alocação de memória nativa gerenciada pelo `Balloc`.

- **Comportamento e Transições de Estado**:
  1. [Não Alocado] → `new HashedDoubledLinkedListFactory(...)` → [Fábrica pronta com arena dedicada].

- **Invariantes Preservados**:
  1. `this.memory instanceof Balloc`.

- **Condições Impeditivas**:
  1. `memSize < 2 || memSize > 0x80000000` ou não inteiro.
  2. `metadataSize < 16 || metadataSize > 0x80000000` ou não inteiro.

- **Tratamento de Falhas**:
  - Mecanismo: Lançamento de `RangeError`.
  - Recuperação: Fornecer inteiros compatíveis com o alocador.
  - Estado após falha: Objeto não instanciado.

- **Interações e Dependências**:
  1. `new Balloc(memSize, bucketSize, metadataSize)`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(M), dependente de `memSize`.
  - Amortizada: O(1).

- **Observabilidade**:
  1. `factory.memory` acessível e pronto para suprir listas.

- **Casos-Limite**:
  1. Passagem de limites inferiores mínimos (2 e 16): aceitos sem erro.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Validação em barreira rígida antes da delegação ao `Balloc`.
  - Implementação: Linhas 1024 a 1032.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
constructor(memSize = 128, bucketSize = "32u", metadataSize = 64) {
    for (const [name, value] of Object.entries({ memSize, metadataSize })) {
        if (!Number.isSafeInteger(value) || value < (name === "metadataSize" ? 16 : 2) || value > 0x80000000) {
            throw new RangeError(`${name} deve ser um inteiro válido dentro da faixa permitida.`);
        }
    }

    this.memory = new Balloc(memSize, bucketSize, metadataSize);
}
```

---

#### `createHashedDoubledLinkedList(cyclic = false)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Fábrica.
  - Dependências internas: `HashedDoubledLinkedList`, `memory`.

- **Operação**:
  Instancia e retorna uma nova `HashedDoubledLinkedList` vazia vinculando-a diretamente à arena de memória compartilhada `this.memory`. Configura a ciclicidade da lista de acordo com o argumento booleano `cyclic`.

- **Parâmetros**:
  - `cyclic` (`boolean`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: `false`.

- **Retorno**:
  - Tipo: `HashedDoubledLinkedList`.
  - Significado: Nova instância de lista ligada utilizando a memória comum da fábrica.
  - Garantias: Lista inicializada e vazia.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. `this.memory` deve possuir capacidade para suportar os descritores da nova lista.

- **Pós-condições**:
  1. Lista instanciada com seu barramento de índices conectado a `this.memory`.

- **Efeitos Colaterais**:
  1. Reserva de buffers na instância `this.memory`.

- **Comportamento e Transições de Estado**:
  1. [Fábrica Ociosa] → `createHashedDoubledLinkedList()` → [Nova Lista Operacional].

- **Invariantes Preservados**:
  1. Múltiplas listas compartilham a mesma arena física sem colisão de identificadores.

- **Condições Impeditivas**:
  1. Esgotamento da arena `this.memory`.

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de exceção.
  - Recuperação: Não Existe.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `new HashedDoubledLinkedList(cyclic, null, null, null, this.memory)`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. `lista.length === 0` e `lista.isCyclic === cyclic`.

- **Casos-Limite**:
  1. Criação de listas sucessivas até exaustão de descritores de buffer.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Injeção de dependência da arena compartilhada `Balloc`.
  - Implementação: Linhas 1043 a 1045.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
createHashedDoubledLinkedList(cyclic = false) {
    return new HashedDoubledLinkedList(cyclic, null, null, null, this.memory);
}
```

---

#### `loadHashedDoubledLinkedList(data, options = { cursors: false })`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Fábrica.
  - Dependências internas: `HashedDoubledLinkedList.load`, `memory`.

- **Operação**:
  Reconstrói uma lista a partir de um pacote binário CBOR previamente serializado e injeta a arena `this.memory` da fábrica como o repositório de buffers de destino. Encaminha as opções e o buffer CBOR ao método estático `HashedDoubledLinkedList.load`.

- **Parâmetros**:
  - `data` (`Uint8Array`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Binário CBOR válido correspondente à versão 1 do formato.
    - Valor padrão: Nenhum.
  - `options` (`Object`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: `{ cursors: false }`.
  - `options.cursors` (`boolean`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: `false`.

- **Retorno**:
  - Tipo: `HashedDoubledLinkedList`.
  - Significado: Instância reconstruída vinculada à memória compartilhada da fábrica.
  - Garantias: Nós e topologia restaurados fielmente.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Payload binário válido e decodificável.

- **Pós-condições**:
  1. Instância reconstituída em operação sobre `this.memory`.

- **Efeitos Colaterais**:
  1. Ocupação de memória em `this.memory`.

- **Comportamento e Transições de Estado**:
  1. [Dados Binários] → `loadHashedDoubledLinkedList(data)` → [Instância Viva e Restaurada].

- **Invariantes Preservados**:
  1. Gerenciador de memória da lista reconstruída é estritamente `this.memory`.

- **Condições Impeditivas**:
  1. Incompatibilidade de cabeçalho, versão ou formato do pacote CBOR.

- **Tratamento de Falhas**:
  - Mecanismo: Lançamento de `HashedDoubledLinkedListDeserializationError`.
  - Recuperação: Tratar via bloco `try/catch` no chamador.
  - Estado após falha: Abortado sem integridade residual corrompida.

- **Interações e Dependências**:
  1. `HashedDoubledLinkedList.load(data, options, this.memory)`.

- **Complexidade**:
  - Temporal: O(N), correspondente ao processamento dos dados.
  - Espacial: O(N), proporcional à quantidade de dados e índices carregados.
  - Amortizada: Não Determinada.

- **Observabilidade**:
  1. Nova lista reconstituída com seu estado e cardinalidade íntegros.

- **Casos-Limite**:
  1. Dados binários corrompidos: encapsulamento do erro nativo em erro tipado da biblioteca.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Centralização de desserialização em arena compartilhada.
  - Implementação: Linhas 1064 a 1066.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
loadHashedDoubledLinkedList(data, options = { cursors: false }) {
    return HashedDoubledLinkedList.load(data, options, this.memory);
}
```

---

### `HashedDoubledLinkedListDeserializationError`
- Classe especializada de erro derivada de `Error` que unifica e tipifica qualquer anomalia ocorrida durante a desserialização ou validação de integridade estrutural de dumps CBOR em `HashedDoubledLinkedList`. Preserva a causa subjacente original (erros de decodificação CBOR, incompatibilidades de tipo ou violações de versão) através da propriedade nativa `cause`.
- Balloc é um alocador de memória baseado em bump allocation e pode ser encontrado em:

📦 **[Balloc NPM Package](https://www.npmjs.com/package/balloc)** | 🔗 **[Repositório Balloc no GitHub](https://github.com/AugustoVasques75/balloc)**

A API Balloc pode ser encontrada em:

| Idioma | Link |
|---|---|
| Arabic | [API — balloc.ar.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.ar.md) |
| Chinese | [API — balloc.zh.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.zh.md) |
| Spanish | [API — balloc.es.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.es.md) |
| English | [API — balloc.en.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.en.md) |
| Japanese | [API — balloc.ja.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.ja.md) |
| Portuguese | [API — balloc.pt.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.pt.md) |

---
O cbor-x package é um pacote extremamente rápido em conformidade com a implementação CBOR NodeJS/JavaScript.
📦 **[cbor-x NPM Package](https://www.npmjs.com/package/cbor-x)**  | **[Repositório cbor-x no GitHub](https://github.com/kriszyp/cbor-x)**

#### `new HashedDoubledLinkedListDeserializationError(message, options)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Construtor / Exceção.
  - Dependências internas: `super(message, options)`, `name`.

- **Operação**:
  Inicializa uma instância da exceção especializada de desserialização. Encaminha a mensagem descritiva e as opções adicionais (`options`, incluindo `{ cause }`) ao construtor da classe base nativa `Error` e define a propriedade identificadora `this.name = "HashedDoubledLinkedListDeserializationError"`.

- **Parâmetros**:
  - `message` (`string`):
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Descrição textual do erro.
    - Valor padrão: Nenhum.
  - `options` (`ErrorOptions`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Objeto de opções em conformidade com a especificação ECMAScript contendo a chave `cause`.
    - Valor padrão: `undefined`.

- **Retorno**:
  - Tipo: `HashedDoubledLinkedListDeserializationError`.
  - Significado: Instância de erro com stack trace e metadados configurados.
  - Garantias: `this.name === "HashedDoubledLinkedListDeserializationError"`.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Objeto de erro tipado pronto para lançamento.

- **Efeitos Colaterais**:
  1. Captura de stack trace do ambiente de execução.

- **Comportamento e Transições de Estado**:
  1. [Erro Capturado e] → `new HashedDoubledLinkedListDeserializationError(msg, { cause: e })` → [Exceção Estruturada].

- **Invariantes Preservados**:
  1. Compatibilidade com a cadeia de protótipos de `Error`.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Não Aplicável.
  - Recuperação: Não Aplicável.
  - Estado após falha: Não Aplicável.

- **Interações e Dependências**:
  1. `super(message, options)`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Propriedades `name`, `message` e `cause` disponíveis para tratamento de exceção.

- **Casos-Limite**:
  1. Omissão de `options`: constrói a exceção sem a propriedade `cause`.

- **Rastreabilidade**:
  - Requisito: Não Existe.
  - Decisão arquitetural: Padronização do isolamento e diagnóstico de falhas de desserialização.
  - Implementação: Linhas 1089 a 1092.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
constructor(message, options) {
    super(message, options);
    this.name = "HashedDoubledLinkedListDeserializationError";
}
```

---

## Apêndice

### Contratos relevantes para os testes
1. **Persistência de Cursores Órfãos durante Exclusões**:
   - Ao invocar `delete()`, `deleteBefore()`, `deleteAfter()`, `deleteHead()` ou `deleteTail()`, o parâmetro booleano `forward` determina se cursores apontando para o nó suprimido convergem para o nó adjacente sucessor (`true`) ou antecessor/desassociado (`false`). Testes devem verificar a integridade posicional de todos os cursores registrados em `cursorStack`.
2. **Isolamento de nós alocados e reutilizados (`freeStack`)**:
   - Deve-se assegurar que o cálculo de `.length` permaneça consistente após inserções e deleções intercaladas, testando a paridade de reaproveitamento de slots LIFO do `freeStack`.
3. **Transição Cíclica de Extrema Ponta**:
   - Listas criadas com `cyclic === true` devem realizar wrap-around perfeito em `next()` (do `tail` para o `head`) e `previous()` (do `head` para o `tail`). O mesmo comportamento deve ser verificado em `peekAfter()` e `peekBefore()`.
4. **Imutabilidade e Restrição do Cursor Principal**:
   - O cursor de ID `0` (`cursor principal`) não pode ser desativado via `deleteCursor(0)`, devendo este método retornar `false` e manter a lista íntegra.
5. **Validação de Desserialização e Versionamento**:
   - A deserialização com pacote contendo `format !== "HashedDoubledLinkedList"` ou `version !== 1` deve infalivelmente lançar `HashedDoubledLinkedListDeserializationError` preservando a causa raiz em `.cause`.

### Ambiguidades e inconsistências
1. **Acesso à propriedade inexistente `wordType` em `dump()`**:
   - Na linha 885, o método `dump()` serializa a propriedade `type` acessando `this.dataBus.wordType`. Contudo, na inicialização pública (linha 125), `this.dataBus` é criado como um dicionário plano sem protótipo (`Object.create(null)`), sem que a propriedade `wordType` seja atribuída em qualquer ponto da classe. Como consequência, `pack.type` é serializado como `undefined`. Na desserialização (linha 103), o fallback recai sobre `"32u"` (`pack.type ?? "32u"`).
2. **Divergência de tipos e parâmetros em `createHashedDoubledLinkedList`**:
   - No método `createHashedDoubledLinkedList` da fábrica, a chamada é realizada como `new HashedDoubledLinkedList(cyclic, null, null, null, this.memory)`. Os argumentos 2, 3 e 4 são passados como `null`. No construtor da lista, a linha 126 utiliza o operador de coalescência nula: `arg5 ?? new Balloc(arg2 ?? 128, arg3 ?? "32u", arg4 ?? 64)`. Como `arg5` (`this.memory`) está presente, os valores nulos não causam falha, porém há sobrecarga informal com argumentos posicionais vazios.
3. **Indistinção entre Valor `undefined` e Ausência de Nó**:
   - Os métodos `peekAfter()`, `peekBefore()` e a propriedade `current` retornam `undefined` tanto quando o cursor não está posicionado sobre um nó válido quanto quando o valor efetivamente armazenado no nó é o valor primitivo `undefined`.

### Artefatos não documentados
1. `const UNKNOWN = 0xFFFFFFFF >>> 0;`:
   - Constante a nível de módulo (sentinela interna com valor `4294967295`). Não documentada como membro público por se tratar de um detalhe estritamente interno de implementação não exportado.
2. `const DISABLED = 0xFFFFFFFE >>> 0;`:
   - Constante a nível de módulo (sentinela interna com valor `4294967294`). Não documentada como membro público por se tratar de sinalizador de controle posicional interno para cursores descartados.
3. `static #token = Symbol("HashedDoubledLinkedList");`:
   - Símbolo estático privado utilizado como discriminador de controle interno para acionar o construtor no modo de desserialização, não exposto na API pública.
4. Métodos privados da classe `HashedDoubledLinkedList` (`#recycleNode`, `#allocateNode`, `#releaseNode`, `#updateCursors`):
   - Omitidos da seção de métodos públicos por possuírem visibilidade privada de runtime (prefixo `#`), sendo devidamente referenciados como dependências operacionais dos métodos públicos que os consom.