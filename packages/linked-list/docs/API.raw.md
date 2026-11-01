## 1. `LinkedList`

- **Descrição da atividade fim e arquitetura da classe**:
  A classe `LinkedList` implementa uma lista encadeada simples de alto desempenho apoiada sobre buffers de memória contígua gerenciados pela biblioteca `Balloc`. Diferente de implementações convencionais em JavaScript que utilizam nós instanciados como objetos dinâmicos conectados por referências do *engine*, a `LinkedList` projeta a estrutura de dados diretamente sobre dois barramentos de memória binária: `dataBus` (destinado a armazenar valores numéricos encapsulados em tipos de palavras primitivas) e `idxBus` (destinado a armazenar os ponteiros lógicos, encadeamento de nós `idxNext`, pilhas de reciclagem `freeStack`, pilhas de cursores `cursorStack` e cursores livres `cursorFreeStack`).
  A arquitetura viabiliza operações contíguas em memória linear através do modelo de *bump allocation*, reuso eficiente de nós desalocados via pilha LIFO de reciclagem interna, eliminação de sobrecarga de *garbage collection* do V8 para nós individuais, suporte a múltiplos cursores independentes de navegação concorrente na mesma lista e serialização binária compacta e ultrarrápida via `cbor-x`.

Balloc é um alocador de memória baseado em bump allocation e pode ser encontrado em:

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

```text
LinkedList (Classe Principal)
 ├── #cyclic (Propriedade Privada: boolean)
 ├── #head (Propriedade Privada: number [uint32])
 ├── #tail (Propriedade Privada: number [uint32])
 ├── #cursor (Propriedade Privada: number [uint32])
 ├── #cursorIdx (Propriedade Privada: number [uint32])
 ├── #token (Propriedade Estática Privada: symbol)
 ├── dataBus (Propriedade Pública: Balloc)
 ├── idxBus (Propriedade Pública: Balloc)
 ├── values (Propriedade Pública: number)
 ├── idxNext (Propriedade Pública: number)
 ├── freeStack (Propriedade Pública: number)
 ├── cursorStack (Propriedade Pública: number)
 ├── cursorFreeStack (Propriedade Pública: number)
 ├── Constructors
 │    ├── Constructor (Construção Pública Inicial)
 │    └── Constructor (Restauração Interna Privilegiada)
 ├── Métodos Privados
 │    ├── #recycleNode
 │    ├── #allocateNode
 │    └── #updateCursors
 ├── Métodos Públicos
 │    ├── insert
 │    ├── insertFirst
 │    ├── set
 │    ├── delete
 │    ├── deleteFirst
 │    ├── next
 │    ├── peek
 │    ├── reset
 │    ├── clear
 │    ├── createCursor
 │    ├── deleteCursor
 │    ├── setCursor
 │    ├── cloneCursor
 │    ├── dump
 │    └── static load
 └── Propriedades Públicas (Getters)
      ├── current
      ├── head
      ├── tail
      ├── isCyclic
      └── length

LinkedListFactory (Classe Acessória / Fábrica)
 ├── memory (Propriedade Pública: Balloc)
 ├── Constructor
 └── Métodos Públicos
      ├── createLinkedList
      └── loadLinkedList

LinkedListDeserializationError (Classe de Exceção Especializada)
 └── Constructor
```

### 1.1. Constructors

#### `constructor(cyclic = false, memSize = 128, bucketSize = "32u", metadataSize = 64, memory = undefined)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Construtor.
  - Dependências internas: `dataBus`, `idxBus`, `#cyclic`, `#head`, `#tail`, `#cursor`, `#cursorIdx`, `values`, `idxNext`, `freeStack`, `cursorStack`, `cursorFreeStack`.

- **Operação**:
  Inicializa uma nova lista encadeada simples em estado vazio sobre memória alocada dinamicamente via instâncias de `Balloc`. Valida o tipo do primeiro argumento `cyclic`. Cria um barramento `dataBus` para valores (ou utiliza a instância de `Balloc` injetada via `memory`) e instancia um `idxBus` de inteiros sem sinal de 32 bits (`32u`) com capacidade equivalente para guardar a topologia dos ponteiros e pilhas de controle. Inicializa a pilha de cursores com o cursor primário (ID 0) apontando para a sentinela `UNKNOWN`.

- **Parâmetros**:
  - `cyclic` (`boolean`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo (`null` é interpretado como falso).
    - Mutabilidade: Imutável.
    - Restrições: Se definido e não nulo, deve ser estritamente do tipo primitivo `boolean`.
    - Valor padrão: `false`.
  - `memSize` (`number`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo (repassado para o padrão do Balloc caso não nulo).
    - Mutabilidade: Imutável.
    - Restrições: Tamanho inicial em bytes da memória de valores.
    - Valor padrão: `128`.
  - `bucketSize` (`string`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Tipos primitivos suportados por `Balloc`: `8i`, `8u`, `16i`, `16u`, `32i`, `32u`, `32f`, `64i`, `64u`, `64f`.
    - Valor padrão: `"32u"`.
  - `metadataSize` (`number`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Inteiro positivo representando bytes de cabeçalho.
    - Valor padrão: `64`.
  - `memory` (`Balloc`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo / Indefinido.
    - Mutabilidade: Mutável externamente.
    - Restrições: Instância válida de `Balloc`.
    - Valor padrão: `undefined`.

- **Retorno**:
  - Tipo: `LinkedList`.
  - Significado: Nova instância de lista encadeada configurada e vazia.
  - Garantias: Estrutura completamente alocada com ponteiros internos apontando para `UNKNOWN`.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. `arg1` deve ser `boolean`, `null` ou `undefined`.

- **Pós-condições**:
  1. `this.#head === UNKNOWN` e `this.#tail === UNKNOWN`.
  2. `this.#cursor === UNKNOWN` e `this.#cursorIdx === 0`.
  3. Barramentos e pilhas (`values`, `idxNext`, `freeStack`, `cursorStack`, `cursorFreeStack`) devidamente alocados nos barramentos de memória.

- **Efeitos Colaterais**:
  1. Alocação de memória nos heaps do sistema operacional / ArrayBuffers do V8 gerenciados por `Balloc`.

- **Comportamento e Transições de Estado**:
  1. [Não instanciado] → Invocação de construtor → [Instância vazia com alocação estrutural pronta].

- **Invariantes Preservados**:
  1. O cursor padrão `0` sempre existe e é empurrado na pilha `cursorStack` com valor sentinela `UNKNOWN`.

- **Condições Impeditivas**:
  1. Fornecimento de `arg1` com tipo diferente de `boolean`, `null` ou `undefined`.

- **Tratamento de Falhas**:
  - Mecanismo: Lançamento de exceção `TypeError`.
  - Recuperação: Não existe; a instanciação é abortada.
  - Estado após falha: Não aplicável.

- **Interações e Dependências**:
  1. `Balloc`: Utilizado para alocar `dataBus` e `idxBus`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1) relativo aos buffers pré-alocados.
  - Amortizada: Não aplicável.

- **Observabilidade**:
  1. Instância com campos `values`, `idxNext`, `freeStack`, `cursorStack`, `cursorFreeStack` acessíveis.

- **Casos-Limite**:
  1. `arg1 = null`: Trata `cyclic` como falso através do operador `??`.

- **Rastreabilidade**:
  - Requisito: Inicialização de lista linear ou cíclica em memória de alta performance.
  - Decisão arquitetural: Separação de barramento de dados (`dataBus`) e barramento de controle/topologia (`idxBus`).
  - Implementação: Linhas 71-83 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
        } else {
            if (arg1 !== null && arg1 !== undefined && typeof arg1 !== "boolean") {
                throw new TypeError("O argumento deve ser boolean, null ou undefined.");
            }
            this.dataBus = arg5 ?? new Balloc(arg2 ??  128, arg3 ??  "32u", arg4 ??  64);
            this.idxBus = new Balloc(this.dataBus.size, "32u", this.dataBus.headerSize);
            this.#cyclic = arg1 ?? false;
            this.values = this.dataBus.alloc();
            this.idxNext = this.idxBus.alloc();
            this.freeStack = this.idxBus.alloc();
            this.cursorStack = this.idxBus.alloc();
            this.cursorFreeStack = this.idxBus.alloc();
            this.idxBus.push(this.cursorStack, UNKNOWN);
        }
```

---

#### `constructor(token, datapack, options = { cursors: false }, memory = undefined)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Interno (Privilegiado via token privado).
  - Natureza: Construtor / Desserializador.
  - Dependências internas: `LinkedList.#token`, `decode`, `dataBus`, `idxBus`, `#cyclic`, `#head`, `#tail`, `#cursor`, `#cursorIdx`.

- **Operação**:
  Reconstrói uma instância de `LinkedList` a partir de um pacote binário serializado previamente por `dump()`. A execução desse caminho é ativada exclusivamente se `arg1 === LinkedList.#token`. Decodifica o binário via `cbor-x.decode`, valida conformidade de formato (`LinkedList`) e versão (`1`). Carrega os descritores e estruturas internas do `dataBus` e `idxBus`. Restaura ou reseta os cursores conforme a opção `options.cursors`.

- **Parâmetros**:
  - `token` (`symbol`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve corresponder estritamente ao símbolo privado `LinkedList.#token`.
    - Valor padrão: Nenhum.
  - `datapack` (`Buffer | Uint8Array`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser um buffer binário CBOR válido gerado por `dump()`.
    - Valor padrão: Nenhum.
  - `options` (`{ cursors?: boolean }`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Objeto literal de opções.
    - Valor padrão: `{ cursors: false }`.
  - `memory` (`Balloc`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo / Indefinido.
    - Mutabilidade: Mutável.
    - Restrições: Barramento compartilhado opcional para acomodar o bloco `values`.
    - Valor padrão: `undefined`.

- **Retorno**:
  - Tipo: `LinkedList`.
  - Significado: Instância reconstruída com estado idêntico ao momento da serialização.
  - Garantias: Topologia de lista, ponteiros e dados preservados integralmente.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. `datapack` deve conter um fluxo CBOR bem-formado representando uma `LinkedList` versão 1.

- **Pós-condições**:
  1. Estado interno idêntico ao estado capturado no dump.

- **Efeitos Colaterais**:
  1. Alocação de memória nos barramentos de memória subjacentes.

- **Comportamento e Transições de Estado**:
  1. [Pacote CBOR binário] → Invocação com `#token` → [Instância populada em memória].

- **Invariantes Preservados**:
  1. Integridade dos ponteiros de encadeamento entre `head`, `tail` e `idxNext`.

- **Condições Impeditivas**:
  1. Pacote binário corrompido, propriedade `format !== "LinkedList"` ou `version !== 1`.

- **Tratamento de Falhas**:
  - Mecanismo: Lança `LinkedListDeserializationError` encapsulando o erro original no campo `cause`.
  - Recuperação: Nenhuma dentro da rotina; a falha deve ser tratada pelo chamador.
  - Estado após falha: A construção é cancelada.

- **Interações e Dependências**:
  1. `cbor-x.decode`: Para decodificação estruturada.
  2. `Balloc.load`: Para carregar os descritores binários em memória ativa.

- **Complexidade**:
  - Temporal: O(N) onde N é o tamanho do pacote serializado.
  - Espacial: O(N) para alocação dos blocos nos alocadores.
  - Amortizada: Não aplicável.

- **Observabilidade**:
  1. Retorno de instância operável com os valores e estrutura deserializados.

- **Casos-Limite**:
  1. Pacote sem suporte a cursores ou com `options.cursors = false`: força `cursorIdx` para 0 e cursor para `UNKNOWN`.

- **Rastreabilidade**:
  - Requisito: Desserialização de listas a partir de streams binárias.
  - Decisão arquitetural: Utilização de construtor protegido por token privado para unificar alocação de atributos.
  - Implementação: Linhas 44-70 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
        if (arg1 === LinkedList.#token) {
            try {
                const pack = decode(arg2);
                if (pack.format !== "LinkedList") throw new TypeError(`Não é possivel ler a estrutura. Esperada LinkedList, rebecida v${pack.format??"null"}.`);
                if (pack.version !== 1) throw new RangeError(`Versão de dump inválido. Esperada v1, rebecida v${pack.version??"null"}.`);

                this.#cyclic = pack.cyclic;
                this.#head = pack.head;
                this.#tail = pack.tail;

                const cursors = !pack.cursors ? false : arg3?.cursors ?? false;

                this.#cursor = cursors ? pack.cursor : UNKNOWN;
                this.#cursorIdx = cursors ? pack.cursorIdx : 0;

                this.dataBus = arg4 ?? new Balloc(128, pack.type, 64);
                this.values = this.dataBus.load(pack.data.values);

                this.idxBus = new Balloc(128, "32u", 64);
                this.idxNext = this.idxBus.load(pack.indexes.idxNext);
                this.freeStack = this.idxBus.load(pack.indexes.freeStack);
                this.cursorStack = cursors ? this.idxBus.load(pack.indexes.cursorStack) : this.idxBus.alloc();
                this.cursorFreeStack = cursors ? this.idxBus.load(pack.indexes.cursorFreeStack) : this.idxBus.alloc();
                if (!cursors) this.idxBus.push(this.cursorStack, UNKNOWN);
                return;
            } catch (e) {
                throw new LinkedListDeserializationError("Não foi possivel desserializar o pacote de dados. Mais detalhes em cause...", {cause: e});
            }
```

### 1.2. Métodos públicos

#### `insert(value)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador.
  - Dependências internas: `#allocateNode`, `#head`, `#tail`, `idxBus`, `idxNext`.

- **Operação**:
  Adiciona um novo elemento ao final (cauda) da lista encadeada. Aloca um nó de memória via `#allocateNode(value)`. Se a lista estiver vazia (`#head === UNKNOWN`), configura tanto a cabeça quanto a cauda para o novo índice. Caso contrário, atualiza o ponteiro de sucessor da cauda atual em `idxNext` para apontar para o novo índice e move o ponteiro `#tail` para o novo nó. A posição do cursor corrente permanece inalterada.

- **Parâmetros**:
  - `value` (`*`):
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo (conforme suporte do `dataBus`).
    - Mutabilidade: Imutável.
    - Restrições: Deve ser compatível com a representação numérica ou tipo de bucket do `dataBus`.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: O mesmo valor fornecido na entrada.
  - Garantias: Confirmação de persistência no buffer da cauda.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Lista e alocadores `dataBus` e `idxBus` devem estar inicializados.

- **Pós-condições**:
  1. O tamanho da lista (`length`) é incrementado em 1.
  2. `#tail` aponta para o novo nó alocado.
  3. O nó antecessor na cauda aponta seu `idxNext` para o novo nó.

- **Efeitos Colaterais**:
  1. Modificação de blocos de memória e potencial redimensionamento geométrico via `realloc`.

- **Comportamento e Transições de Estado**:
  1. Lista vazia (`#head === UNKNOWN`) → `insert(v)` → `#head = #tail = novo_idx`.
  2. Lista populada → `insert(v)` → `idxNext[#tail] = novo_idx`, `#tail = novo_idx`.

- **Invariantes Preservados**:
  1. O ponteiro `idxNext` da nova cauda é sempre `UNKNOWN`.

- **Condições Impeditivas**:
  1. Falha de alocação de memória no alocador `Balloc`.

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de erro de limite de memória de `Balloc` caso ocorra.
  - Recuperação: Nenhuma.
  - Estado após falha: Indeterminado caso ocorra no meio da escrita de dados.

- **Interações e Dependências**:
  1. `#allocateNode`: Realiza reciclagem ou extensão física do barramento.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1) amortizado.
  - Amortizada: O(1) considerando eventuais realocações de capacidade.

- **Observabilidade**:
  1. Alteração no valor retornado pelo getter `tail` e acréscimo de 1 no getter `length`.

- **Casos-Limite**:
  1. Inserção em lista vazia: define tanto `head` quanto `tail` para o mesmo índice.

- **Rastreabilidade**:
  - Requisito: Inclusão na cauda de lista encadeada.
  - Decisão arquitetural: Uso de encadeamento indexado em `idxBus`.
  - Implementação: Linhas 152-161 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    insert(value) {
        const idx = this.#allocateNode(value);
        if (this.#head === UNKNOWN) {
            this.#head = this.#tail = idx;
        } else {
            this.idxBus.set(this.idxNext, this.#tail, idx);
            this.#tail = idx;
        }
        return value;
    }
```

---

#### `insertFirst(value)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador.
  - Dependências internas: `insert`, `#allocateNode`, `#head`, `idxBus`, `idxNext`.

- **Operação**:
  Insere um elemento no início (cabeça) da lista encadeada. Se a lista estiver vazia (`#head === UNKNOWN`), delega a operação integralmente para `insert(value)`. Caso possua elementos, aloca um nó via `#allocateNode`, define seu apontamento sucessor em `idxNext` para a cabeça corrente e atualiza `#head` para o novo nó alocado. Posições de cursores ativos permanecem inalteradas.

- **Parâmetros**:
  - `value` (`*`):
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Compatível com o tipo de dado configurado no `dataBus`.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: O próprio valor fornecido no argumento.
  - Garantias: Confirmação de alocação e ligação na cabeça.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Lista inicializada.

- **Pós-condições**:
  1. `this.head` passa a retornar `value`.
  2. `this.length` é incrementado em 1.
  3. O nó anterior da cabeça passa a ser o segundo elemento da lista.

- **Efeitos Colaterais**:
  1. Alocação de nó nos buffers do alocador.

- **Comportamento e Transições de Estado**:
  1. [Lista Não Vazia] → `insertFirst(v)` → [Novo nó alocado aponta para antiga cabeça, `#head` atualizado].

- **Invariantes Preservados**:
  1. Encadeamento íntegro a partir de `#head`.

- **Condições Impeditivas**:
  1. Exaustão de memória em `Balloc`.

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de erro de runtime.
  - Recuperação: Não existe.
  - Estado após falha: Preservado caso a falha ocorra antes da mutação de ponteiros.

- **Interações e Dependências**:
  1. `insert`: Invocado caso `#head === UNKNOWN`.
  2. `#allocateNode`: Para reserva de índice e gravação de valor.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1) amortizado.
  - Amortizada: O(1).

- **Observabilidade**:
  1. `this.head` reflete o novo valor imediatamente.

- **Casos-Limite**:
  1. Invocação com lista vazia: redireciona para `insert(value)`.

- **Rastreabilidade**:
  - Requisito: Inserção com prioridade no início da coleção.
  - Decisão arquitetural: Delegação para `insert` no caso vazio para evitar duplicação de lógica de inicialização de cauda.
  - Implementação: Linhas 173-181 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    insertFirst(value) {
        if (this.#head === UNKNOWN) {
            return this.insert(value);
        }
        const idx = this.#allocateNode(value);
        this.idxBus.set(this.idxNext, idx, this.#head);
        this.#head = idx;
        return value;
    }
```

---

#### `set(value)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador / Predicado.
  - Dependências internas: `#cursor`, `dataBus`, `values`.

- **Operação**:
  Substitui o valor contido no nó atualmente selecionado pelo cursor ativo da lista. A escrita é realizada diretamente no buffer de memória `dataBus` no deslocamento do nó atual. Não causa reorganização topológica nem altera ponteiros da lista ou cursores.

- **Parâmetros**:
  - `value` (`*`):
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Compatível com o tipo de bucket do `dataBus`.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` caso a gravação seja bem-sucedida; `false` se o cursor estiver desposicionado (`UNKNOWN`).
  - Garantias: Não modifica topologia da lista.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Nenhuma. Se o cursor estiver desposicionado, falha graciosamente retornando `false`.

- **Pós-condições**:
  1. `this.current === value`, se retornado `true`.

- **Efeitos Colaterais**:
  1. Sobrescrita de bytes na memória do bloco `values`.

- **Comportamento e Transições de Estado**:
  1. `#cursor !== UNKNOWN` → `set(v)` → Valor no índice `#cursor` atualizado para `v`.
  2. `#cursor === UNKNOWN` → `set(v)` → Nenhuma alteração de memória, retorna `false`.

- **Invariantes Preservados**:
  1. Posições dos cursores e referências em `idxNext` inalteradas.

- **Condições Impeditivas**:
  1. `#cursor === UNKNOWN`.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Booleano (`false`).
  - Recuperação: Posicionar o cursor via `next()` antes de invocar `set`.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `this.dataBus.set`: Realiza a gravação física no array buffer.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. O getter `this.current` passa a retornar o novo valor.

- **Casos-Limite**:
  1. Cursor em estado desposicionado: retorna `false` sem lançar erro.

- **Rastreabilidade**:
  - Requisito: Modificação in-place de elementos iterados.
  - Decisão arquitetural: Mutação direta por índice em barramento linear.
  - Implementação: Linhas 191-196 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    set(value) {
         if (this.#cursor === UNKNOWN) return false;
         
         this.dataBus.set(this.values, this.#cursor, value);

        return true;
    }
```

---

#### `delete()`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador.
  - Dependências internas: `#cursor`, `#tail`, `#head`, `#cyclic`, `idxBus`, `idxNext`, `dataBus`, `values`, `freeStack`, `#updateCursors`.

- **Operação**:
  Remove o elemento posicionado imediatamente após o cursor ativo da lista. Desconecta o nó lógico atualizando o ponteiro `idxNext` do cursor ativo para o sucessor do nó removido. Atualiza `#tail` caso o nó removido fosse a cauda. Invoca `#updateCursors` para remapear quaisquer outros cursores ativos que apontem para o nó excluído. Recicla o nó: se o índice removido for o último fisicamente alocado nos blocos, executa `pop` físico; caso contrário, insere o índice na pilha `freeStack` para reaproveitamento futuro.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: O valor contido no nó removido, ou `undefined` caso a exclusão não possa ser realizada.
  - Garantias: Remoção atômica do nó na lista encadeada.
  - Ausência de retorno: Possível (retorna `undefined`).

- **Pré-condições**:
  1. O cursor ativo deve estar posicionado (`#cursor !== UNKNOWN`) e não pode estar na cauda (`#cursor !== #tail`).

- **Pós-condições**:
  1. Quantidade de itens reduzida em 1 (`this.length` decrementado).
  2. Índice do nó removido adicionado a `freeStack` ou removido fisicamente via `pop`.
  3. Ponteiro do cursor aponta para o próximo sucessor válido.

- **Efeitos Colaterais**:
  1. Mutação em `freeStack` e ponteiros de `idxNext`.
  2. Atualização de outros cursores registrados via `#updateCursors`.

- **Comportamento e Transições de Estado**:
  1. Cursor desposicionado ou na cauda → Retorna `undefined` sem alterar estado.
  2. Cursor intermediário → Remove nó posterior, conecta nó do cursor ao próximo após o removido.

- **Invariantes Preservados**:
  1. Cauda e encadeamentos lineares/cíclicos consistentes.

- **Condições Impeditivas**:
  1. `#cursor === UNKNOWN`.
  2. `#cursor === this.#tail`.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não aplicável.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `#updateCursors`: Sincroniza ponteiros de outros cursores.
  2. `this.freeStack`: Recebe o índice liberado.

- **Complexidade**:
  - Temporal: O(C), onde C é a quantidade de cursores registrados em `cursorStack`.
  - Espacial: O(1) amortizado.
  - Amortizada: O(C).

- **Observabilidade**:
  1. Redução do valor de `this.length`.

- **Casos-Limite**:
  1. Remoção do último elemento da lista através do penúltimo: a cauda `#tail` é retrocedida para `#cursor`.

- **Rastreabilidade**:
  - Requisito: Exclusão relativa eficiente a partir de um cursor.
  - Decisão arquitetural: Exclusão à frente do cursor para permitir lista simplesmente encadeada sem necessidade de ponteiros de retorno (prev).
  - Implementação: Linhas 214-250 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    delete() {
        if (this.#cursor === UNKNOWN || this.#cursor === this.#tail) {
            return undefined;
        }

        const idx = this.idxBus.get(this.idxNext, this.#cursor);
        const value = this.dataBus.get(this.values, idx);
        const next = this.idxBus.get(this.idxNext, idx);

        this.#updateCursors(idx, this.#cyclic && next === this.#tail ? this.#head : next);

        this.idxBus.set(this.idxNext, this.#cursor, next);

        // Atualiza a cauda independentemente de como o nó será liberado.
        if (this.#tail === idx) {
            this.#tail = this.#cursor;
        }

        if (idx === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
        } else {
            if (
                this.idxBus.occupied(this.freeStack) ===
                this.idxBus.length(this.freeStack)
            ) {
                this.idxBus.realloc(this.freeStack);
            }

            this.idxBus.push(this.freeStack, idx);
        }

        return value;
    }
```

---

#### `deleteFirst()`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador.
  - Dependências internas: `#head`, `#tail`, `#cursor`, `dataBus`, `idxBus`, `idxNext`, `values`, `freeStack`, `#updateCursors`.

- **Operação**:
  Remove o primeiro elemento (`head`) da lista. Se a lista estiver vazia, retorna `undefined`. Caso contrário, resgata o valor da cabeça, redireciona todos os cursores apontados para ela para o nó seguinte através de `#updateCursors` e promove seu sucessor a nova cabeça. Se o elemento for o único da lista, reseta `head`, `tail` e `cursor` para `UNKNOWN`. Recicla o nó para `freeStack` ou executa `pop` caso esteja no topo da alocação contígua.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: O valor do elemento removido da cabeça da lista, ou `undefined` se vazia.
  - Garantias: Promoção do segundo elemento a primeiro elemento.
  - Ausência de retorno: Possível (retorna `undefined`).

- **Pré-condições**:
  1. Lista conter ao menos um elemento (`#head !== UNKNOWN`).

- **Pós-condições**:
  1. A antiga cabeça é desconectada e reciclada.
  2. `this.length` é decrementado em 1.
  3. Caso a lista fique vazia, `#head = #tail = #cursor = UNKNOWN`.

- **Efeitos Colaterais**:
  1. Mutação na pilha de nós livres (`freeStack`) e atualização do cursor ativo para `UNKNOWN` se ele apontava para a cabeça removida.

- **Comportamento e Transições de Estado**:
  1. Lista vazia → Retorna `undefined`.
  2. Lista com 1 elemento → Elemento removido, estrutura transita para vazia (`UNKNOWN`).
  3. Lista com múltiplos elementos → Nova cabeça atribuída para o sucessor.

- **Invariantes Preservados**:
  1. Integridade dos ponteiros de navegação da lista.

- **Condições Impeditivas**:
  1. `#head === UNKNOWN` (lista vazia).

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não aplicável.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `#updateCursors`: Garante que nenhum cursor aponte para um nó liberado.

- **Complexidade**:
  - Temporal: O(C), onde C é a quantidade de cursores registrados.
  - Espacial: O(1) amortizado.
  - Amortizada: O(C).

- **Observabilidade**:
  1. Mudança no valor retornado por `this.head` e redução em `this.length`.

- **Casos-Limite**:
  1. Remoção do único nó restante: esvazia a lista e anula cursores.

- **Rastreabilidade**:
  - Requisito: Operação de fila / dequeue eficiente.
  - Decisão arquitetural: Atualização automática de cursores vinculados à cabeça removida.
  - Implementação: Linhas 263-303 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    deleteFirst() {
        if (this.#head === UNKNOWN) {
            return undefined;
        }

        const idx = this.#head;
        const value = this.dataBus.get(this.values, idx);
        const next = this.idxBus.get(this.idxNext, idx);

        // Os cursores que apontavam para o nó removido passam para o sucessor.
        this.#updateCursors(idx, next);

        if (idx === this.#tail) {
            this.#head = UNKNOWN;
            this.#tail = UNKNOWN;
            this.#cursor = UNKNOWN;
        } else {
            this.#head = next;

            if (this.#cursor === idx) {
                this.#cursor = UNKNOWN;
            }
        }

        if (idx === this.idxBus.occupied(this.idxNext) - 1) {
            this.dataBus.pop(this.values);
            this.idxBus.pop(this.idxNext);
        } else {
            if (
                this.idxBus.occupied(this.freeStack) ===
                this.idxBus.length(this.freeStack)
            ) {
                this.idxBus.realloc(this.freeStack);
            }

            this.idxBus.push(this.freeStack, idx);
        }

        return value;
    }
```

---

#### `next()`

- **Identificação**:
  - Categoria: Iteração.
  - Visibilidade: Público.
  - Natureza: Modificador / Predicado.
  - Dependências internas: `#head`, `#tail`, `#cursor`, `#cyclic`, `idxBus`, `idxNext`.

- **Operação**:
  Avança a posição do cursor ativo para o próximo nó. Se a lista estiver vazia, retorna `false`. Se o cursor estiver desposicionado (`UNKNOWN`), posiciona-o na cabeça (`#head`) e retorna `true`. Em listas lineares normais, falha e retorna `false` caso o cursor já esteja na cauda. Em listas cíclicas (`isCyclic === true`), se o cursor estiver na cauda, retrocede para a cabeça (`#head`). Caso contrário, atualiza `#cursor` para o nó subsequente indicado em `idxNext`.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` se o cursor avançou para um nó válido; `false` se a lista estiver vazia ou se não houver próximo nó em modo linear.
  - Garantias: O cursor aponta para um nó válido se retornado `true`.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Lista conter elementos.

- **Pós-condições**:
  1. `#cursor` passa a apontar para o próximo nó válido.

- **Efeitos Colaterais**:
  1. Mutação na variável privada `#cursor` do cursor ativo.

- **Comportamento e Transições de Estado**:
  1. [Lista Vazia] → `next()` → Retorna `false`.
  2. `#cursor === UNKNOWN` → `next()` → `#cursor = #head`, retorna `true`.
  3. `#cursor === #tail` e `#cyclic === false` → `next()` → Retorna `false`, `#cursor` permanece na cauda.
  4. `#cursor === #tail` e `#cyclic === true` → `next()` → `#cursor = #head`, retorna `true`.

- **Invariantes Preservados**:
  1. O cursor nunca aponta para um nó inexistente após retornar `true`.

- **Condições Impeditivas**:
  1. Lista vazia (`#head === UNKNOWN`).
  2. Cursor na cauda em lista não-cíclica.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Booleano (`false`).
  - Recuperação: Adicionar elementos ou resetar cursor.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `idxBus.get(this.idxNext, ...)`: Busca lógica do próximo índice.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Alteração no valor acessível via getter `current`.

- **Casos-Limite**:
  1. Avanço na cauda de lista cíclica: salta transparentemente para o início da lista.

- **Rastreabilidade**:
  - Requisito: Navegação iterativa da estrutura.
  - Decisão arquitetural: Inicialização preguiçosa (`lazy`) do cursor no primeiro `next()`.
  - Implementação: Linhas 315-337 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    next() {
        if (this.#tail === this.#head && this.#head == UNKNOWN) return false;

        if (this.#cursor === UNKNOWN) {
            this.#cursor = this.#head;
        } else {
            if (this.#cyclic) {
                if (this.#cursor === this.#tail) {
                    this.#cursor = this.#head;
                } else {
                    this.#cursor = this.idxBus.get(this.idxNext, this.#cursor);
                }
            } else {
                if (this.#cursor === this.#tail) {
                    return false;
                } else {
                    this.#cursor = this.idxBus.get(this.idxNext, this.#cursor);
                }
            }
        }

        return true;
    }
```

---

#### `peek()`

- **Identificação**:
  - Categoria: Consulta.
  - Visibilidade: Público.
  - Natureza: Consultivo.
  - Dependências internas: `#head`, `#tail`, `#cursor`, `#cyclic`, `head`, `idxBus`, `dataBus`, `idxNext`, `values`.

- **Operação**:
  Examina o valor do nó sucessor na rota de navegação sem mover ou alterar o cursor ativo. Se a lista estiver vazia, retorna `undefined`. Se o cursor estiver em `UNKNOWN`, inspeciona o primeiro elemento (`head`). Se estiver na cauda, retorna `head` se a lista for cíclica, ou `undefined` em lista linear. Para qualquer outro nó intermediário, retorna o valor do elemento apontado pelo campo `idxNext`.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: O valor do elemento posterior, ou `undefined` caso não haja sucessor navegável.
  - Garantias: O estado da lista e a posição de todos os cursores permanecem estritamente intactos.
  - Ausência de retorno: Possível (retorna `undefined`).

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Nenhuma modificação de estado.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. Leitura sem alteração de estado.

- **Invariantes Preservados**:
  1. `#cursor` permanece exatamente no mesmo índice.

- **Condições Impeditivas**:
  1. Lista vazia ou fim da lista em navegação linear.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não aplicável.
  - Estado após falha: Inalterado.

- **Interações e Dependências**:
  1. Getter `this.head`: Consultado quando o cursor está no início ou em cauda cíclica.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Retorno puro de valor sem efeitos colaterais visíveis.

- **Casos-Limite**:
  1. Cursor na cauda em lista linear: retorna `undefined`.
  2. Cursor na cauda em lista cíclica: retorna o valor do nó `head`.

- **Rastreabilidade**:
  - Requisito: Pré-visualização (*lookahead*) de dados para algoritmos de parsing e filas de prioridade.
  - Decisão arquitetural: Consulta sem mutação de estado.
  - Implementação: Linhas 350-364 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    peek() {
        if (this.#head === UNKNOWN) return undefined;

        if (this.#cursor === UNKNOWN) {
            return this.head;
        }

        if (this.#cursor === this.#tail) {
            return this.#cyclic ? this.head : undefined;
        }

        const idx = this.idxBus.get(this.idxNext, this.#cursor);
        return this.dataBus.get(this.values, idx);
    }
```

---

#### `reset()`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador.
  - Dependências internas: `#cursor`, `UNKNOWN`.

- **Operação**:
  Redefine o cursor ativo para o estado sentinela desposicionado (`UNKNOWN`). Com isso, a próxima invocação de `current` resultará em `undefined`, e a próxima invocação de `next()` reiniciará a travessia a partir da cabeça da lista (`#head`).

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `void`.
  - Significado: Nenhum.
  - Garantias: `#cursor` recebe `UNKNOWN`.
  - Ausência de retorno: Sim.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. `this.current === undefined`.
  2. Próximo `next()` posicionará o cursor em `this.head`.

- **Efeitos Colaterais**:
  1. Reset da variável `#cursor`.

- **Comportamento e Transições de Estado**:
  1. `#cursor = idx` → `reset()` → `#cursor = UNKNOWN`.

- **Invariantes Preservados**:
  1. A pilha `cursorStack` não é alterada até que ocorra uma troca de cursor ou `dump`.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Falha silenciosa / Operação atômica simples.
  - Recuperação: Não aplicável.
  - Estado após falha: Não aplicável.

- **Interações e Dependências**:
  1. Sentinela `UNKNOWN`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. `this.current` passa a retornar `undefined`.

- **Casos-Limite**:
  1. Invocar `reset()` quando o cursor já está desposicionado: operação idempotente.

- **Rastreabilidade**:
  - Requisito: Reinicialização de iterador/cursor.
  - Decisão arquitetural: Desacoplamento de reset local da pilha persistida de cursores.
  - Implementação: Linhas 375-377 do código-fonte.
  - Testes: Não existem.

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
  - Natureza: Destruidor / Modificador.
  - Dependências internas: `dataBus`, `idxBus`, `values`, `idxNext`, `freeStack`, `cursorStack`, `cursorFreeStack`, `#head`, `#tail`, `#cursor`, `#cursorIdx`, `#cyclic`.

- **Operação**:
  Esvazia completamente a lista encadeada e redefine as estruturas de controle de memória. Libera os blocos alocados em ambos os barramentos (`dataBus.free` e `idxBus.free`), executa a coleta de lixo compactadora (`gc`) nos alocadores `Balloc`, realoca novos blocos limpos para valores, índices de próximo e pilhas, e reinsere o cursor padrão com `UNKNOWN` no topo da pilha de cursores. Permite opcionalmente redefinir o indicador cíclico da lista.

- **Parâmetros**:
  - `cyclic` (`boolean`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Tipo booleano.
    - Valor padrão: `this.#cyclic`.

- **Retorno**:
  - Tipo: `void`.
  - Significado: Nenhum.
  - Garantias: A estrutura é restaurada ao estado de inicialização limpa.
  - Ausência de retorno: Sim.

- **Pré-condições**:
  1. Instâncias de `dataBus` e `idxBus` ativas.

- **Pós-condições**:
  1. `this.length === 0`.
  2. `this.head === undefined` e `this.tail === undefined`.
  3. `this.#cursor === UNKNOWN` e `this.#cursorIdx === 0`.
  4. Todos os cursores secundários são destruídos.

- **Efeitos Colaterais**:
  1. Desalocação massiva e execução do `gc` interno do `Balloc`.

- **Comportamento e Transições de Estado**:
  1. [Lista com N elementos] → `clear()` → [Lista vazia com 0 elementos].

- **Invariantes Preservados**:
  1. O cursor padrão `0` permanece configurado em `cursorStack` com o sentinela `UNKNOWN`.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de exceções geradas pelos alocadores `Balloc`.
  - Recuperação: Não existe.
  - Estado após falha: Indeterminado.

- **Interações e Dependências**:
  1. `Balloc.free`, `Balloc.gc`, `Balloc.alloc`.

- **Complexidade**:
  - Temporal: O(B), dominado pelo `gc` interno dos blocos do alocador `Balloc`.
  - Espacial: O(1) considerando a reciclagem de espaço contíguo.
  - Amortizada: O(B).

- **Observabilidade**:
  1. `this.length` passa a ser `0` e os cursores são reiniciados.

- **Casos-Limite**:
  1. Chamar `clear()` em uma lista já vazia: reexecuta desalocações e alocações sem erros.

- **Rastreabilidade**:
  - Requisito: Purga completa e recuperação de blocos contíguos de memória.
  - Decisão arquitetural: Realização explícita de `gc()` no alocador `Balloc` durante o `clear`.
  - Implementação: Linhas 390-411 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    clear(cyclic = this.#cyclic) {
        this.#cyclic = cyclic;
        this.#head = UNKNOWN;
        this.#tail = UNKNOWN;
        this.#cursor = UNKNOWN;
        this.#cursorIdx = 0;
        this.dataBus.free(this.values);
        this.idxBus.free(this.idxNext);
        this.idxBus.free(this.freeStack);
        this.idxBus.free(this.cursorStack);
        this.idxBus.free(this.cursorFreeStack);

        this.dataBus.gc();
        this.idxBus.gc();

        this.values = this.dataBus.alloc();
        this.idxNext = this.idxBus.alloc();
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
  - Dependências internas: `idxBus`, `cursorFreeStack`, `cursorStack`, `UNKNOWN`.

- **Operação**:
  Registra um novo cursor independente para travessia concorrente na lista. Verifica inicialmente se existem IDs de cursores desativados disponíveis para reaproveitamento em `cursorFreeStack`. Se houver, desempilha um ID e inicializa seu valor para `UNKNOWN` na pilha de cursores. Se não houver, reserva uma nova posição no topo de `cursorStack` (realocando-a caso necessário) e grava `UNKNOWN`.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `number`.
  - Significado: O identificador numérico (ID) do cursor criado.
  - Garantias: O ID retornado é um inteiro estritamente positivo (maior que 0).
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Alocador `idxBus` devidamente instanciado.

- **Pós-condições**:
  1. A pilha de cursores armazena o novo cursor com valor inicial `UNKNOWN`.

- **Efeitos Colaterais**:
  1. Inserção ou reciclagem na pilha `cursorStack`.

- **Comportamento e Transições de Estado**:
  1. Sem cursores livres → `cursorStack` cresce em 1 elemento → Novo ID retornado.
  2. Com cursores livres → `cursorFreeStack` desempilha um ID → ID reciclado retornado.

- **Invariantes Preservados**:
  1. O novo cursor criado sempre inicia apontando para o sentinela `UNKNOWN`.

- **Condições Impeditivas**:
  1. Falha de memória no alocador de índices.

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de erro de realocação.
  - Recuperação: Nenhuma.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `idxBus`: Para manipulação de pilhas.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1) amortizado.
  - Amortizada: O(1).

- **Observabilidade**:
  1. Retorno de um número inteiro identificador do cursor.

- **Casos-Limite**:
  1. Reutilização de IDs após invocações de `deleteCursor`.

- **Rastreabilidade**:
  - Requisito: Múltiplos ponteiros de leitura/escrita na mesma lista em memória contígua.
  - Decisão arquitetural: Gerenciamento de cursores via slots indexados com reciclagem LIFO.
  - Implementação: Linhas 421-432 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    createCursor() {
        if (this.idxBus.occupied(this.cursorFreeStack) > 0) {
            const cursor = this.idxBus.pop(this.cursorFreeStack);
            this.idxBus.set(this.cursorStack, cursor, UNKNOWN);
            return cursor;
        }

        const cursor = this.idxBus.occupied(this.cursorStack);
        if (cursor === this.idxBus.length(this.cursorStack)) this.idxBus.realloc(this.cursorStack);
        this.idxBus.push(this.cursorStack, UNKNOWN);
        return cursor;
    }
```

---

#### `deleteCursor(cursor)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Destruidor / Predicado.
  - Dependências internas: `idxBus`, `cursorStack`, `cursorFreeStack`, `#cursorIdx`, `#cursor`, `DISABLED`.

- **Operação**:
  Desativa e libera um cursor secundário da lista. Rejeita IDs não-inteiros, o cursor primário default (ID 0) ou índices fora do intervalo ocupado. Rejeita também cursores que já estejam marcados com a sentinela `DISABLED`. Marca o slot com `DISABLED`. Se o cursor sendo excluído for o cursor atualmente ativo (`#cursorIdx === cursor`), transfere imediatamente o contexto ativo de volta para o cursor padrão 0. Recicla o ID para `cursorFreeStack` ou executa `pop` caso seja o cursor no topo físico da pilha.

- **Parâmetros**:
  - `cursor` (`number`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser um número inteiro estritamente maior que 0 e menor que o comprimento de `cursorStack`.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` se o cursor foi excluído com sucesso; `false` se o identificador for inválido, for o cursor padrão (0) ou já estiver inativo.
  - Garantias: O cursor indicado não mais poderá ser ativado.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. `cursor` deve ser um identificador existente e ativo.

- **Pós-condições**:
  1. O slot correspondente em `cursorStack` recebe `DISABLED`.
  2. Se era o cursor ativo, `#cursorIdx` transita para `0`.

- **Efeitos Colaterais**:
  1. Inclusão do ID em `cursorFreeStack` ou pop em `cursorStack`.

- **Comportamento e Transições de Estado**:
  1. `cursor <= 0` ou inválido → Retorna `false`.
  2. `cursor === #cursorIdx` → Transfere foco para cursor 0 e desativa o cursor informado.

- **Invariantes Preservados**:
  1. O cursor padrão `0` nunca pode ser excluído.

- **Condições Impeditivas**:
  1. Tentativa de excluir o cursor 0.
  2. Fornecimento de ID inexistente ou desativado.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Booleano (`false`).
  - Recuperação: Não aplicável.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. Sentinela `DISABLED` (0xFFFFFFFE).

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1) amortizado.
  - Amortizada: O(1).

- **Observabilidade**:
  1. Tentativas futuras de usar `setCursor` com este ID retornarão `false`.

- **Casos-Limite**:
  1. Passar `0`: Rejeitado com retorno `false`.
  2. Excluir o cursor ativo no momento: `#cursorIdx` é redefinido para 0 de forma transparente.

- **Rastreabilidade**:
  - Requisito: Gestão de ciclo de vida de múltiplos cursores.
  - Decisão arquitetural: Proteção estrutural do cursor padrão `0` contra desalocação.
  - Implementação: Linhas 445-467 do código-fonte.
  - Testes: Não existem.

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
  - Natureza: Modificador / Predicado.
  - Dependências internas: `idxBus`, `cursorStack`, `#cursorIdx`, `#cursor`, `DISABLED`.

- **Operação**:
  Comuta o cursor ativo para o cursor apontado pelo ID informado. Valida a integridade do índice e rejeita referências a cursores desativados (`DISABLED`). Salva a posição interna do cursor em execução atualmente de volta no seu respectivo slot em `cursorStack` e carrega o estado persistido do novo cursor para a variável privada `#cursor`. Operações subsequentes dependentes de cursor atuarão sobre a nova posição carregada.

- **Parâmetros**:
  - `cursor` (`number`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser um inteiro maior ou igual a 0 e menor que o total ocupado em `cursorStack`.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` se a seleção foi completada com sucesso; `false` caso o ID seja inválido ou esteja desativado.
  - Garantias: O contexto ativo é chaveado de forma atômica.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. O cursor informado deve existir e estar ativo.

- **Pós-condições**:
  1. `#cursorIdx` passa a ser `cursor`.
  2. `#cursor` reflete a posição armazenada do cursor selecionado.
  3. O estado do cursor anterior é persistido em `cursorStack`.

- **Efeitos Colaterais**:
  1. Atualização no slot do antigo cursor ativo em `cursorStack`.

- **Comportamento e Transições de Estado**:
  1. Cursor válido → Salva estado do cursor antigo → Ativa novo cursor → Retorna `true`.
  2. Cursor inválido ou `DISABLED` → Estado inalterado → Retorna `false`.

- **Invariantes Preservados**:
  1. Apenas um cursor é considerado o cursor de execução ativo por vez.

- **Condições Impeditivas**:
  1. Cursor fora do intervalo ou marcado como `DISABLED`.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Booleano (`false`).
  - Recuperação: Não aplicável.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `cursorStack`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Alteração no resultado retornado por `this.current` de acordo com a posição do novo cursor.

- **Casos-Limite**:
  1. Ativar o mesmo cursor já ativo: persiste o valor corrente e o recarrega sem efeitos adversos.

- **Rastreabilidade**:
  - Requisito: Alternância de contexto de travessia na lista.
  - Decisão arquitetural: Armazenamento preguiçoso do cursor em memória privada e persistência na troca de contexto.
  - Implementação: Linhas 479-491 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    setCursor(cursor) {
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
  - Natureza: Fábrica / Modificador.
  - Dependências internas: `idxBus`, `cursorStack`, `#cursorIdx`, `#cursor`, `createCursor`, `DISABLED`.

- **Operação**:
  Duplica o posicionamento de um cursor existente em um novo cursor independente. Se o cursor solicitado for inválido ou estiver desativado, retorna `undefined`. Caso seja válido, resolve sua posição atual (obtendo da variável privada `#cursor` se for o cursor ativo, ou do slot em `cursorStack` caso inativo), aloca um novo cursor via `createCursor()` e grava a posição resolvida no novo slot criado.

- **Parâmetros**:
  - `cursor` (`number`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser um identificador de cursor ativo válido.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `number | undefined`.
  - Significado: O ID numérico do novo cursor criado apontando para a mesma posição do original, ou `undefined` se o cursor de origem for inválido.
  - Garantias: Modificações futuras no cursor clonado não afetam o original.
  - Ausência de retorno: Possível (retorna `undefined`).

- **Pré-condições**:
  1. O cursor de origem informado deve existir e estar ativo.

- **Pós-condições**:
  1. Um novo cursor é registrado com a mesma referência de nó do cursor clonado.

- **Efeitos Colaterais**:
  1. Alocação de novo identificador em `cursorStack`.

- **Comportamento e Transições de Estado**:
  1. Cursor de origem ativo → Lê de `#cursor` → Cria novo cursor com o mesmo nó.
  2. Cursor de origem inativo → Lê de `cursorStack` → Cria novo cursor com o mesmo nó.

- **Invariantes Preservados**:
  1. Independência mútua entre os cursores após a clonagem.

- **Condições Impeditivas**:
  1. Cursor de origem fora dos limites ou marcado como `DISABLED`.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não aplicável.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `createCursor`: Chamado internamente para alocar o novo ID.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1) amortizado.
  - Amortizada: O(1).

- **Observabilidade**:
  1. Obtenção de um novo ID válido com posição idêntica à do cursor de origem.

- **Casos-Limite**:
  1. Clonagem de cursor apontando para `UNKNOWN`: o novo cursor também apontará para `UNKNOWN`.

- **Rastreabilidade**:
  - Requisito: Criação de pontos de restauração e ramificação de navegação.
  - Decisão arquitetural: Consulta prioritária ao registrador privado `#cursor` para evitar necessidade de *flush* em memória.
  - Implementação: Linhas 503-513 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    cloneCursor(cursor) {
        const length = this.idxBus.occupied(this.cursorStack);
        if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return undefined;
        if (this.idxBus.get(this.cursorStack, cursor) === DISABLED) return undefined;

        const state = cursor === this.#cursorIdx ? this.#cursor : this.idxBus.get(this.cursorStack, cursor);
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
  - Natureza: Transformador.
  - Dependências internas: `encode`, `dataBus`, `idxBus`, `#cyclic`, `#head`, `#tail`, `#cursor`, `#cursorIdx`, `values`, `idxNext`, `freeStack`, `cursorStack`, `cursorFreeStack`.

- **Operação**:
  Serializa todo o estado estrutural e os blocos de dados da lista para o formato binário CBOR. Sincroniza previamente o cursor ativo no slot correspondente em `cursorStack`. Monta o payload contendo cabeçalho com identificador de formato (`LinkedList`), versão (`1`), flag cíclica, tipo de palavra de dados (`dataBus.wordType`), cabeça, cauda, cursores e os dumps binários dos descritores de blocos gerados por `dataBus.dump()` e `idxBus.dump()`. Se `options.cursors` for verdadeiro, serializa adicionalmente as pilhas de cursores.

- **Parâmetros**:
  - `options` (`{ cursors?: boolean }`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Objeto literal.
    - Valor padrão: `{ cursors: false }`.

- **Retorno**:
  - Tipo: `Uint8Array`.
  - Significado: Pacote binário CBOR contendo todos os dados e metadados da lista.
  - Garantias: Pacote compatível com o método estático `LinkedList.load`.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Instância válida com estruturas íntegras.

- **Pós-condições**:
  1. O estado do cursor ativo corrente é salvo em `cursorStack`.

- **Efeitos Colaterais**:
  1. Atualização do slot do cursor ativo em `cursorStack`.

- **Comportamento e Transições de Estado**:
  1. Invocação → Sincronização de cursores → Geração de buffer binário.

- **Invariantes Preservados**:
  1. Nenhum dado da lista é destruído ou modificado.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de falhas de codificação do `cbor-x`.
  - Recuperação: Não aplicável.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `cbor-x.encode`: Codificador binário CBOR.
  2. `Balloc.dump`: Extração binária dos blocos de dados.

- **Complexidade**:
  - Temporal: O(N) onde N é o volume de dados e índices ocupados.
  - Espacial: O(N) para o array de bytes resultante.
  - Amortizada: O(N).

- **Observabilidade**:
  1. Geração de um `Uint8Array` independente.

- **Casos-Limite**:
  1. Dump de lista vazia: serializa pacote consistente de tamanho reduzido com descritores vazios.

- **Rastreabilidade**:
  - Requisito: Persistência e mobilidade binária sem deserialização em JavaScript overhead.
  - Decisão arquitetural: Integração direta com `cbor-x` e descritores contíguos de `Balloc`.
  - Implementação: Linhas 525-548 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    dump(options = { cursors: false, }) {
        this.idxBus.set(this.cursorStack, this.#cursorIdx, this.#cursor);
        return encode({
            format: "LinkedList",
            version: 1,
            cyclic: this.#cyclic,
            type: this.dataBus.wordType,
            head: this.#head,
            tail: this.#tail,
            cursors: options.cursors,
            cursorIdx: options.cursors ? this.#cursorIdx : 0,
            cursor: this.#cursor,
            data: {
                values: this.dataBus.dump(this.values)
            },
            indexes: {
                idxNext: this.idxBus.dump(this.idxNext),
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

#### `static load(data, options = { cursors: false }, memory = undefined)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Fábrica / Adaptador.
  - Dependências internas: `LinkedList.#token`, `constructor`.

- **Operação**:
  Método de conveniência estático que desserializa um pacote binário gerado previamente por `dump()` e recria a respectiva instância da `LinkedList`. Delega a invocação internamente para o construtor sobrecarregado através do token de segurança privado `#token`.

- **Parâmetros**:
  - `data` (`Buffer | Uint8Array`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Fluxo binário CBOR válido de `LinkedList` versão 1.
    - Valor padrão: Nenhum.
  - `options` (`{ cursors?: boolean }`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Objeto literal.
    - Valor padrão: `{ cursors: false }`.
  - `memory` (`Balloc`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo / Indefinido.
    - Mutabilidade: Mutável.
    - Restrições: Instância externa compartilhada de alocador `Balloc`.
    - Valor padrão: `undefined`.

- **Retorno**:
  - Tipo: `LinkedList`.
  - Significado: Instância reconstruída e funcional da lista.
  - Garantias: Recomposição integral do estado persistido.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. `data` deve ser um pacote CBOR compatível com a versão 1 da biblioteca.

- **Pós-condições**:
  1. Nova instância criada em memória ativa com os dados recuperados.

- **Efeitos Colaterais**:
  1. Alocações em barramentos de memória do `Balloc`.

- **Comportamento e Transições de Estado**:
  1. Invocação estática → Criação de nova lista através de construtor protegido por `#token`.

- **Invariantes Preservados**:
  1. O token estático `#token` não vaza para fora do escopo léxico da classe.

- **Condições Impeditivas**:
  1. Pacote corrompido, formato incorreto ou versão diferente de 1.

- **Tratamento de Falhas**:
  - Mecanismo: Lançamento de `LinkedListDeserializationError`.
  - Recuperação: Tratar exceção na camada chamadora.
  - Estado após falha: Instanciação abortada.

- **Interações e Dependências**:
  1. `LinkedList.constructor`: Recebe `#token` como chave de autorização.

- **Complexidade**:
  - Temporal: O(N) onde N é o tamanho do pacote.
  - Espacial: O(N).
  - Amortizada: O(N).

- **Observabilidade**:
  1. Instância recém-criada idêntica à serializada.

- **Casos-Limite**:
  1. Incompatibilidade de versão: lança `LinkedListDeserializationError` com causa raiz `RangeError`.

- **Rastreabilidade**:
  - Requisito: Restauração estática de instâncias.
  - Decisão arquitetural: Encapsulamento de construtor polimórfico via método de fábrica estático.
  - Implementação: Linhas 560-562 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    static load(data, options = { cursors: false, }, memory) {
        return new LinkedList(LinkedList.#token, data, options, memory);
    }
```

### 1.3. Propriedades públicas

#### `get current()`

- **Identificação**:
  - Categoria: Consulta.
  - Visibilidade: Público.
  - Natureza: Consultivo.
  - Dependências internas: `#cursor`, `dataBus`, `values`, `UNKNOWN`.

- **Operação**:
  Obtém o valor armazenado no nó atualmente selecionado pelo cursor ativo da lista. Se o cursor estiver no estado desposicionado (`UNKNOWN`), retorna `undefined`. A leitura não altera a posição de nenhum cursor nem os limites da lista.

- **Parâmetros**:
  - Não aplicável (Getter).

- **Retorno**:
  - Tipo: `*`.
  - Significado: O valor do elemento ativo ou `undefined` caso não haja seleção válida.
  - Garantias: Leitura pura e imutável.
  - Ausência de retorno: Possível (retorna `undefined`).

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Nenhuma.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. `#cursor === UNKNOWN` → Retorna `undefined`.
  2. `#cursor !== UNKNOWN` → Retorna `dataBus.get(values, #cursor)`.

- **Invariantes Preservados**:
  1. Estado interno inalterado.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não aplicável.
  - Estado após falha: Inalterado.

- **Interações e Dependências**:
  1. `dataBus.get`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Valor contido no nó inspecionado.

- **Casos-Limite**:
  1. Acesso imediatamente após instanciação: retorna `undefined`.

- **Rastreabilidade**:
  - Requisito: Acesso ao nó referenciado pelo cursor.
  - Decisão arquitetural: Retorno de `undefined` para nós sentinela sem lançar exceções.
  - Implementação: Linhas 571-573 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    get current() {
        return this.#cursor === UNKNOWN ? undefined : this.dataBus.get(this.values, this.#cursor);
    }
```

---

#### `get head()`

- **Identificação**:
  - Categoria: Consulta.
  - Visibilidade: Público.
  - Natureza: Consultivo.
  - Dependências internas: `#head`, `dataBus`, `values`, `UNKNOWN`.

- **Operação**:
  Retorna o valor armazenado no primeiro elemento (`head`) da lista encadeada. Não altera nenhum cursor. Caso a lista esteja vazia (`#head === UNKNOWN`), retorna `undefined`.

- **Parâmetros**:
  - Não aplicável (Getter).

- **Retorno**:
  - Tipo: `*`.
  - Significado: O primeiro valor da lista, ou `undefined` se vazia.
  - Garantias: Operação puramente consultiva.
  - Ausência de retorno: Possível (retorna `undefined`).

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Nenhuma.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. `#head === UNKNOWN` → Retorna `undefined`.
  2. `#head !== UNKNOWN` → Retorna valor correspondente em `dataBus`.

- **Invariantes Preservados**:
  1. Inalterabilidade do estado estrutural.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não aplicável.
  - Estado após falha: Inalterado.

- **Interações e Dependências**:
  1. `dataBus.get`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Consulta ao primeiro elemento da lista.

- **Casos-Limite**:
  1. Lista vazia: retorna `undefined`.

- **Rastreabilidade**:
  - Requisito: Acesso em tempo constante à cabeça da lista.
  - Decisão arquitetural: Manutenção contínua do índice privado `#head`.
  - Implementação: Linhas 582-584 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    get head() {
        return this.#head === UNKNOWN ? undefined : this.dataBus.get(this.values, this.#head);
    }
```

---

#### `get tail()`

- **Identificação**:
  - Categoria: Consulta.
  - Visibilidade: Público.
  - Natureza: Consultivo.
  - Dependências internas: `#tail`, `dataBus`, `values`, `UNKNOWN`.

- **Operação**:
  Retorna o valor armazenado no último elemento (`tail`) da lista encadeada. Não altera nenhum cursor. Caso a lista esteja vazia (`#tail === UNKNOWN`), retorna `undefined`.

- **Parâmetros**:
  - Não aplicável (Getter).

- **Retorno**:
  - Tipo: `*`.
  - Significado: O último valor contido na lista, ou `undefined` se vazia.
  - Garantias: Operação puramente consultiva.
  - Ausência de retorno: Possível (retorna `undefined`).

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Nenhuma.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. `#tail === UNKNOWN` → Retorna `undefined`.
  2. `#tail !== UNKNOWN` → Retorna valor correspondente em `dataBus`.

- **Invariantes Preservados**:
  1. Inalterabilidade do estado estrutural.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não aplicável.
  - Estado após falha: Inalterado.

- **Interações e Dependências**:
  1. `dataBus.get`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Consulta direta ao elemento da cauda da lista.

- **Casos-Limite**:
  1. Lista vazia: retorna `undefined`.

- **Rastreabilidade**:
  - Requisito: Acesso em tempo constante à cauda da lista.
  - Decisão arquitetural: Rastreamento direto do índice `#tail` atualizado em cada inserção.
  - Implementação: Linhas 593-595 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    get tail() {
        return this.#tail === UNKNOWN ? undefined : this.dataBus.get(this.values, this.#tail);
    }
```

---

#### `get isCyclic()`

- **Identificação**:
  - Categoria: Consulta.
  - Visibilidade: Público.
  - Natureza: Predicado.
  - Dependências internas: `#cyclic`.

- **Operação**:
  Retorna a propriedade booleana indicando se a lista está configurada para travessia cíclica ao atingir o fim.

- **Parâmetros**:
  - Não aplicável (Getter).

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` caso a navegação retorne para a cabeça após atingir a cauda; `false` se for linear.
  - Garantias: Retorno estritamente booleano.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Nenhuma.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. Consulta direta do atributo booleano privado `#cyclic`.

- **Invariantes Preservados**:
  1. Inalterabilidade do estado.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Não aplicável.
  - Recuperação: Não aplicável.
  - Estado após falha: Inalterado.

- **Interações e Dependências**:
  1. Campo `#cyclic`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Verificação do modo operacional da lista.

- **Casos-Limite**:
  1. Nenum.

- **Rastreabilidade**:
  - Requisito: Consulta de política de navegação.
  - Decisão arquitetural: Exposição de flag de configuração como propriedade somente-leitura.
  - Implementação: Linhas 602-604 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    get isCyclic() {
        return this.#cyclic;
    }
```

---

#### `get length()`

- **Identificação**:
  - Categoria: Consulta.
  - Visibilidade: Público.
  - Natureza: Consultivo.
  - Dependências internas: `idxBus`, `idxNext`, `freeStack`.

- **Operação**:
  Calcula a quantidade lógica de nós ativos presentes na lista encadeada. É obtido subtraindo a quantidade de posições na pilha de reutilização (`freeStack`) do total de slots já alocados em `idxNext`.

- **Parâmetros**:
  - Não aplicável (Getter).

- **Retorno**:
  - Tipo: `number`.
  - Significado: O total de elementos ativos contidos na lista.
  - Garantias: Retorno de inteiro não-negativo (>= 0).
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Nenhuma.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. Consulta e cálculo aritmético direto sem mutação.

- **Invariantes Preservados**:
  1. `length` é sempre proporcional à quantidade de inserções menos exclusões ativas.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Não aplicável.
  - Recuperação: Não aplicável.
  - Estado após falha: Inalterado.

- **Interações e Dependências**:
  1. `idxBus.occupied`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Inspeção imediata do tamanho lógico da coleção.

- **Casos-Limite**:
  1. Lista vazia: retorna 0.

- **Rastreabilidade**:
  - Requisito: Aferição de cardinalidade em tempo O(1).
  - Decisão arquitetural: Subtração da contagem de reciclados da contagem física para evitar contador manual redundante.
  - Implementação: Linhas 613-615 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    get length() {
        return this.idxBus.occupied(this.idxNext) - this.idxBus.occupied(this.freeStack);
    }
```

## 2. `LinkedListFactory`

- **Descrição da atividade fim e arquitetura da classe**:
  A classe `LinkedListFactory` atua como uma fábrica (*Factory Pattern*) especializada na instanciação e restauração de listas encadeadas `LinkedList` que compartilham um barramento de memória `Balloc` comum. Essa arquitetura viabiliza alta densidade de dados, retenção de memória contígua e otimização de cache, permitindo que múltiplas listas encadeadas sejam alocadas sobre o mesmo *pool* de memória física gerenciada.

### 2.1. Constructor

#### `constructor(memSize = 128, bucketSize = "32u", metadataSize = 64)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Construtor.
  - Dependências internas: `memory`, `Balloc`.

- **Operação**:
  Instancia a fábrica criando uma instância dedicada de `Balloc` com a capacidade de memória, tipo de bucket e metadados informados, armazenando-a na propriedade pública `memory`.

- **Parâmetros**:
  - `memSize` (`number`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Tamanho inicial em bytes.
    - Valor padrão: `128`.
  - `bucketSize` (`string`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Tipo de bucket primitivo suportado pelo `Balloc`.
    - Valor padrão: `"32u"`.
  - `metadataSize` (`number`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Tamanho de metadados em bytes.
    - Valor padrão: `64`.

- **Retorno**:
  - Tipo: `LinkedListFactory`.
  - Significado: Instância da fábrica.
  - Garantias: Campo `memory` pronto para alocações compartilhadas.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Propriedade `this.memory` inicializada com instância de `Balloc`.

- **Efeitos Colaterais**:
  1. Alocação de memória no alocador do sistema.

- **Comportamento e Transições de Estado**:
  1. [Inexistente] → Instanciação → Fábrica operacional.

- **Invariantes Preservados**:
  1. `this.memory` permanece como referência para as listas filhas.

- **Condições Impeditivas**:
  1. Falha de alocação de `Balloc`.

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de erro do construtor de `Balloc`.
  - Recuperação: Não aplicável.
  - Estado após falha: Não instanciado.

- **Interações e Dependências**:
  1. `Balloc`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Campo `this.memory` público acessível.

- **Casos-Limite**:
  1. Valores omitidos: usa defaults 128 bytes, bucket `"32u"` e metadata 64 bytes.

- **Rastreabilidade**:
  - Requisito: Agrupamento de listas sobre memória contígua compartilhada.
  - Decisão arquitetural: Gerenciamento centralizado de barramento em propriedade pública `memory`.
  - Implementação: Linhas 627-629 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    constructor(memSize = 128, bucketSize = "32u", metadataSize = 64) {
        this.memory = new Balloc(memSize, bucketSize, metadataSize);
    }
```

### 2.2. Métodos públicos

#### `createLinkedList(cyclic = false)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Fábrica.
  - Dependências internas: `LinkedList`, `memory`.

- **Operação**:
  Cria uma nova instância de `LinkedList` configurada para usar a instância compartilhada `this.memory` como barramento de valores (`dataBus`).

- **Parâmetros**:
  - `cyclic` (`boolean`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Tipo booleano indicando modo cíclico.
    - Valor padrão: `false`.

- **Retorno**:
  - Tipo: `LinkedList`.
  - Significado: Nova instância de lista encadeada vinculada ao alocador da fábrica.
  - Garantias: Alocação do bloco `values` realizada dentro de `this.memory`.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. `this.memory` ativo.

- **Pós-condições**:
  1. Nova lista instanciada.

- **Efeitos Colaterais**:
  1. Alocação de blocos no barramento `this.memory`.

- **Comportamento e Transições de Estado**:
  1. Invocação → Retorna lista com `dataBus === this.memory`.

- **Invariantes Preservados**:
  1. As listas geradas compartilham o ciclo de vida do heap do `this.memory`.

- **Condições Impeditivas**:
  1. Exaustão de memória no alocador `this.memory`.

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de erro de `LinkedList` ou `Balloc`.
  - Recuperação: Não aplicável.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `LinkedList.constructor`: Recebe `this.memory` no quinto argumento.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Obtenção de nova lista encadeada funcional.

- **Casos-Limite**:
  1. Parâmetro omitido: lista criada com `cyclic = false`.

- **Rastreabilidade**:
  - Requisito: Instanciação simplificada de listas agregadas.
  - Decisão arquitetural: Fornecimento de parâmetros nulos intermediários para posicionar `this.memory` no quinto parâmetro posicional do construtor.
  - Implementação: Linhas 637-639 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    createLinkedList(cyclic = false) {
        return new LinkedList(cyclic, null, null, null, this.memory);
    }
```

---

#### `loadLinkedList(data, options = { cursors: false })`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Fábrica / Adaptador.
  - Dependências internas: `LinkedList.load`, `memory`.

- **Operação**:
  Restaura uma instância de `LinkedList` a partir de um pacote binário serializado, redirecionando o barramento de dados para ser acomodado no `this.memory` compartilhado da fábrica.

- **Parâmetros**:
  - `data` (`Buffer | Uint8Array`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Pacote binário CBOR válido gerado por `dump()`.
    - Valor padrão: Nenhum.
  - `options` (`{ cursors?: boolean }`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Opções de restauração.
    - Valor padrão: `{ cursors: false }`.

- **Retorno**:
  - Tipo: `LinkedList`.
  - Significado: Instância restaurada de `LinkedList` acoplada à memória da fábrica.
  - Garantias: Estrutura idêntica à serializada.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Dados válidos e compatíveis com a versão 1.

- **Pós-condições**:
  1. Instância de `LinkedList` recriada com sucesso.

- **Efeitos Colaterais**:
  1. Alocação de blocos no alocador `this.memory`.

- **Comportamento e Transições de Estado**:
  1. Buffer CBOR → `LinkedList.load(data, options, this.memory)` → Lista reconstituída.

- **Invariantes Preservados**:
  1. `this.memory` acomoda os valores restaurados.

- **Condições Impeditivas**:
  1. Pacote binário corrompido ou versão divergente de 1.

- **Tratamento de Falhas**:
  - Mecanismo: Lançamento de `LinkedListDeserializationError`.
  - Recuperação: Não existe na fábrica.
  - Estado após falha: Abortado.

- **Interações e Dependências**:
  1. `LinkedList.load`: Invocado com injeção de `this.memory`.

- **Complexidade**:
  - Temporal: O(N) onde N é o tamanho do pacote.
  - Espacial: O(N).
  - Amortizada: O(N).

- **Observabilidade**:
  1. Instância funcional retornada.

- **Casos-Limite**:
  1. Desserialização com cursores habilitados ou desabilitados.

- **Rastreabilidade**:
  - Requisito: Desserialização de listas em pools de memória compartilhada.
  - Decisão arquitetural: Encaminhamento de `this.memory` para `LinkedList.load`.
  - Implementação: Linhas 649-651 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    loadLinkedList(data, options = { cursors: false, }) {
        return LinkedList.load(data, options, this.memory);
    }
```

### 2.3. Propriedades públicas

#### `memory`

- **Identificação**:
  - Categoria: Consulta.
  - Visibilidade: Público.
  - Natureza: Consultivo / Mutável.
  - Dependências internas: `Balloc`.

- **Operação**:
  Instância compartilhada de `Balloc` mantida pela fábrica, utilizada por todas as listas instanciadas através dela para alojar os buffers de dados.

- **Parâmetros**:
  - Não aplicável (Campo de instância).

- **Retorno**:
  - Tipo: `Balloc`.
  - Significado: O objeto alocador de memória compartilhado.
  - Garantias: Instância funcional de `Balloc`.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Fábrica inicializada.

- **Pós-condições**:
  1. Nenhuma.

- **Efeitos Colaterais**:
  1. Nenhum na leitura.

- **Comportamento e Transições de Estado**:
  1. Campo acessado diretamente no objeto.

- **Invariantes Preservados**:
  1. Aponta para uma instância válida de `Balloc`.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Não aplicável.
  - Recuperação: Não aplicável.
  - Estado após falha: Inalterado.

- **Interações e Dependências**:
  1. `Balloc`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Acesso direto ao barramento compartilhado.

- **Casos-Limite**:
  1. Nenhum.

- **Rastreabilidade**:
  - Requisito: Exposição do barramento compartilhado para inspeção ou expansão manual.
  - Decisão arquitetural: Propriedade pública direta atribuída no construtor.
  - Implementação: Linha 628 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
    constructor(memSize = 128, bucketSize = "32u", metadataSize = 64) {
        this.memory = new Balloc(memSize, bucketSize, metadataSize);
    }
```

## 3. `LinkedListDeserializationError`

- **Descrição da atividade fim e arquitetura da classe**:
  Subclasse de `Error` que especializa falhas ocorridas especificamente durante os procedimentos de decodificação binária, validação de cabeçalho, versão ou recomposição estrutural na desserialização de instâncias de `LinkedList`.

### 3.1. Constructor

#### `constructor(message, options)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Construtor.
  - Dependências internas: `Error`.

- **Operação**:
  Instancia um novo objeto de erro contendo a mensagem descritiva da falha e opções adicionais padrão da plataforma (como a propriedade `cause` para rastreamento da exceção causadora raiz).

- **Parâmetros**:
  - `message` (`string`):
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Descrição do erro.
    - Valor padrão: Nenhum.
  - `options` (`ErrorOptions`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo / Indefinido.
    - Mutabilidade: Imutável.
    - Restrições: Objeto contendo opcionalmente `{ cause: Error }`.
    - Valor padrão: `undefined`.

- **Retorno**:
  - Tipo: `LinkedListDeserializationError`.
  - Significado: Instância do erro tipado.
  - Garantias: Conexão com cadeia prototípica de `Error`.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Objeto de erro instanciado com mensagem e pilha de rastreamento configuradas.

- **Efeitos Colaterais**:
  1. Captura de stack trace pelo motor JavaScript.

- **Comportamento e Transições de Estado**:
  1. Invocação → Criação de instância derivada de `Error`.

- **Invariantes Preservados**:
  1. Herança estrita de `Error`.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Não aplicável.
  - Recuperação: Não aplicável.
  - Estado após falha: Não aplicável.

- **Interações e Dependências**:
  1. `super(message, options)`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Observabilidade**:
  1. Instância capturável via cláusula `catch (e) { if (e instanceof LinkedListDeserializationError) ... }`.

- **Casos-Limite**:
  1. Omissão de `options`: inicializa erro sem a propriedade `cause`.

- **Rastreabilidade**:
  - Requisito: Discriminação precisa de erros estruturais de desserialização.
  - Decisão arquitetural: Especialização padrão de `Error` com suporte a `cause`.
  - Implementação: Linhas 670-672 do código-fonte.
  - Testes: Não existem.

- **Código Fonte**:
```javascript
  constructor(message, options) {
    super(message, options);
  }
```

## Apêndice

### A. Contratos relevantes para os testes

1. **Inicialização Limpa**:
   - Ao instanciar `new LinkedList()`, as propriedades `head`, `tail`, `current` devem retornar `undefined`, e `length` deve ser `0`.
   - O cursor primário (ID 0) deve estar registrado no barramento de índices com o valor sentinela `UNKNOWN`.
2. **Validação de Tipagem do Construtor**:
   - Passar valores que não sejam `boolean`, `null` ou `undefined` no primeiro argumento público deve lançar `TypeError`.
3. **Comportamento em Lista Vazia**:
   - `next()` deve retornar `false`.
   - `peek()` deve retornar `undefined`.
   - `delete()` deve retornar `undefined`.
   - `deleteFirst()` deve retornar `undefined`.
   - `set(val)` deve retornar `false`.
4. **Encadeamento de Nós (`insert` e `insertFirst`)**:
   - `insert` em lista vazia deve atualizar tanto `head` quanto `tail` para o mesmo nó.
   - Inserções subsequentes com `insert` devem mover `tail` mantendo `head` inalterado.
   - `insertFirst` deve atualizar `head` imediatamente, preservando `tail`.
5. **Navegação com Cursor (`next`, `reset`, `peek`, `current`)**:
   - Primeira chamada a `next()` deve posicionar o cursor em `head`.
   - Ao atingir a cauda em listas lineares, `next()` deve retornar `false` e manter o cursor na cauda.
   - Ao atingir a cauda em listas cíclicas (`isCyclic === true`), `next()` deve retornar `true` e mover o cursor para `head`.
   - `reset()` deve reposicionar o cursor ativo para `UNKNOWN`, fazendo com que `current` retorne `undefined`.
6. **Exclusão e Reciclagem (`delete` e `deleteFirst`)**:
   - `delete()` remove o sucessor imediato do cursor ativo e deve retornar seu valor.
   - `delete()` em cursor na cauda ou desposicionado deve retornar `undefined` sem alterar a lista.
   - Se o nó excluído for referenciado por outros cursores, `#updateCursors` deve remapeá-los para o sucessor do nó excluído (ou para a cabeça, se cíclico e na cauda).
   - Índices removidos que não sejam o topo físico devem entrar na pilha `freeStack` e ser reciclados nas próximas inserções.
7. **Múltiplos Cursores (`createCursor`, `deleteCursor`, `setCursor`, `cloneCursor`)**:
   - O cursor padrão 0 nunca pode ser excluído (`deleteCursor(0)` deve retornar `false`).
   - Tentar selecionar ou clonar cursor inexistente ou marcado como `DISABLED` deve falhar (`false` / `undefined`).
   - Ao deletar o cursor atualmente ativo, o foco deve retornar automaticamente para o cursor 0.
   - `cloneCursor` deve duplicar a posição do cursor original sem vincular seu movimento futuro.
8. **Serialização e Desserialização (`dump` e `load`)**:
   - Um ciclo `dump()` seguido de `LinkedList.load()` deve restaurar a lista com tamanho, nós e valores idênticos.
   - Se `options.cursors === false`, os cursores secundários não devem ser restaurados e o cursor padrão deve iniciar em `UNKNOWN`.
   - Se `options.cursors === true`, todos os cursores e o cursor ativo no momento do dump devem ser recuperados com fidelidade.
   - Dump com formato adulterado ou versão diferente de 1 deve lançar `LinkedListDeserializationError`.
9. **Esvaziamento Total (`clear`)**:
   - `clear()` deve desalocar todos os blocos, invocar o coletor de lixo do alocador `Balloc` e resetar `length` para 0 e limites para `UNKNOWN`.

### B. Ambiguidades e inconsistências

1. **Assinatura Operacional do Construtor vs JSDoc**:
   - No JSDoc da sobrecarga pública, o parâmetro `cyclic` possui valor padrão declarado como `[cyclic=false]`. No entanto, no corpo da função `constructor(arg1, arg2, arg3, arg4, arg5)`, não há atribuição de parâmetros default na declaração dos argumentos. A resolução ocorre em tempo de execução via `this.#cyclic = arg1 ?? false;`.
   - Na invocação de `LinkedListFactory.createLinkedList(cyclic = false)`, é feito `new LinkedList(cyclic, null, null, null, this.memory)`. Note que são passados valores `null` literais para `arg2`, `arg3` e `arg4`. No construtor de `LinkedList`, `arg2 ?? 128`, `arg3 ?? "32u"` e `arg4 ?? 64` tratam `null` corretamente via operador de coalescência nula, porém a documentação dos parâmetros no JSDoc não destaca formalmente que `null` é utilizado como preenchimento de posição de argumento.
2. **Erros Tipográficos nas Mensagens de Exceção**:
   - Na linha 46: `Não é possivel ler a estrutura. Esperada LinkedList, rebecida v${pack.format??"null"}.` (palavra *rebecida* em vez de *recebida*).
   - Na linha 47: `Versão de dump inválido. Esperada v1, rebecida v${pack.version??"null"}.` (palavra *rebecida* em vez de *recebida*).
3. **Tratamento de Redirecionamento Cíclico no `#updateCursors`**:
   - No método `delete()`, o método `#updateCursors` é chamado como: `#updateCursors(idx, this.#cyclic && next === this.#tail ? this.#head : next);`. Contudo, quando o nó sucessor `next` é a cauda, em uma lista cíclica ele não necessariamente deveria redirecionar para `#head` a menos que o próprio `next` tenha sido ultrapassado. O código faz a verificação direta sem diferenciar se o cursor estava navegando além da cauda.
4. **Comparação Frouxa na Validação de Lista Vazia em `next()`**:
   - Na linha 316: `if (this.#tail === this.#head && this.#head == UNKNOWN) return false;`. Utiliza-se igualdade frouxa `== UNKNOWN` em vez de igualdade estrita `=== UNKNOWN`, divergindo das demais checagens do código que utilizam `===`.

### C. Artefatos não documentados

1. **Constantes Sentinelas Privadas de Módulo (`UNKNOWN` e `DISABLED`)**:
   - `const UNKNOWN = 0xFFFFFFFF >>> 0;` (4294967295)
   - `const DISABLED = 0xFFFFFFFE >>> 0;` (4294967294)
   - *Motivação para não inclusão como entidades públicas*: São identificadores com visibilidade restrita ao módulo e não exportados pela interface de exportação ES Module (`export`). Seus significados e impactos foram documentados exaustivamente como parte do estado interno dos métodos e propriedades das classes que os consom.
2. **Métodos Privados da Classe `LinkedList` (`#recycleNode`, `#allocateNode`, `#updateCursors`)**:
   - *Motivação para não inclusão em seções dedicadas de métodos públicos*: Possuem visibilidade estritamente privada (`#`) da linguagem ECMAScript, inacessíveis fora do corpo da classe `LinkedList`. Seus comportamentos, efeitos colaterais e participações na transição de estado foram integralmente descritos dentro da documentação dos métodos públicos que os utilizam (`insert`, `insertFirst`, `delete`, `deleteFirst`, `constructor`).