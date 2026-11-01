## 1. `HashedLinkedList`

- **Descrição da atividade fim e arquitetura da classe**:
  A classe `HashedLinkedList` implementa uma lista encadeada simples com indexação híbrida que desacopla a topologia da lista e o endereçamento de nós do armazenamento dos dados úteis. A conectividade estrutural (ponteiros de encadeamento `idxNext`), as pilhas de reciclagem de identificadores de nós (`freeStack`), o gerenciamento de cursores múltiplos (`cursorStack`) e a reciclagem de identificadores de cursores (`cursorFreeStack`) são alocados diretamente em estruturas de baixa sobrecarga gerenciadas por uma instância de `Balloc` (usando palavras `32u`). Os valores associados a cada nó são mantidos em uma tabela hash JavaScript plana sem protótipo (`Object.create(null)`), referenciados pelos mesmos índices numéricos alocados no `Balloc`. O design permite travessia linear ou circular (`cyclic`), múltiplos cursores de navegação independentes com preservação de estado, serialização/desserialização binária compacta via biblioteca `cbor-x`, e suporte a coexistência multiescritura/multilista dentro de um mesmo barramento de memória compartilhado.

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
Object
├── Error
│   └── HashedLinkedListDeserializationError
├── HashedLinkedListFactory
└── HashedLinkedList
    ├── Métodos Públicos
    │   ├── insert(value)
    │   ├── insertFirst(value)
    │   ├── set(value)
    │   ├── delete()
    │   ├── deleteFirst()
    │   ├── next()
    │   ├── peek()
    │   ├── reset()
    │   ├── clear(cyclic)
    │   ├── createCursor()
    │   ├── deleteCursor(cursor)
    │   ├── setCursor(cursor)
    │   ├── cloneCursor(cursor)
    │   ├── dump(options)
    │   └── static load(arg1, arg2, arg3, arg4)
    └── Propriedades Públicas (Getters)
        ├── current
        ├── head
        ├── tail
        ├── isCyclic
        └── length
```

### 1.1. Constructors

#### `constructor(cyclic = false)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Construtor.
  - Dependências internas: `Balloc`, `Object.create(null)`.

- **Operação**:
  Instancia de forma autônoma uma nova lista encadeada alocando seu próprio barramento de memória `Balloc` com 128 bytes iniciais, tipo de palavra `32u` e 64 bytes de metadados. Inicializa as alocações internas (`idxNext`, `freeStack`, `cursorStack`, `cursorFreeStack`), registra o cursor padrão na posição zero com valor `UNKNOWN` e define a topologia cíclica conforme o parâmetro fornecido.

- **Parâmetros**:
  - `cyclic` (`boolean`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo (interpreta como falso).
    - Mutabilidade: Imutável.
    - Restrições: Deve ser do tipo `boolean`, `null` ou `undefined`.
    - Valor padrão: `false`.

- **Retorno**:
  - Tipo: `HashedLinkedList`.
  - Significado: Nova instância de lista encadeada operando em memória independente.
  - Garantias: Instância limpa com `head`, `tail` e `cursor` inicializados em `UNKNOWN`, tamanho zero e cursor padrão alocado.
  - Ausência de retorno: Não Aplicável.

- **Pré-condições**:
  1. `arg1` deve ser `boolean`, `null` ou `undefined`.

- **Pós-condições**:
  1. Nova instância criada contendo 4 blocos alocados no `dataBus`.
  2. `cursorStack` contém exatamente uma entrada inicial (`UNKNOWN`).

- **Efeitos Colaterais**:
  1. Aloca memória no heap via nova instância de `Balloc`.

- **Comportamento e Transições de Estado**:
  1. `[NÃO INSTANCIADO]` → `new HashedLinkedList(cyclic)` → `[LISTA VAZIA, HEAD=UNKNOWN, TAIL=UNKNOWN, CURSOR=UNKNOWN]`.

- **Invariantes Preservados**:
  1. `length === 0`.
  2. `#cursorIdx === 0`.

- **Condições Impeditivas**:
  1. Passagem de `arg1` com tipo diferente de `boolean`, `null`, `undefined` ou tokens internos válidos.

- **Tratamento de Falhas**:
  - Mecanismo: Exceção (`TypeError`).
  - Recuperação: Corrigir o argumento de invocação para um booleano ou omiti-lo.
  - Estado após falha: Instância não construída.

- **Interações e Dependências**:
  1. `new Balloc(128, '32u', 64)`: Criação do subsistema de memória.
  2. `dataBus.alloc()`: Reserva dos blocos estruturais.
  3. `dataBus.push()`: Inicialização do cursor inicial.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Objeto instanciado com `length === 0`, `isCyclic === Boolean(cyclic)`.

- **Casos-Limite**:
  1. Chamada sem argumentos: Configura modo não cíclico por padrão (`cyclic = false`).
  2. Chamada com `null` ou `undefined`: Avaliado como `false` via operador de coalescência nula (`??`).

- **Rastreabilidade**:
  - Requisito: Inicialização de estrutura autônoma.
  - Decisão arquitetural: Alocação primária isolada em `32u`.
  - Implementação: `constructor(arg1, arg2, arg3, arg4)` caminho else final.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
constructor(arg1, arg2, arg3, arg4) {
    if (arg1 === HashedLinkedList.#token) {
        // ...
    } else if (arg1 === _factoryToken) {
        // ...
    } else if (arg1 === _loadToken) {
        // ...
    } else {
        if (arg1 !== null && arg1 !== undefined && typeof arg1 !== "boolean") {
            throw new TypeError("O argumento deve ser boolean, null ou undefined.");
        }
        this.dataBus = new Balloc(128, "32u", 64);
        this.hashTable = Object.create(null);
        this.#cyclic = arg1 ?? false;
        this.idxNext = this.dataBus.alloc();
        this.freeStack = this.dataBus.alloc();
        this.cursorStack = this.dataBus.alloc();
        this.cursorFreeStack = this.dataBus.alloc();
        this.dataBus.push(this.cursorStack, UNKNOWN);
    }
}
```

---

#### `constructor(factoryToken, cyclic, sharedMemory)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Interno.
  - Natureza: Fábrica / Adaptador.
  - Dependências internas: `_factoryToken`, `Balloc`.

- **Operação**:
  Constrói uma lista encadeada acoplada a um barramento de memória `Balloc` externo compartilhado (fornecido por uma fábrica). Inicializa as estruturas estruturais diretamente no espaço de endereçamento da fábrica sem alocar novo `Balloc`.

- **Parâmetros**:
  - `factoryToken` (`symbol`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser exatamente o símbolo interno `_factoryToken`.
    - Valor padrão: Nenhum.
  - `cyclic` (`boolean`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhum.
    - Valor padrão: `false`.
  - `sharedMemory` (`Balloc`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Mutável.
    - Restrições: Instância ativa de `Balloc`.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `HashedLinkedList`.
  - Significado: Instância vinculada à memória compartilhada.
  - Garantias: Blocos alocados dentro do espaço do `sharedMemory` informado.
  - Ausência de retorno: Não Aplicável.

- **Pré-condições**:
  1. `arg1 === _factoryToken`.

- **Pós-condições**:
  1. `this.dataBus` referencia `sharedMemory`.

- **Efeitos Colaterais**:
  1. Realiza 4 alocações e 1 push no `sharedMemory`.

- **Comportamento e Transições de Estado**:
  1. `[MEMÓRIA COMPARTILHADA]` → `new HashedLinkedList(_factoryToken, cyclic, sharedMemory)` → `[LISTA ACOPLADA À FÁBRICA]`.

- **Invariantes Preservados**:
  1. `this.dataBus === sharedMemory`.

- **Condições Impeditivas**:
  1. Token incompatível.

- **Tratamento de Falhas**:
  - Mecanismo: Falha de propagação se `sharedMemory` for inválido.
  - Recuperação: Não Existe.
  - Estado após falha: Indeterminado.

- **Interações e Dependências**:
  1. Invocado por `HashedLinkedListFactory.prototype.createHashedLinkedList`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Consumo de descritores de blocos no `sharedMemory`.

- **Casos-Limite**:
  1. `cyclic` indefinido assume `false` via `??`.

- **Rastreabilidade**:
  - Requisito: Compartilhamento de arena de alocação.
  - Decisão arquitetural: Centralização de memória via Factory.
  - Implementação: `constructor(arg1, arg2, arg3, arg4)` bloco `arg1 === _factoryToken`.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
else if (arg1 === _factoryToken) {
    this.dataBus = arg3;
    this.hashTable = Object.create(null);
    this.#cyclic = arg2 ?? false;
    this.idxNext = this.dataBus.alloc();
    this.freeStack = this.dataBus.alloc();
    this.cursorStack = this.dataBus.alloc();
    this.cursorFreeStack = this.dataBus.alloc();
    this.dataBus.push(this.cursorStack, UNKNOWN);
}
```

---

#### `constructor(restoreToken, serializedData, options)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Interno.
  - Natureza: Transformador / Construtor.
  - Dependências internas: `HashedLinkedList.#token`, `decode`, `Balloc`.

- **Operação**:
  Reconstrói autonomamente a instância a partir de um buffer CBOR codificado por `dump()`. Valida o formato e versão do pacote, recria as tabelas de valores, aloca nova instância de `Balloc` e restaura as estruturas de conectividade e pilhas. Opcionalmente restaura o estado de cursores adicionais se configurado.

- **Parâmetros**:
  - `restoreToken` (`symbol`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve coincidir com o campo estático privado `HashedLinkedList.#token`.
    - Valor padrão: Nenhum.
  - `serializedData` (`Buffer|Uint8Array`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Pacote CBOR válido gerado por `dump()`.
    - Valor padrão: Nenhum.
  - `options` (`{cursors?: boolean}`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Objeto de opções.
    - Valor padrão: `{ cursors: false }`.

- **Retorno**:
  - Tipo: `HashedLinkedList`.
  - Significado: Instância completamente reconstituída.
  - Garantias: Restauração estrita dos nós, ponteiros e valores serializados.
  - Ausência de retorno: Não Aplicável.

- **Pré-condições**:
  1. Pacote CBOR decodificável com campos `format === "HashedLinkedList"` e `version === 1`.

- **Pós-condições**:
  1. A lista assume exatamente a topologia gravada no pacote.

- **Efeitos Colaterais**:
  1. Instanciação de novo `Balloc` e carga das sequências brutas via `dataBus.load()`.

- **Comportamento e Transições de Estado**:
  1. `[BUFFER SERIALIZADO]` → `new HashedLinkedList(#token, ...)` → `[LISTA RECONSTITUÍDA]`.

- **Invariantes Preservados**:
  1. Conexões de `idxNext` idênticas às originais gravadas.

- **Condições Impeditivas**:
  1. Formato diferente de `"HashedLinkedList"`.
  2. Versão diferente de `1`.
  3. Corrupção binária CBOR.

- **Tratamento de Falhas**:
  - Mecanismo: Exceção (`HashedLinkedListDeserializationError`).
  - Recuperação: Capturar erro e verificar integridade e origem do buffer.
  - Estado após falha: Operação abortada sem geração de objeto válido.

- **Interações e Dependências**:
  1. `decode(arg2)`: Decodificação CBOR.
  2. `dataBus.load()`: Despejo dos buffers nos blocos alocados.

- **Complexidade**:
  - Temporal: O(n) proporcional ao volume de dados deserializados.
  - Espacial: O(n).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Objeto recuperado com mesmos valores de `length`, `head`, `tail` e `isCyclic`.

- **Casos-Limite**:
  1. `cursors` ausente no dump ou na opção resulta em redefinição do cursor para desposicionado (`UNKNOWN`).

- **Rastreabilidade**:
  - Requisito: Restauração independente de snapshots.
  - Decisão arquitetural: Uso de CBOR e carregamento direto por `dataBus.load()`.
  - Implementação: `constructor(arg1, arg2, arg3, arg4)` bloco `arg1 === HashedLinkedList.#token`.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
if (arg1 === HashedLinkedList.#token) {
    try {
        const pack = decode(arg2);
        if (pack.format !== "HashedLinkedList") throw new TypeError(`Não é possivel ler a estrutura. Esperada HashedLinkedList, rebecida v${pack.format??"null"}.`);
        if (pack.version !== 1) throw new RangeError(`Versão de dump inválido. Esperada v1, rebecida v${pack.version??"null"}.`);

        this.#cyclic = pack.cyclic;
        this.#head = pack.head;
        this.#tail = pack.tail;

        const cursors = !pack.cursors ? false : arg3?.cursors ?? false;

        this.#cursor = cursors ? pack.cursor : UNKNOWN;
        this.#cursorIdx = cursors ? pack.cursorIdx : 0;

        this.dataBus = new Balloc(128, "32u", 64);
        this.hashTable = pack.data.values;

        this.idxNext = this.dataBus.load(pack.indexes.idxNext);
        this.freeStack = this.dataBus.load(pack.indexes.freeStack);
        this.cursorStack = cursors ? this.dataBus.load(pack.indexes.cursorStack) : this.dataBus.alloc();
        this.cursorFreeStack = cursors ? this.dataBus.load(pack.indexes.cursorFreeStack) : this.dataBus.alloc();
        if (!cursors) this.dataBus.push(this.cursorStack, UNKNOWN);
        return;
    } catch (e) {
         throw new HashedLinkedListDeserializationError("Não foi possivel desserializar o pacote de dados. Mais detalhes em cause...", {cause: e});
    }
}
```

---

#### `constructor(sharedRestoreToken, serializedData, options, sharedMemory)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Interno.
  - Natureza: Transformador / Adaptador.
  - Dependências internas: `_loadToken`, `decode`.

- **Operação**:
  Restaura a estrutura da lista a partir de um pacote CBOR, carregando seus blocos de índice diretamente em uma instância compartilhada de `Balloc` fornecida pela fábrica externa.

- **Parâmetros**:
  - `sharedRestoreToken` (`symbol`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser exatamente o símbolo interno `_loadToken`.
    - Valor padrão: Nenhum.
  - `serializedData` (`Buffer|Uint8Array`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Pacote CBOR válido gerado por `dump()`.
    - Valor padrão: Nenhum.
  - `options` (`{cursors?: boolean}`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Configurações opcionais.
    - Valor padrão: `{ cursors: false }`.
  - `sharedMemory` (`Balloc`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Mutável.
    - Restrições: Instância ativa de `Balloc` gerenciada pela fábrica.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `HashedLinkedList`.
  - Significado: Instância reconstruída vinculada à memória compartilhada da fábrica.
  - Garantias: Blocos alocados e carregados dentro do espaço do `sharedMemory`.
  - Ausência de retorno: Não Aplicável.

- **Pré-condições**:
  1. `arg1 === _loadToken`.
  2. Pacote compatível com formato `HashedLinkedList` e versão `1`.

- **Pós-condições**:
  1. `this.dataBus === sharedMemory`.

- **Efeitos Colaterais**:
  1. Aloca e carrega índices no `sharedMemory` fornecido.

- **Comportamento e Transições de Estado**:
  1. `[BUFFER CBOR + BALLOC FÁBRICA]` → `new HashedLinkedList(_loadToken, ...)` → `[LISTA RECONSTITUÍDA COMPARTILHADA]`.

- **Invariantes Preservados**:
  1. `this.dataBus === arg4`.

- **Condições Impeditivas**:
  1. Formato ou versão inválidos lançam `TypeError` diretamente.

- **Tratamento de Falhas**:
  - Mecanismo: Exceção (`TypeError`).
  - Recuperação: Garantir conformidade estrutural do buffer.
  - Estado após falha: Abortado sem instanciação.

- **Interações e Dependências**:
  1. Invocado exclusivamente via `HashedLinkedList.load()` quando disparado por `HashedLinkedListFactory.prototype.loadHashedLinkedList()`.

- **Complexidade**:
  - Temporal: O(n).
  - Espacial: O(n).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Reconstituição da lista com índices alocados no barramento da fábrica.

- **Casos-Limite**:
  1. Falhas lançam `TypeError` sem encapsulamento em `HashedLinkedListDeserializationError`.

- **Rastreabilidade**:
  - Requisito: Carga de lista em barramento compartilhado.
  - Decisão arquitetural: Carregamento seletivo de cursores e vinculação à factory.
  - Implementação: `constructor(arg1, arg2, arg3, arg4)` bloco `arg1 === _loadToken`.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
else if (arg1 === _loadToken) {
     const pack = decode(arg2);
    if (pack.format !== "HashedLinkedList" || pack.version !== 1) throw new TypeError("Formato de dump inválido.");

    this.#cyclic = pack.cyclic;
    this.#head = pack.head;
    this.#tail = pack.tail;

    const cursors = !pack.cursors ? false : arg3?.cursors ?? false;

    this.#cursor = cursors ? pack.cursor : UNKNOWN;
    this.#cursorIdx = cursors ? pack.cursorIdx : 0;

    this.dataBus = arg4;
    this.hashTable = pack.data.values;

    this.idxNext = this.dataBus.load(pack.indexes.idxNext);
    this.freeStack = this.dataBus.load(pack.indexes.freeStack);
    this.cursorStack = cursors ? this.dataBus.load(pack.indexes.cursorStack) : this.dataBus.alloc();
    this.cursorFreeStack = cursors ? this.dataBus.load(pack.indexes.cursorFreeStack) : this.dataBus.alloc();
    if (!cursors) this.dataBus.push(this.cursorStack, UNKNOWN);
    return;
}
```

---

### 1.2. Métodos públicos

#### `insert(value)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador.
  - Dependências internas: `#allocateNode()`, `dataBus.set()`.

- **Operação**:
  Insere um novo elemento no final da lista encadeada (na cauda). Aloca um novo identificador de nó (reutilizando índices da pilha livre ou alocando uma nova posição sequencial), vincula o elemento à `hashTable` e ajusta os ponteiros de sucessão em `idxNext`. Se a lista estiver vazia, o elemento torna-se simultaneamente a cabeça (`head`) e a cauda (`tail`). Se já contiver nós, o antigo `tail` tem seu ponteiro atualizado para o novo índice e a referência de cauda é atualizada.

- **Parâmetros**:
  - `value` (`*`):
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma restrição quanto ao tipo do dado.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Retorna o mesmo valor fornecido na entrada.
  - Garantias: O valor foi persistido na `hashTable` e encadeado ao final da estrutura.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. `this.length` é incrementado em 1.
  2. `this.tail` passa a retornar `value`.
  3. Caso a lista estivesse vazia, `this.head` passa a retornar `value`.

- **Efeitos Colaterais**:
  1. Alocação estrutural no `dataBus` e criação de propriedade no objeto `hashTable`.

- **Comportamento e Transições de Estado**:
  1. `[LISTA VAZIA]` → `insert(v)` → `[HEAD=idx, TAIL=idx]`.
  2. `[HEAD=h, TAIL=t]` → `insert(v)` → `[HEAD=h, TAIL=idx, idxNext[t]=idx]`.

- **Invariantes Preservados**:
  1. O nó referenciado por `tail` aponta para `UNKNOWN` em sua sucessão imediata.
  2. Posições de cursores ativos permanecem inalteradas.

- **Condições Impeditivas**:
  1. Esgotamento incondicional de capacidade no `Balloc`.

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de erro de alocação de memória.
  - Recuperação: Tratar exceção e expandir barramento se aplicável.
  - Estado após falha: Preservado ou parcialmente alocado.

- **Interações e Dependências**:
  1. `#allocateNode(value)`: Obtém o índice numérico e armazena em `this.hashTable`.
  2. `this.dataBus.set(this.idxNext, this.#tail, idx)`: Atualiza o ponteiro da antiga cauda.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1).
  - Amortizada: Realloc eventual em `idxNext` caso o vetor contíguo atinja a capacidade.

- **Observabilidade**:
  1. Incremento de `this.length` e atualização observável de `this.tail`.

- **Casos-Limite**:
  1. Inserção de `undefined` ou `null`: Válida e aceita normalmente.

- **Rastreabilidade**:
  - Requisito: Inserção no final da lista encadeada.
  - Decisão arquitetural: Bump allocation com reciclagem LIFO.
  - Implementação: Linha 153.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
insert(value) {
    const idx = this.#allocateNode(value);
    if (this.#head === UNKNOWN) {
        this.#head = this.#tail = idx;
    } else {
        this.dataBus.set(this.idxNext, this.#tail, idx);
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
  - Dependências internas: `insert()`, `#allocateNode()`, `dataBus.set()`.

- **Operação**:
  Insere um elemento no início da lista (na cabeça). Caso a lista esteja vazia (`#head === UNKNOWN`), delega a operação para `insert(value)`. Caso possua elementos, aloca um novo índice para o nó, configura o ponteiro de sucessão deste novo nó para apontar para o antigo `#head` e atualiza `#head` para o novo índice.

- **Parâmetros**:
  - `value` (`*`):
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Retorna o mesmo valor fornecido na entrada.
  - Garantias: O valor torna-se acessível imediatamente como primeiro elemento da estrutura.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. `this.length` é incrementado em 1.
  2. `this.head` passa a retornar `value`.

- **Efeitos Colaterais**:
  1. Mutação na `hashTable` e no vetor `idxNext`.

- **Comportamento e Transições de Estado**:
  1. `[LISTA VAZIA]` → `insertFirst(v)` → Delega para `insert(v)`.
  2. `[HEAD=h, TAIL=t]` → `insertFirst(v)` → `[HEAD=idx, idxNext[idx]=h, TAIL=t]`.

- **Invariantes Preservados**:
  1. O ponteiro de `tail` permanece inalterado (salvo lista previamente vazia).
  2. O cursor ativo não é alterado.

- **Condições Impeditivas**:
  1. Esgotamento de memória do barramento.

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de erro.
  - Recuperação: Não Existe.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `this.insert(value)`: Invocado condicionalmente se a lista estiver vazia.
  2. `#allocateNode(value)`: Alocação do descritor de nó.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1).
  - Amortizada: Amortizada por realloc em `idxNext`.

- **Observabilidade**:
  1. `this.head === value` e incremento de `this.length`.

- **Casos-Limite**:
  1. Inserção com lista vazia resulta em `head === tail`.

- **Rastreabilidade**:
  - Requisito: Inserção prepend na lista.
  - Decisão arquitetural: Reuso de nó via `#allocateNode`.
  - Implementação: Linha 173.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
insertFirst(value) {
    if (this.#head === UNKNOWN) {
        return this.insert(value);
    }
    const idx = this.#allocateNode(value);
    this.dataBus.set(this.idxNext, idx, this.#head);
    this.#head = idx;
    return value;
}
```

---

#### `set(value)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador.
  - Dependências internas: `hashTable`.

- **Operação**:
  Atualiza o valor contido no nó atualmente selecionado pelo cursor ativo da lista. Se o cursor ativo estiver desposicionado (`#cursor === UNKNOWN`), a operação aborta retornando `false`. Caso esteja posicionado sobre um nó válido, substitui o valor presente em `hashTable` sob a chave correspondente ao índice e retorna `true`.

- **Parâmetros**:
  - `value` (`*`):
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` se a atualização foi realizada; `false` caso o cursor esteja desposicionado.
  - Garantias: Não altera a topologia nem as posições de encadeamento.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. O cursor ativo deve estar posicionado sobre um nó válido (`#cursor !== UNKNOWN`).

- **Pós-condições**:
  1. `this.current` passa a retornar o novo `value` caso tenha retornado `true`.

- **Efeitos Colaterais**:
  1. Modificação do valor associado à chave `this.#cursor` no mapa `this.hashTable`.

- **Comportamento e Transições de Estado**:
  1. `[CURSOR = UNKNOWN]` → `set(v)` → `[CURSOR = UNKNOWN]` (retorna `false`).
  2. `[CURSOR = idx, hashTable[idx] = vOld]` → `set(vNew)` → `[CURSOR = idx, hashTable[idx] = vNew]` (retorna `true`).

- **Invariantes Preservados**:
  1. A quantidade de nós (`length`) permanece inalterada.
  2. A conectividade da lista permanece inalterada.

- **Condições Impeditivas**:
  1. Cursor desposicionado.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Booleano (`false`).
  - Recuperação: Posicionar o cursor através de `next()` antes de invocar `set()`.
  - Estado após falha: Preservado integralmente.

- **Interações e Dependências**:
  1. Consulta ao campo privado `#cursor` e acesso direto à propriedade da `hashTable`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Leitura subsequente de `this.current` reflete o novo valor.

- **Casos-Limite**:
  1. Invocação antes de qualquer iteração com `next()`: retorna `false`.

- **Rastreabilidade**:
  - Requisito: Modificação in-place do nó sob foco.
  - Decisão arquitetural: Atualização direta em tabela hash.
  - Implementação: Linha 192.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
set(value) {
     if (this.#cursor === UNKNOWN) return false;

    this.hashTable[this.#cursor] = value;

    return true;
}
```

---

#### `delete()`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador / Destruidor.
  - Dependências internas: `#updateCursors()`, `dataBus.get()`, `dataBus.set()`, `dataBus.pop()`, `dataBus.push()`.

- **Operação**:
  Remove o nó imediatamente subsequente ao nó atualmente selecionado pelo cursor ativo. Reconfigura o ponteiro de encadeamento do nó ativo para o sucessor do nó excluído e atualiza todos os cursores apontando para o nó removido. Se o nó removido for a cauda (`tail`), o cursor ativo torna-se a nova cauda. Recicla o identificador do nó (desempilhando de `idxNext` se estiver no topo ou inserindo em `freeStack`). Remove a entrada da `hashTable` e retorna o valor removido.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor contido no nó removido, ou `undefined` se a remoção for impossível.
  - Garantias: Conexões estruturais sanadas; identificador reciclado.
  - Ausência de retorno: Possível (`undefined`).

- **Pré-condições**:
  1. O cursor ativo não pode ser `UNKNOWN`.
  2. O cursor ativo não pode ser igual a `#tail` (não há nó subsequente).

- **Pós-condições**:
  1. `this.length` é decrementado em 1 em caso de sucesso.
  2. O nó sucessor do nó ativo é removido da lista.

- **Efeitos Colaterais**:
  1. Remoção de propriedade da `hashTable` via operador `delete`.
  2. Registro do índice liberado na pilha de reciclagem `freeStack` ou decréscimo de `idxNext`.
  3. Atualização de outros cursores via `#updateCursors()`.

- **Comportamento e Transições de Estado**:
  1. `[CURSOR = UNKNOWN ou CURSOR = TAIL]` → `delete()` → `[ESTADO PRESERVADO]` (retorna `undefined`).
  2. `[CURSOR = c -> idx -> next]` → `delete()` → `[CURSOR = c -> next]`, reciclagem de `idx`.

- **Invariantes Preservados**:
  1. Caso o nó removido seja a cauda, `#tail` passa a ser `#cursor`.

- **Condições Impeditivas**:
  1. Cursor desposicionado (`UNKNOWN`).
  2. Cursor posicionado sobre a cauda (`tail`).

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Verificar se o cursor está posicionado e se não é o último elemento.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `#updateCursors(idx, newIdx)`: Notifica cursores dependentes.
  2. `dataBus.realloc(this.freeStack)`: Redimensiona pilha livre se cheia.

- **Complexidade**:
  - Temporal: O(k) onde k é a quantidade de cursores alocados em `cursorStack`.
  - Espacial: O(1).
  - Amortizada: Amortizada por realloc em `freeStack`.

- **Observabilidade**:
  1. `this.length` decresce em 1; `peek()` passa a apontar para o novo sucessor.

- **Casos-Limite**:
  1. Lista em modo cíclico onde o nó removido apontava para o `tail`: redireciona cursores para `head`.

- **Rastreabilidade**:
  - Requisito: Remoção do sucessor do cursor ativo.
  - Decisão arquitetural: Gerenciamento explícito de fragmentação com `freeStack`.
  - Implementação: Linha 210.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
delete() {
    if (this.#cursor === UNKNOWN || this.#cursor === this.#tail) {
        return undefined;
    }

    const idx = this.dataBus.get(this.idxNext, this.#cursor);
    const value = this.hashTable[idx];
    const next = this.dataBus.get(this.idxNext, idx);

    this.#updateCursors(idx, this.#cyclic && next === this.#tail ? this.#head : next);

    this.dataBus.set(this.idxNext, this.#cursor, next);
    delete this.hashTable[idx];

    // Atualiza a cauda independentemente de como o nó será liberado.
    if (this.#tail === idx) {
        this.#tail = this.#cursor;
    }

    if (idx === this.dataBus.occupied(this.idxNext) - 1) {
        this.dataBus.pop(this.idxNext);
    } else {
        if (this.dataBus.occupied(this.freeStack) === this.dataBus.length(this.freeStack)) {
            this.dataBus.realloc(this.freeStack);
        }

        this.dataBus.push(this.freeStack, idx);
    }

    return value;
}
```

---

#### `deleteFirst()`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador / Destruidor.
  - Dependências internas: `#updateCursors()`, `dataBus.get()`, `dataBus.pop()`, `dataBus.push()`.

- **Operação**:
  Remove o primeiro nó da lista (`#head`). Atualiza todos os cursores que apontavam para o antigo `#head` para apontarem para o seu sucessor imediato. Se o nó removido for também a cauda (lista com único elemento), reseta `#head`, `#tail` e `#cursor` para `UNKNOWN`. Caso contrário, promove o sucessor a novo `#head`. Libera o índice em `freeStack` ou desaloca de `idxNext`, remove o registro da `hashTable` e retorna o valor desassociado.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor contido no primeiro nó removido, ou `undefined` se a lista estiver vazia.
  - Garantias: Conexões de cabeçalho reconstruídas e identificador reciclado.
  - Ausência de retorno: Possível (`undefined`).

- **Pré-condições**:
  1. `#head !== UNKNOWN`.

- **Pós-condições**:
  1. `this.length` decrementado em 1 em caso de lista não vazia.
  2. `#head` assume o índice do sucessor.

- **Efeitos Colaterais**:
  1. Remove a chave da `hashTable`.
  2. Atualiza cursores registrados via `#updateCursors()`.
  3. Pode avançar `#cursor` para o próximo nó se apontava para a cabeça antiga.

- **Comportamento e Transições de Estado**:
  1. `[LISTA VAZIA]` → `deleteFirst()` → `[LISTA VAZIA]` (retorna `undefined`).
  2. `[ÚNICO ELEMENTO]` → `deleteFirst()` → `[HEAD=UNKNOWN, TAIL=UNKNOWN, CURSOR=UNKNOWN]`.
  3. `[MÚLTIPLOS ELEMENTOS]` → `deleteFirst()` → `[HEAD=next]`.

- **Invariantes Preservados**:
  1. Integridade do encadeamento a partir da nova cabeça.

- **Condições Impeditivas**:
  1. Lista vazia.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não aplicável.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `#updateCursors(idx, next)`: Realinha cursores no novo cabeçalho.
  2. `this.dataBus.push(this.freeStack, idx)`: Recicla identificador de nó.

- **Complexidade**:
  - Temporal: O(k) onde k é a quantidade de cursores alocados em `cursorStack`.
  - Espacial: O(1).
  - Amortizada: Amortizada por realloc em `freeStack`.

- **Observabilidade**:
  1. Alteração do valor retornado por `this.head` e decréscimo em `this.length`.

- **Casos-Limite**:
  1. Exclusão do único elemento remanescente redefine o cursor ativo para `UNKNOWN`.

- **Rastreabilidade**:
  - Requisito: Deslocamento inicial da lista (shift).
  - Decisão arquitetural: Gerenciamento unificado de cursores.
  - Implementação: Linha 252.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
deleteFirst() {
    if (this.#head === UNKNOWN) {
        return undefined;
    }

    const idx = this.#head;
    const value = this.hashTable[idx];
    const next = this.dataBus.get(this.idxNext, idx);

    // Os cursores que apontavam para o nó removido passam para o sucessor.
    this.#updateCursors(idx, next);
    delete this.hashTable[idx];

    if (idx === this.#tail) {
        this.#head = UNKNOWN;
        this.#tail = UNKNOWN;
        this.#cursor = UNKNOWN;
    } else {
        this.#head = next;

        if (this.#cursor === idx) {
            this.#cursor = next;
        }
    }

    if (idx === this.dataBus.occupied(this.idxNext) - 1) {
        this.dataBus.pop(this.idxNext);
    } else {
        if (this.dataBus.occupied(this.freeStack) === this.dataBus.length(this.freeStack)) {
            this.dataBus.realloc(this.freeStack);
        }

        this.dataBus.push(this.freeStack, idx);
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
  - Dependências internas: `dataBus.get()`.

- **Operação**:
  Avança a posição do cursor ativo para o próximo nó da estrutura. Se a lista estiver vazia, retorna `false`. Se o cursor estiver desposicionado (`UNKNOWN`), posiciona-o sobre a cabeça (`#head`) e retorna `true`. Se estiver posicionado sobre a cauda (`#tail`): caso a lista seja cíclica (`#cyclic === true`), move o cursor de volta à cabeça (`#head`) e retorna `true`; se não for cíclica, permanece na cauda e retorna `false`. Nos demais casos intermediários, avança para o sucessor indicado por `idxNext` e retorna `true`.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` se o cursor moveu-se ou posicionou-se sobre um nó válido; `false` se a operação não pôde avançar.
  - Garantias: Em caso de `true`, `this.current` é garantido como o valor do nó selecionado.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. `#cursor` atualizado para o nó correspondente na sequência linear ou circular.

- **Efeitos Colaterais**:
  1. Mutação do campo privado `#cursor`.

- **Comportamento e Transições de Estado**:
  1. `[LISTA VAZIA]` → `next()` → `[LISTA VAZIA]` (retorna `false`).
  2. `[CURSOR = UNKNOWN]` → `next()` → `[CURSOR = HEAD]` (retorna `true`).
  3. `[CURSOR = TAIL, NÃO CÍCLICO]` → `next()` → `[CURSOR = TAIL]` (retorna `false`).
  4. `[CURSOR = TAIL, CÍCLICO]` → `next()` → `[CURSOR = HEAD]` (retorna `true`).
  5. `[CURSOR = idx]` → `next()` → `[CURSOR = idxNext[idx]]` (retorna `true`).

- **Invariantes Preservados**:
  1. Topologia da lista e valores em `hashTable` permanecem intactos.

- **Condições Impeditivas**:
  1. Lista vazia.
  2. Cursor situado na cauda em topologia não cíclica.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Booleano (`false`).
  - Recuperação: Não aplicável.
  - Estado após falha: Posição do cursor mantida inalterada.

- **Interações e Dependências**:
  1. Leitura de encadeamento via `this.dataBus.get(this.idxNext, this.#cursor)`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Modificação do retorno de `this.current`.

- **Casos-Limite**:
  1. Avanço além da cauda em lista não cíclica: bloqueia na cauda retornando `false`.

- **Rastreabilidade**:
  - Requisito: Navegação sequencial do cursor ativo.
  - Decisão arquitetural: Cursor desacoplado com suporte a modo cíclico.
  - Implementação: Linha 300.
  - Testes: Não Existem.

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
                this.#cursor = this.dataBus.get(this.idxNext, this.#cursor);
            }
        } else {
            if (this.#cursor === this.#tail) {
                return false;
            } else {
                this.#cursor = this.dataBus.get(this.idxNext, this.#cursor);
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
  - Dependências internas: `dataBus.get()`, `hashTable`.

- **Operação**:
  Inspeciona e retorna o valor do nó que seria selecionado pelo próximo avanço (`next()`), sem provocar qualquer mutação no cursor ativo. Se a lista estiver vazia, retorna `undefined`. Se o cursor estiver desposicionado (`UNKNOWN`), retorna o valor do cabeçalho (`this.head`). Se o cursor estiver na cauda: retorna `this.head` se a lista for cíclica, ou `undefined` se for não cíclica. Nos demais casos, consulta o sucessor imediato em `idxNext` e retorna o valor correspondente na `hashTable`.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor contido no nó sucessor de iteração, ou `undefined` se não houver próximo nó.
  - Garantias: Nenhuma modificação de estado na lista ou cursores.
  - Ausência de retorno: Possível (`undefined`).

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Estado interno permanece estritamente inalterado.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. `[QUALQUER ESTADO]` → `peek()` → `[MESMO ESTADO]`.

- **Invariantes Preservados**:
  1. Invariância total do sistema.

- **Condições Impeditivas**:
  1. Lista vazia ou fim da travessia não cíclica (resulta em `undefined`).

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não aplicável.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. Consulta propriedades `head` e lê `idxNext` no `dataBus`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Valor de inspeção retornado ao chamador.

- **Casos-Limite**:
  1. Invocação com cursor na cauda em modo cíclico devolve o valor de `head`.

- **Rastreabilidade**:
  - Requisito: Lookahead de iteração.
  - Decisão arquitetural: Consulta sem avanço de estado.
  - Implementação: Linha 334.
  - Testes: Não Existem.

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

    const idx = this.dataBus.get(this.idxNext, this.#cursor);
    return this.hashTable[idx];
}
```

---

#### `reset()`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador.
  - Dependências internas: Nenhuma.

- **Operação**:
  Desposiciona o cursor atualmente ativo, redefinindo o campo privado `#cursor` para a constante sentinela `UNKNOWN`. Não altera a topologia da lista, os dados úteis nem as posições de outros cursores alocados. Após a chamada, `this.current` passa a retornar `undefined` e o próximo `next()` apontará para o nó cabeça (`head`).

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `void`.
  - Significado: Nenhum.
  - Garantias: O cursor ativo é redefinido para o estado neutro inicial.
  - Ausência de retorno: Sim.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. `#cursor === UNKNOWN`.
  2. `this.current === undefined`.

- **Efeitos Colaterais**:
  1. Mutação de `#cursor`.

- **Comportamento e Transições de Estado**:
  1. `[CURSOR = idx]` → `reset()` → `[CURSOR = UNKNOWN]`.

- **Invariantes Preservados**:
  1. Nenhum nó ou conexão da lista é alterado.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Não Existe.
  - Recuperação: Não Existe.
  - Estado após falha: Não Aplicável.

- **Interações e Dependências**:
  1. Modificação do campo privado `#cursor`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. `this.current` passa a retornar `undefined`.

- **Casos-Limite**:
  1. Invocar repetidas vezes mantém `#cursor === UNKNOWN` de forma idempotente.

- **Rastreabilidade**:
  - Requisito: Reinício de iteração.
  - Decisão arquitetural: Redefinição sem mutação de estrutura.
  - Implementação: Linha 356.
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
  - Natureza: Destruidor / Modificador.
  - Dependências internas: `dataBus.free()`, `dataBus.gc()`, `dataBus.alloc()`, `dataBus.push()`.

- **Operação**:
  Esvazia completamente a lista encadeada e redefine todas as suas estruturas internas. Libera os blocos alocados (`idxNext`, `freeStack`, `cursorStack`, `cursorFreeStack`) no `dataBus`, limpa todas as propriedades presentes em `hashTable`, redefine `#head`, `#tail`, `#cursor` para `UNKNOWN` e `#cursorIdx` para 0. Executa duas vezes a coleta de lixo no barramento (`dataBus.gc()`), realoca novos blocos limpos no barramento e insere a sentinela inicial no novo `cursorStack`. Permite opcionalmente redefinir a propriedade de travessia cíclica.

- **Parâmetros**:
  - `cyclic` (`boolean`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhum.
    - Valor padrão: `this.#cyclic`.

- **Retorno**:
  - Tipo: `void`.
  - Significado: Nenhum.
  - Garantias: Toda a memória anterior da lista é liberada e compactada; lista reinicia vazia.
  - Ausência de retorno: Sim.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. `this.length === 0`.
  2. `this.head === undefined`, `this.tail === undefined`, `this.current === undefined`.
  3. `#cursorIdx === 0`.

- **Efeitos Colaterais**:
  1. Remoção de todas as entradas em `hashTable`.
  2. Liberação e compactação de blocos via `dataBus.free()` e `dataBus.gc()`.
  3. Destruição de todos os cursores secundários.

- **Comportamento e Transições de Estado**:
  1. `[LISTA POPULADA]` → `clear(newCyclic)` → `[LISTA VAZIA, isCyclic = newCyclic]`.

- **Invariantes Preservados**:
  1. `cursorStack` possui apenas o cursor 0 registrado como `UNKNOWN`.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Falha propagada se `dataBus` não conseguir realocar os descritores base.
  - Recuperação: Não Existe.
  - Estado após falha: Indeterminado.

- **Interações e Dependências**:
  1. `this.dataBus.free()`: Desalocação dos identificadores de blocos.
  2. `this.dataBus.gc()`: Chamado duas vezes para compactação e consolidação de memória.
  3. `this.dataBus.alloc()`: Alocação de novos descritores.

- **Complexidade**:
  - Temporal: O(n + c) onde n é a quantidade de elementos e c a quantidade de cursores alocados.
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. `this.length` reduz para 0 imediatamente.

- **Casos-Limite**:
  1. Invocar `clear()` em uma lista já vazia preserva o estado limpo e redefine `cyclic` se especificado.

- **Rastreabilidade**:
  - Requisito: Purga total de dados e reciclagem de arena.
  - Decisão arquitetural: Invocação forçada de gc duplo no `Balloc`.
  - Implementação: Linha 368.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
clear(cyclic = this.#cyclic) {
    this.#cyclic = cyclic;
    this.#head = UNKNOWN;
    this.#tail = UNKNOWN;
    this.#cursor = UNKNOWN;
    this.#cursorIdx = 0;
    this.dataBus.free(this.idxNext);
    this.dataBus.free(this.freeStack);
    this.dataBus.free(this.cursorStack);
    this.dataBus.free(this.cursorFreeStack);
    for (let member in this.hashTable) delete this.hashTable[member];


    this.dataBus.gc();
    this.dataBus.gc();

    this.idxNext = this.dataBus.alloc();
    this.freeStack = this.dataBus.alloc();
    this.cursorStack = this.dataBus.alloc();
    this.cursorFreeStack = this.dataBus.alloc();
    this.dataBus.push(this.cursorStack, UNKNOWN);
}
```

---

#### `createCursor()`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Fábrica.
  - Dependências internas: `dataBus.occupied()`, `dataBus.pop()`, `dataBus.set()`, `dataBus.push()`, `dataBus.realloc()`.

- **Operação**:
  Aloca e registra um novo identificador numérico de cursor independente. Se houver identificadores reciclados em `cursorFreeStack`, reutiliza a posição desempilhada definindo seu valor na `cursorStack` como `UNKNOWN`. Caso contrário, expande a `cursorStack` se atingida a capacidade máxima do bloco, anexa uma nova posição inicializada em `UNKNOWN` e retorna o novo índice. A criação de um cursor secundário não altera o cursor atualmente ativo nem a posição de navegação atual.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `number`.
  - Significado: Identificador numérico do novo cursor alocado.
  - Garantias: O cursor é inicializado com estado desposicionado (`UNKNOWN`).
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Um novo slot válido é disponibilizado para controle via `setCursor()`.

- **Efeitos Colaterais**:
  1. Mutação em `cursorFreeStack` ou expansão e push em `cursorStack`.

- **Comportamento e Transições de Estado**:
  1. `[cursorFreeStack OCUPADO]` → `createCursor()` → Desempilha identificador e define como `UNKNOWN`.
  2. `[cursorFreeStack VAZIO]` → `createCursor()` → Aloca novo slot em `cursorStack`.

- **Invariantes Preservados**:
  1. `#cursorIdx` permanece inalterado.

- **Condições Impeditivas**:
  1. Limite físico de memória do `dataBus`.

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de erro de alocação de memória.
  - Recuperação: Não Existe.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. Gerenciamento das pilhas `cursorStack` e `cursorFreeStack` no `dataBus`.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1).
  - Amortizada: Amortizada por realloc em `cursorStack`.

- **Observabilidade**:
  1. Novo identificador numérico retornado ao cliente da API.

- **Casos-Limite**:
  1. Reutilização de cursores liberados garante reciclagem contínua sem fragmentação de índices.

- **Rastreabilidade**:
  - Requisito: Suporte a múltiplos cursores simultâneos.
  - Decisão arquitetural: Gerenciamento de descritores de cursores em stack nativa.
  - Implementação: Linha 400.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
createCursor() {
    if (this.dataBus.occupied(this.cursorFreeStack) > 0) {
        const cursor = this.dataBus.pop(this.cursorFreeStack);
        this.dataBus.set(this.cursorStack, cursor, UNKNOWN);
        return cursor;
    }

    const cursor = this.dataBus.occupied(this.cursorStack);
    if (cursor === this.dataBus.length(this.cursorStack)) this.dataBus.realloc(this.cursorStack);
    this.dataBus.push(this.cursorStack, UNKNOWN);
    return cursor;
}
```

---

#### `deleteCursor(cursor)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador / Destruidor.
  - Dependências internas: `dataBus.occupied()`, `dataBus.get()`, `dataBus.set()`, `dataBus.pop()`, `dataBus.push()`.

- **Operação**:
  Desativa e remove um cursor independente previamente registrado. O cursor padrão (índice 0) não pode ser removido sob nenhuma condição. Valida se o identificador é um número inteiro válido, superior a 0, inferior ao tamanho ocupado de `cursorStack` e não desativado previamente (`DISABLED`). Se o cursor for válido, marca-o como `DISABLED`. Se o cursor removido for o atualmente ativo (`#cursorIdx === cursor`), o cursor ativo é revertido automaticamente para o cursor padrão (0) e sua posição é recarregada. Se o cursor removido estiver na última posição ocupada, ele é desempilhado diretamente; caso contrário, seu índice é inserido em `cursorFreeStack` para posterior reciclagem.

- **Parâmetros**:
  - `cursor` (`number`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser um número inteiro estritamente maior que 0 e menor que `cursorStack.occupied`.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` se o cursor foi removido com sucesso; `false` se o identificador for inválido, for o cursor padrão (0) ou já estiver inativo.
  - Garantias: Reversão segura do cursor ativo para o cursor 0 se necessário.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. `Number.isInteger(cursor) && cursor > 0`.

- **Pós-condições**:
  1. O slot do cursor na `cursorStack` é marcado como `DISABLED` ou desempilhado.
  2. Caso o cursor ativo tenha sido excluído, `#cursorIdx === 0`.

- **Efeitos Colaterais**:
  1. Atualização do estado do barramento de cursores.
  2. Inserção na pilha livre `cursorFreeStack`.

- **Comportamento e Transições de Estado**:
  1. `[cursor <= 0 ou cursor >= length ou DISABLED]` → `deleteCursor(cursor)` → `false`.
  2. `[cursor ATIVO DELETADO]` → `deleteCursor(cursor)` → `[#cursorIdx = 0, #cursor = cursorStack[0]]` (retorna `true`).

- **Invariantes Preservados**:
  1. O cursor padrão (0) é permanentemente preservado.

- **Condições Impeditivas**:
  1. Identificador não numérico, menor ou igual a 0 ou além da faixa ocupada.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Booleano (`false`).
  - Recuperação: Não aplicável.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. Manipulação direta dos blocos `cursorStack` e `cursorFreeStack` no `dataBus`.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1).
  - Amortizada: Amortizada por realloc eventual em `cursorFreeStack`.

- **Observabilidade**:
  1. Tentativas subsequentes de usar o cursor com `setCursor()` retornarão `false`.

- **Casos-Limite**:
  1. Passar `0`: retorna `false` impedindo a destruição do cursor primário.

- **Rastreabilidade**:
  - Requisito: Liberação e reciclagem de cursores secundários.
  - Decisão arquitetural: Reversão para cursor padrão na exclusão do ativo.
  - Implementação: Linha 424.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
deleteCursor(cursor) {
    const length = this.dataBus.occupied(this.cursorStack);
    if (!Number.isInteger(cursor) || cursor <= 0 || cursor >= length) return false;
    if (this.dataBus.get(this.cursorStack, cursor) === DISABLED) return false;

    this.dataBus.set(this.cursorStack, cursor, DISABLED);

    if (this.#cursorIdx === cursor) {
        this.#cursorIdx = 0;
        this.#cursor = this.dataBus.get(this.cursorStack, 0);
    }

    if (cursor === length - 1) {
        this.dataBus.pop(this.cursorStack);
    } else {
        if (this.dataBus.occupied(this.cursorFreeStack) === this.dataBus.length(this.cursorFreeStack)) {
            this.dataBus.realloc(this.cursorFreeStack);
        }
        this.dataBus.push(this.cursorFreeStack, cursor);
    }

    return true;
}
```

---

#### `setCursor(cursor)`

- **Identificação**:
  - Categoria: Mutação.
  - Visibilidade: Público.
  - Natureza: Modificador.
  - Dependências internas: `dataBus.occupied()`, `dataBus.get()`, `dataBus.set()`.

- **Operação**:
  Alterna o foco de iteração para o cursor especificado pelo identificador fornecido. Valida se o índice informado é um inteiro válido, se está dentro dos limites de alocação de `cursorStack` e se o estado do cursor não está desativado (`DISABLED`). Se a transição for válida: persiste a posição do cursor atualmente ativo (`#cursor`) no slot correspondente a `#cursorIdx` em `cursorStack`, altera `#cursorIdx` para o novo índice e carrega o estado de navegação associado a este cursor em `#cursor`.

- **Parâmetros**:
  - `cursor` (`number`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser um número inteiro dentro do intervalo `[0, cursorStack.occupied - 1]` e não estar `DISABLED`.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` se a alternância ocorreu com sucesso; `false` se o identificador for inválido ou corresponder a cursor excluído.
  - Garantias: Preserva o estado do cursor anterior antes de realizar o chaveamento.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. O cursor alvo deve existir e estar ativo.

- **Pós-condições**:
  1. `#cursorIdx === cursor`.
  2. `#cursor` reflete a posição gravada no slot do cursor selecionado.

- **Efeitos Colaterais**:
  1. Sobrescreve o slot `#cursorIdx` na `cursorStack` com a posição atual de `#cursor`.

- **Comportamento e Transições de Estado**:
  1. `[cursor INVÁLIDO ou DISABLED]` → `setCursor(cursor)` → `false`.
  2. `[cursor VÁLIDO]` → `setCursor(cursor)` → Persiste cursor ativo atual e ativa o novo cursor (retorna `true`).

- **Invariantes Preservados**:
  1. A integridade posicional do cursor desativado temporariamente é mantida em memória.

- **Condições Impeditivas**:
  1. Identificador de cursor fora da faixa ou desativado.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Booleano (`false`).
  - Recuperação: Não aplicável.
  - Estado após falha: O cursor ativo anterior permanece selecionado e intacto.

- **Interações e Dependências**:
  1. Acesso indexado em `cursorStack` via `dataBus`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. O retorno de `this.current` passa a refletir o elemento apontado pelo novo cursor ativo.

- **Casos-Limite**:
  1. Chamar `setCursor()` com o mesmo identificador já ativo salva e recarrega a mesma posição sem divergência.

- **Rastreabilidade**:
  - Requisito: Alternância de contexto de navegação.
  - Decisão arquitetural: Persistência lazy do cursor ativo no chaveamento.
  - Implementação: Linha 459.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
setCursor(cursor) {
    const length = this.dataBus.occupied(this.cursorStack);
    if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return false;

    const state = this.dataBus.get(this.cursorStack, cursor);
    if (state === DISABLED) return false;

    this.dataBus.set(this.cursorStack, this.#cursorIdx, this.#cursor);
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
  - Dependências internas: `dataBus.occupied()`, `dataBus.get()`, `createCursor()`, `dataBus.set()`.

- **Operação**:
  Cria um novo cursor independente cuja posição de navegação inicial é duplicada a partir de um cursor de origem existente. Valida o índice informado; se o cursor for o atualmente ativo (`#cursorIdx === cursor`), obtém o estado diretamente da variável privada `#cursor`; caso contrário, lê da `cursorStack`. Cria um novo identificador via `createCursor()` e grava a posição duplicada no slot do novo cursor.

- **Parâmetros**:
  - `cursor` (`number`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser um identificador de cursor ativo válido.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `number|undefined`.
  - Significado: Identificador do novo cursor clonado, ou `undefined` se o cursor de origem for inválido ou inativo.
  - Garantias: O cursor criado é completamente desacoplado do cursor de origem.
  - Ausência de retorno: Possível (`undefined`).

- **Pré-condições**:
  1. O cursor de origem informado deve existir e estar ativo.

- **Pós-condições**:
  1. Um novo cursor é registrado com a mesma posição do cursor original.

- **Efeitos Colaterais**:
  1. Alocação de slot de cursor em `cursorStack` via `createCursor()`.

- **Comportamento e Transições de Estado**:
  1. `[cursor INVÁLIDO]` → `cloneCursor(cursor)` → `undefined`.
  2. `[cursor VÁLIDO]` → `cloneCursor(cursor)` → Novo identificador retornado com posição idêntica.

- **Invariantes Preservados**:
  1. O cursor ativo atual permanece inalterado.

- **Condições Impeditivas**:
  1. Cursor de origem inválido, menor que 0 ou marcado como `DISABLED`.

- **Tratamento de Falhas**:
  - Mecanismo: Retorno Sentinela (`undefined`).
  - Recuperação: Não aplicável.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `this.createCursor()`: Responsável por provisionar o novo identificador.
  2. Leitura e escrita no bloco `cursorStack` via `dataBus`.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1).
  - Amortizada: Amortizada pela chamada interna de `createCursor()`.

- **Observabilidade**:
  1. Novo identificador numérico de cursor disponível para seleção via `setCursor()`.

- **Casos-Limite**:
  1. Clonar um cursor com estado `UNKNOWN`: resulta em um novo cursor também com estado `UNKNOWN`.

- **Rastreabilidade**:
  - Requisito: Bifurcação de cursores de iteração.
  - Decisão arquitetural: Isolamento de ponteiros de iteração concorrente.
  - Implementação: Linha 482.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
cloneCursor(cursor) {
    const length = this.dataBus.occupied(this.cursorStack);
    if (!Number.isInteger(cursor) || cursor < 0 || cursor >= length) return undefined;
    if (this.dataBus.get(this.cursorStack, cursor) === DISABLED) return undefined;

    const state = cursor === this.#cursorIdx ? this.#cursor : this.dataBus.get(this.cursorStack, cursor);
    const clone = this.createCursor();
    this.dataBus.set(this.cursorStack, clone, state);
    return clone;
}
```

---

#### `dump(options = { cursors: false })`

- **Identificação**:
  - Categoria: Transformação.
  - Visibilidade: Público.
  - Natureza: Transformador.
  - Dependências internas: `cbor-x.encode`, `dataBus.dump()`.

- **Operação**:
  Serializa todo o estado da lista encadeada em uma carga binária codificada em formato CBOR. O pacote inclui identificador de formato (`"HashedLinkedList"`), versão estrutural (`1`), flag de modo cíclico, tipo de palavra de alocação de memória (`32u`), índices de `head` e `tail`, tabela hash com todos os valores (`data.values`) e os dumps binários dos blocos `idxNext` e `freeStack`. Caso a opção `cursors` seja definida como `true`, inclui também o índice do cursor ativo e os dumps de `cursorStack` e `cursorFreeStack`.

- **Parâmetros**:
  - `options` (`{ cursors?: boolean }`):
    - Obrigatório: Não.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Objeto de configuração.
    - Valor padrão: `{ cursors: false }`.

- **Retorno**:
  - Tipo: `Buffer`.
  - Significado: Buffer binário codificado em conformidade com CBOR.
  - Garantias: Representação estrita do estado da estrutura para restauração futura.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Estado interno permanece inalterado.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. `[ESTADO ATUAL]` → `dump()` → Buffer gerado sem mutação de estado.

- **Invariantes Preservados**:
  1. Todos os dados e estados internos são mantidos inalterados.

- **Condições Impeditivas**:
  1. Falha de serialização CBOR (ex.: valores com referências circulares em `hashTable`).

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de erro da biblioteca `cbor-x`.
  - Recuperação: Garantir que os objetos armazenados na lista sejam serializáveis.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. `this.dataBus.dump()`: Extrai representações compactas dos blocos de memória alocados.
  2. `encode()`: Codifica a estrutura final para formato binário.

- **Complexidade**:
  - Temporal: O(n) proporcional ao número total de nós e valores armazenados.
  - Espacial: O(n) alocação do buffer resultante.
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Emissão do buffer binário serializado.

- **Casos-Limite**:
  1. Invocação em lista vazia: gera pacote contendo tabelas vazias e referências em `UNKNOWN`.

- **Rastreabilidade**:
  - Requisito: Persistência e transporte binário eficiente.
  - Decisão arquitetural: Exportação desacoplada de dados (CBOR) e índices nativos (`dataBus.dump`).
  - Implementação: Linha 505.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
dump(options = { cursors: false, }) {
    return encode({
        format: "HashedLinkedList",
        version: 1,
        cyclic: this.#cyclic,
        type: this.dataBus.wordType,
        head: this.#head,
        tail: this.#tail,
        cursors: options.cursors,
        cursorIdx: options.cursors ? this.#cursorIdx : 0,
        cursor: this.#cursor,
        data: {
            values: this.hashTable
        },
        indexes: {
            idxNext: this.dataBus.dump(this.idxNext),
            freeStack: this.dataBus.dump(this.freeStack),
            ...(options.cursors && {
                cursorStack: this.dataBus.dump(this.cursorStack),
                cursorFreeStack: this.dataBus.dump(this.cursorFreeStack)
            })
        }
    });
}
```

---

#### `static load(serializedData, options)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Fábrica.
  - Dependências internas: `HashedLinkedList.#token`, `constructor`.

- **Operação**:
  Método estático responsável por reconstruir uma nova instância autônoma de `HashedLinkedList` a partir de um pacote binário CBOR previamente serializado por `dump()`. Repassa a carga de dados juntamente com o token estático privado `#token` para o construtor da classe.

- **Parâmetros**:
  - `serializedData` (`Buffer|Uint8Array`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Pacote CBOR válido gerado por `dump()`.
    - Valor padrão: Nenhum.
  - `options` (`{ cursors?: boolean }`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Configurações adicionais de restauração.
    - Valor padrão: `{ cursors: false }`.

- **Retorno**:
  - Tipo: `HashedLinkedList`.
  - Significado: Instância reconstruída com sua própria memória `Balloc`.
  - Garantias: Reconstrução exata da estrutura preservada no dump.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Buffer deve ser compatível com as regras de desserialização.

- **Pós-condições**:
  1. Nova instância criada com estrutura idêntica à serializada.

- **Efeitos Colaterais**:
  1. Alocação de nova memória via construtor.

- **Comportamento e Transições de Estado**:
  1. `[BUFFER SERIALIZADO]` → `HashedLinkedList.load(buf)` → `[NOVA INSTÂNCIA RESTAURADA]`.

- **Invariantes Preservados**:
  1. Dados e topologia idênticos ao snapshot de origem.

- **Condições Impeditivas**:
  1. Pacote corrompido ou formato incompatível.

- **Tratamento de Falhas**:
  - Mecanismo: Exceção (`HashedLinkedListDeserializationError`).
  - Recuperação: Verificar compatibilidade e integridade da fonte de dados.
  - Estado após falha: Abortado sem geração de instância.

- **Interações e Dependências**:
  1. Invocação de `new HashedLinkedList(HashedLinkedList.#token, arg1, options)`.

- **Complexidade**:
  - Temporal: O(n).
  - Espacial: O(n).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Criação bem-sucedida de nova instância funcional.

- **Casos-Limite**:
  1. Omitir opções assume `{ cursors: false }` redefinindo o cursor ativo para `UNKNOWN`.

- **Rastreabilidade**:
  - Requisito: Restauração estática pública de snapshots.
  - Decisão arquitetural: Encapsulamento via token privado de restauração.
  - Implementação: Linha 549.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
static load(arg1, arg2, arg3, arg4) {
    if (arg1 === _loadToken) {
        return new HashedLinkedList(arg1, arg2, arg3 ?? { cursors: false }, arg4);
    }

    return new HashedLinkedList(HashedLinkedList.#token, arg1, arg2 ?? { cursors: false });
}
```

---

#### `static load(_loadToken, serializedData, options, sharedMemory)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Interno.
  - Natureza: Fábrica / Adaptador.
  - Dependências internas: `_loadToken`, `constructor`.

- **Operação**:
  Sobrecarga interna discriminada pelo token `_loadToken` para restaurar uma lista encadeada diretamente no barramento compartilhado de uma fábrica externa `HashedLinkedListFactory`.

- **Parâmetros**:
  - `_loadToken` (`symbol`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser exatamente `_loadToken`.
    - Valor padrão: Nenhum.
  - `serializedData` (`Buffer|Uint8Array`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Pacote CBOR válido.
    - Valor padrão: Nenhum.
  - `options` (`{ cursors?: boolean }`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhum.
    - Valor padrão: `{ cursors: false }`.
  - `sharedMemory` (`Balloc`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Mutável.
    - Restrições: Instância ativa de `Balloc`.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `HashedLinkedList`.
  - Significado: Instância reconstruída vinculada à memória compartilhada informada.
  - Garantias: Não instancia novo `Balloc`.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. `arg1 === _loadToken`.

- **Pós-condições**:
  1. Instância alocada dentro do espaço do `sharedMemory` fornecido.

- **Efeitos Colaterais**:
  1. Alocações e cargas efetuadas no `sharedMemory`.

- **Comportamento e Transições de Estado**:
  1. `[DUMP + FÁBRICA]` → `load(_loadToken, ...)` → `[LISTA RESTAURADA ACOPLADA]`.

- **Invariantes Preservados**:
  1. Integridade do subsistema de memória da fábrica.

- **Condições Impeditivas**:
  1. Formato ou versão CBOR inválidos (lança `TypeError`).

- **Tratamento de Falhas**:
  - Mecanismo: Exceção (`TypeError`).
  - Recuperação: Não Existe.
  - Estado após falha: Abortado.

- **Interações e Dependências**:
  1. Utilizado pela fábrica em `HashedLinkedListFactory.prototype.loadHashedLinkedList()`.

- **Complexidade**:
  - Temporal: O(n).
  - Espacial: O(n).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Nova instância acoplada à fábrica retornada.

- **Casos-Limite**:
  1. Ocorre lançamento de `TypeError` direto (não envelopado) em caso de cabeçalho divergente.

- **Rastreabilidade**:
  - Requisito: Desserialização vinculada a barramento comum.
  - Decisão arquitetural: Sobrecarga discriminada por token Symbol.
  - Implementação: Linha 549.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
static load(arg1, arg2, arg3, arg4) {
    if (arg1 === _loadToken) {
        return new HashedLinkedList(arg1, arg2, arg3 ?? { cursors: false }, arg4);
    }

    return new HashedLinkedList(HashedLinkedList.#token, arg1, arg2 ?? { cursors: false });
}
```

---

### 1.3. Propriedades públicas

#### `get current`

- **Identificação**:
  - Categoria: Consulta.
  - Visibilidade: Público.
  - Natureza: Consultivo.
  - Dependências internas: `hashTable`.

- **Operação**:
  Retorna o valor contido no nó sobre o qual o cursor ativo está atualmente posicionado. Se o cursor estiver desposicionado (`#cursor === UNKNOWN`), retorna `undefined`. Caso contrário, retorna o valor mapeado na `hashTable` para o índice numérico do cursor ativo.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor do elemento atual do cursor ou `undefined` se desposicionado.
  - Garantias: Nenhuma modificação de estado.
  - Ausência de retorno: Possível (`undefined`).

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Nenhuma.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. `#cursor === UNKNOWN` → retorna `undefined`.
  2. `#cursor !== UNKNOWN` → retorna `this.hashTable[this.#cursor]`.

- **Invariantes Preservados**:
  1. Invariância total do sistema.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Não Existe.
  - Recuperação: Não Existe.
  - Estado após falha: Não Aplicável.

- **Interações e Dependências**:
  1. Acesso à propriedade `#cursor` e leitura em `this.hashTable`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Valor imediatamente retornado na leitura da propriedade.

- **Casos-Limite**:
  1. Leitura logo após instanciar a lista: retorna `undefined`.

- **Rastreabilidade**:
  - Requisito: Acesso ao foco atual do iterador.
  - Decisão arquitetural: Leitura direta na tabela hash.
  - Implementação: Linha 565.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
get current() {
    return this.#cursor === UNKNOWN ? undefined : this.hashTable[this.#cursor];
}
```

---

#### `get head`

- **Identificação**:
  - Categoria: Consulta.
  - Visibilidade: Público.
  - Natureza: Consultivo.
  - Dependências internas: `hashTable`.

- **Operação**:
  Retorna o valor contido no primeiro nó da lista (`head`). Não altera a posição do cursor ativo nem depende de sua posição. Se a lista estiver vazia (`#head === UNKNOWN`), retorna `undefined`.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor do primeiro nó ou `undefined` se a lista estiver vazia.
  - Garantias: Nenhuma alteração no estado da lista.
  - Ausência de retorno: Possível (`undefined`).

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Nenhuma.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. `#head === UNKNOWN` → retorna `undefined`.
  2. `#head !== UNKNOWN` → retorna `this.hashTable[this.#head]`.

- **Invariantes Preservados**:
  1. Invariância total.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Não Existe.
  - Recuperação: Não Existe.
  - Estado após falha: Não Aplicável.

- **Interações e Dependências**:
  1. Acesso ao campo privado `#head` e leitura na `this.hashTable`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Inspeção imediata do primeiro elemento da lista.

- **Casos-Limite**:
  1. Lista vazia: retorna `undefined`.

- **Rastreabilidade**:
  - Requisito: Acesso ao topo da lista encadeada.
  - Decisão arquitetural: Indexação direta do índice cabeça na tabela hash.
  - Implementação: Linha 577.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
get head() {
    return this.#head === UNKNOWN ? undefined : this.hashTable[this.#head];
}
```

---

#### `get tail`

- **Identificação**:
  - Categoria: Consulta.
  - Visibilidade: Público.
  - Natureza: Consultivo.
  - Dependências internas: `hashTable`.

- **Operação**:
  Retorna o valor contido no último nó da lista encadeada (`tail`). Não depende nem modifica a posição do cursor ativo. Se a lista estiver vazia (`#tail === UNKNOWN`), retorna `undefined`.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor do último nó ou `undefined` se a lista estiver vazia.
  - Garantias: Nenhuma modificação no estado estrutural.
  - Ausência de retorno: Possível (`undefined`).

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Nenhuma.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. `#tail === UNKNOWN` → retorna `undefined`.
  2. `#tail !== UNKNOWN` → retorna `this.hashTable[this.#tail]`.

- **Invariantes Preservados**:
  1. Invariância total.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Não Existe.
  - Recuperação: Não Existe.
  - Estado após falha: Não Aplicável.

- **Interações e Dependências**:
  1. Acesso ao campo privado `#tail` e indexação em `this.hashTable`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Inspeção imediata do nó cauda da lista.

- **Casos-Limite**:
  1. Em lista com apenas um item, `head` e `tail` retornam valores idênticos.

- **Rastreabilidade**:
  - Requisito: Acesso à extremidade final da lista.
  - Decisão arquitetural: Cache do índice da cauda em campo privado `#tail`.
  - Implementação: Linha 589.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
get tail() {
    return this.#tail === UNKNOWN ? undefined : this.hashTable[this.#tail];
}
```

---

#### `get isCyclic`

- **Identificação**:
  - Categoria: Consulta.
  - Visibilidade: Público.
  - Natureza: Predicado.
  - Dependências internas: Nenhuma.

- **Operação**:
  Retorna um valor booleano indicando se a lista está operando em modo de navegação cíclica (`true`) ou linear convencional (`false`).

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` se o modo cíclico estiver habilitado; caso contrário, `false`.
  - Garantias: Reflete estritamente o valor do campo `#cyclic`.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Nenhuma.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. Consulta idempotente de campo privado.

- **Invariantes Preservados**:
  1. Invariância total.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Não Existe.
  - Recuperação: Não Existe.
  - Estado após falha: Não Aplicável.

- **Interações e Dependências**:
  1. Leitura direta de `#cyclic`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Retorno booleano direto.

- **Casos-Limite**:
  1. N/A.

- **Rastreabilidade**:
  - Requisito: Inspeção de topologia cíclica.
  - Decisão arquitetural: Getter somente leitura para proteção do campo privado `#cyclic`.
  - Implementação: Linha 601.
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
  - Dependências internas: `dataBus.occupied()`.

- **Operação**:
  Calcula dinamicamente e retorna a quantidade de nós logicamente presentes na lista encadeada. O valor é determinado subtraindo o total de identificadores de nós reciclados (presentes em `freeStack`) da quantidade total de posições alocadas em `idxNext`.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `number`.
  - Significado: Número inteiro representando a contagem exata de elementos ativos na lista.
  - Garantias: `length >= 0` em qualquer estado válido.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Nenhuma.

- **Efeitos Colaterais**:
  1. Nenhum.

- **Comportamento e Transições de Estado**:
  1. Consulta idempotente calculada a partir dos contadores de ocupação de memória.

- **Invariantes Preservados**:
  1. `length === dataBus.occupied(idxNext) - dataBus.occupied(freeStack)`.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Não Existe.
  - Recuperação: Não Existe.
  - Estado após falha: Não Aplicável.

- **Interações e Dependências**:
  1. Invocação de `this.dataBus.occupied()` sobre os descritores `idxNext` e `freeStack`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Contagem imediata da cardinalidade da lista.

- **Casos-Limite**:
  1. Em lista vazia, ambas as estruturas resultam em saldo zero (`0 - 0 = 0`).

- **Rastreabilidade**:
  - Requisito: Consulta de cardinalidade da coleção.
  - Decisão arquitetural: Cálculo instantâneo via métricas dos blocos Balloc, sem contador incremental redundante.
  - Implementação: Linha 612.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
get length() {
    return this.dataBus.occupied(this.idxNext) - this.dataBus.occupied(this.freeStack);
}
```

---

## 2. Classes acessórias

### `HashedLinkedListFactory`

- **Descrição da atividade fim e arquitetura da classe**:
  A classe `HashedLinkedListFactory` atua como um gerenciador de alocação compartilhada (Facade / Factory), mantendo uma instância unificada de `Balloc` com suporte a palavras `32u`. Sua responsabilidade primordial é criar e restaurar instâncias de `HashedLinkedList` que compartilham a mesma arena de memória nativa contígua. Essa arquitetura viabiliza agrupamento de dados, otimização de cache de memória e redução drástica do overhead estrutural que ocorreria caso cada lista instancia-se seu próprio alocador isolado.

#### 2.1. Constructor

##### `constructor(memSize = 128, metadataSize = 64)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Construtor.
  - Dependências internas: `Balloc`.

- **Operação**:
  Inicializa a fábrica instanciando o subsistema de memória `Balloc` compartilhado (`this.memory`) com a capacidade inicial e a reserva de metadados especificadas, operando com palavras inteiras sem sinal de 32 bits (`"32u"`).

- **Parâmetros**:
  - `memSize` (`number`):
    - Obrigatório: Não.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Número inteiro positivo.
    - Valor padrão: `128`.
  - `metadataSize` (`number`):
    - Obrigatório: Não.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Número inteiro positivo.
    - Valor padrão: `64`.

- **Retorno**:
  - Tipo: `HashedLinkedListFactory`.
  - Significado: Instância de fábrica configurada com sua arena de memória compartilhada.
  - Garantias: `this.memory` é uma instância operacional de `Balloc`.
  - Ausência de retorno: Não Aplicável.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. Propriedade pública `memory` exposta e inicializada.

- **Efeitos Colaterais**:
  1. Aloca memória no heap via nova instância de `Balloc`.

- **Comportamento e Transições de Estado**:
  1. `[NÃO EXISTENTE]` → `new HashedLinkedListFactory()` → `[FÁBRICA INICIALIZADA]`.

- **Invariantes Preservados**:
  1. `this.memory.wordType === '32u'`.

- **Condições Impeditivas**:
  1. Parâmetros inválidos para instanciação do `Balloc`.

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de erro do construtor de `Balloc`.
  - Recuperação: Não Existe.
  - Estado após falha: Não construído.

- **Interações e Dependências**:
  1. `new Balloc(memSize, "32u", metadataSize)`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Propriedade `this.memory` acessível publicamente.

- **Casos-Limite**:
  1. N/A.

- **Rastreabilidade**:
  - Requisito: Centralização de arena Balloc compartilhada.
  - Decisão arquitetural: Gerenciamento unificado de alocações via classe Factory.
  - Implementação: Linha 627.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
constructor(memSize = 128, metadataSize = 64) {
    this.memory = new Balloc(memSize, "32u", metadataSize);
}
```

---

#### 2.2. Métodos públicos

##### `createHashedLinkedList(cyclic = false)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Fábrica.
  - Dependências internas: `_factoryToken`, `HashedLinkedList`.

- **Operação**:
  Instancia e retorna uma nova lista encadeada `HashedLinkedList` vinculada diretamente ao barramento de memória `this.memory` mantido pela fábrica. Transmite o token interno `_factoryToken` ao construtor para acionar a inicialização compartilhada.

- **Parâmetros**:
  - `cyclic` (`boolean`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Booleano indicando modo cíclico.
    - Valor padrão: `false`.

- **Retorno**:
  - Tipo: `HashedLinkedList`.
  - Significado: Nova lista encadeada acoplada à memória compartilhada da fábrica.
  - Garantias: Blocos da lista são alocados no `this.memory` da fábrica.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. A fábrica deve conter `this.memory` funcional.

- **Pós-condições**:
  1. A nova lista possui seus descritores alocados na memória compartilhada.

- **Efeitos Colaterais**:
  1. Alocações efetuadas no objeto `this.memory`.

- **Comportamento e Transições de Estado**:
  1. `[FÁBRICA]` → `createHashedLinkedList(cyclic)` → `[NOVA LISTA CONECTADA]`.

- **Invariantes Preservados**:
  1. A lista criada compartilha o mesmo ciclo de vida de memória da fábrica.

- **Condições Impeditivas**:
  1. Esgotamento de capacidade no `this.memory`.

- **Tratamento de Falhas**:
  - Mecanismo: Propagação de exceção.
  - Recuperação: Não Existe.
  - Estado após falha: Preservado.

- **Interações e Dependências**:
  1. Invocação de `new HashedLinkedList(_factoryToken, cyclic, this.memory)`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Retorno de instância de `HashedLinkedList` válida.

- **Casos-Limite**:
  1. Múltiplas listas criadas a partir da mesma fábrica dividem a capacidade total do barramento.

- **Rastreabilidade**:
  - Requisito: Criação padronizada de listas sob memória compartilhada.
  - Decisão arquitetural: Uso de token privado para acoplamento fábrica-lista.
  - Implementação: Linha 639.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
createHashedLinkedList(cyclic = false) {
    return new HashedLinkedList(_factoryToken, cyclic, this.memory);
}
```

---

##### `loadHashedLinkedList(data, options = { cursors: false })`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Transformador / Fábrica.
  - Dependências internas: `_loadToken`, `HashedLinkedList.load()`.

- **Operação**:
  Reconstitui uma `HashedLinkedList` a partir de um pacote binário CBOR previamente gerado por `dump()`, carregando todos os blocos de índices diretamente no barramento de memória compartilhado da fábrica (`this.memory`). Delega a reconstrução para o método estático `HashedLinkedList.load()` passando o token interno `_loadToken`.

- **Parâmetros**:
  - `data` (`Buffer|Uint8Array`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Pacote CBOR contendo estrutura serializada compatível.
    - Valor padrão: Nenhum.
  - `options` (`{ cursors?: boolean }`):
    - Obrigatório: Não.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Configuração de restauração de cursores.
    - Valor padrão: `{ cursors: false }`.

- **Retorno**:
  - Tipo: `HashedLinkedList`.
  - Significado: Instância reconstruída acoplada ao barramento da fábrica.
  - Garantias: Estrutura completamente funcional operando sobre o `this.memory` fornecido.
  - Ausência de retorno: Impossível.

- **Pré-condições**:
  1. Pacote CBOR com formato e versão válidos.

- **Pós-condições**:
  1. Índices da lista são inseridos no `this.memory` da fábrica.

- **Efeitos Colaterais**:
  1. Carregamento de blocos no barramento `this.memory`.

- **Comportamento e Transições de Estado**:
  1. `[BUFFER CBOR + FÁBRICA]` → `loadHashedLinkedList(buf)` → `[LISTA RESTAURADA NA FÁBRICA]`.

- **Invariantes Preservados**:
  1. A integridade dos demais dados presentes em `this.memory` é preservada.

- **Condições Impeditivas**:
  1. Cabeçalho de formato incompatível ou versão diferente de 1 (lança `TypeError`).

- **Tratamento de Falhas**:
  - Mecanismo: Exceção (`TypeError`).
  - Recuperação: Verificar integridade do pacote CBOR.
  - Estado após falha: Abortado sem modificação de referências na fábrica.

- **Interações e Dependências**:
  1. `HashedLinkedList.load(_loadToken, data, options, this.memory)`.

- **Complexidade**:
  - Temporal: O(n).
  - Espacial: O(n).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Instância retornada pronta para navegação.

- **Casos-Limite**:
  1. Pacote corrompido provoca lançamento imediato de exceção.

- **Rastreabilidade**:
  - Requisito: Desserialização de snapshot na memória de uma fábrica.
  - Decisão arquitetural: Integração direta via delegador estático e token de carga.
  - Implementação: Linha 651.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
loadHashedLinkedList(data, options = { cursors: false, }) {
    return HashedLinkedList.load(_loadToken, data, options, this.memory);
}
```

---

### `HashedLinkedListDeserializationError`

- **Descrição da atividade fim e arquitetura da classe**:
  Classe de erro especializada derivada de `Error`. Sua responsabilidade é fornecer discriminação taxonômica estrita para falhas que ocorrem durante o processo de decodificação binária CBOR, validação de cabeçalhos de empacotamento ou integridade de dados na restauração autônoma de uma `HashedLinkedList`.

#### 2.1. Constructor

##### `constructor(message, options)`

- **Identificação**:
  - Categoria: Construção.
  - Visibilidade: Público.
  - Natureza: Construtor.
  - Dependências internas: `super(message, options)`.

- **Operação**:
  Inicializa o objeto de erro encapsulando a mensagem descritiva da falha e as opções adicionais da especificação ECMAScript, permitindo encadear a causa original do erro através da propriedade `cause`.

- **Parâmetros**:
  - `message` (`string`):
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Mensagem textual explicativa.
    - Valor padrão: Nenhum.
  - `options` (`ErrorOptions`):
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Objeto compatível contendo opcionalmente a chave `cause`.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `HashedLinkedListDeserializationError`.
  - Significado: Instância de erro com rastreabilidade de causa raiz.
  - Garantias: Conexão estrita com a hierarquia nativa de `Error`.
  - Ausência de retorno: Não Aplicável.

- **Pré-condições**:
  1. Nenhuma.

- **Pós-condições**:
  1. `this.message` e `this.cause` configurados conforme parâmetros.

- **Efeitos Colaterais**:
  1. Captura de stack trace pelo runtime.

- **Comportamento e Transições de Estado**:
  1. Instanciação e encadeamento de exceção.

- **Invariantes Preservados**:
  1. `this instanceof Error === true`.

- **Condições Impeditivas**:
  1. Nenhuma.

- **Tratamento de Falhas**:
  - Mecanismo: Não Existe.
  - Recuperação: Não Existe.
  - Estado após falha: Não Aplicável.

- **Interações e Dependências**:
  1. Construtor nativo de `Error`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Observabilidade**:
  1. Exceção disponível para captura em blocos `try/catch` com campo `cause` preservado.

- **Casos-Limite**:
  1. N/A.

- **Rastreabilidade**:
  - Requisito: Tratamento de exceções específicas de carga binária.
  - Decisão arquitetural: Especialização de classe com suporte a cause encadeado.
  - Implementação: Linha 672.
  - Testes: Não Existem.

- **Código Fonte**:
```javascript
constructor(message, options) {
  super(message, options);
}
```

---

## Apêndice

### A. Contratos relevantes para os testes

1. **Contrato de Inserção e Cardinalidade**:
   - Ao instanciar uma lista vazia, `length` deve ser obrigatoriamente 0, e `head`, `tail` e `current` devem retornar `undefined`.
   - Toda chamada a `insert(v)` ou `insertFirst(v)` deve retornar exatamente `v` e incrementar `length` em 1.
   - Em lista com um único item, `head` e `tail` devem retornar referências idênticas ao mesmo item.

2. **Contrato de Remoção (`delete` e `deleteFirst`)**:
   - `delete()` deve falhar retornando `undefined` se o cursor ativo for `UNKNOWN` ou se o cursor estiver sobre a cauda (`tail`).
   - `deleteFirst()` em lista vazia deve retornar `undefined`. Ao excluir o último elemento remanescente, deve redefinir `head`, `tail` e `cursor` para `UNKNOWN`.
   - `delete()` e `deleteFirst()` devem reencadear ou atualizar os cursores ativos que apontavam para o nó removido através de `#updateCursors()`.

3. **Contrato do Ciclo de Iteração (`next`, `peek`, `reset`)**:
   - Estando o cursor em `UNKNOWN`, a primeira chamada a `next()` deve posicionar o cursor em `head` e retornar `true`.
   - Em lista com modo cíclico desativado (`isCyclic === false`), ao atingir `tail`, chamadas subsequentes a `next()` devem retornar `false` e manter o cursor sobre `tail`.
   - Em modo cíclico ativado (`isCyclic === true`), ao atingir `tail`, a chamada a `next()` deve mover o cursor para `head` e retornar `true`.
   - `peek()` deve prever o retorno de `next()` sem jamais mutar o cursor ativo.
   - `reset()` deve forçar o cursor ativo de volta para `UNKNOWN`, fazendo com que `current` retorne `undefined`.

4. **Contrato de Múltiplos Cursores**:
   - O cursor de índice `0` é fixo, não pode ser excluído (`deleteCursor(0)` retorna `false`).
   - A exclusão do cursor ativo atual força a reversão automática do foco para o cursor `0`.
   - O método `setCursor()` deve persistir a posição atual do cursor desativado antes de carregar o estado do novo cursor ativo selecionado.
   - A clonagem de cursores via `cloneCursor()` deve gerar um novo identificador desacoplado com posição de navegação idêntica.

5. **Contrato de Serialização e Desserialização**:
   - `dump()` gera um buffer binário CBOR compatível contendo metadados, tabela hash e blocos do Balloc.
   - Carga autônoma via `HashedLinkedList.load()` encapsula erros em `HashedLinkedListDeserializationError`.
   - Carga via fábrica (`factory.loadHashedLinkedList()`) lança `TypeError` caso o dump não seja compatível.
   - Se a opção `{ cursors: true }` não for explicitamente passada, o estado de navegação é reinicializado com cursor desposicionado (`UNKNOWN`).

### B. Ambiguidades e inconsistências

1. **Inconsistência de Tratamento de Exceções na Desserialização**:
   - Na reconstrução autônoma (`arg1 === HashedLinkedList.#token`), qualquer erro gerado pela validação ou decodificação CBOR é capturado por um bloco `try/catch` e relançado como uma instância de `HashedLinkedListDeserializationError` contendo a propriedade `cause`.
   - Em contrapartida, no caminho acionado via fábrica externa (`arg1 === _loadToken`), a validação lança diretamente um `TypeError("Formato de dump inválido.")` sem encapsulamento na classe customizada de erro, gerando divergência na tipagem das falhas capturadas pelo consumidor da API.

2. **Divergência de Mensagens e Tipagem de Validação de Pacote**:
   - No caminho autônomo, pacotes com `format` divergente disparam `TypeError` e versões diferentes de `1` disparam `RangeError` (ambos envelopados posteriormente em `HashedLinkedListDeserializationError`). A mensagem contém o erro de digitação `"rebecida"` em vez de `"recebida"`.
   - No caminho da fábrica (`_loadToken`), ambos os casos são unificados em um único lançamento de `TypeError("Formato de dump inválido.")`.

3. **Comportamento Assimétrico de Validação de Argumentos no Construtor**:
   - Na chamada autônoma direta (`new HashedLinkedList(...)`), se o primeiro argumento não for `boolean`, `null` ou `undefined`, um `TypeError("O argumento deve ser boolean, null ou undefined.")` é lançado.
   - Já no construtor da fábrica (`new HashedLinkedListFactory(...)`), nenhuma validação explícita de tipos é executada sobre `memSize` ou `metadataSize`, dependendo integralmente das restrições internas da biblioteca `Balloc`.

4. **Propriedade Pública Exposta na Factory**:
   - A classe `HashedLinkedListFactory` define `this.memory` como uma propriedade pública desprotegida, permitindo modificação ou corrupção externa direta da arena de memória compartilhada pelas listas.

### C. Artefatos não documentados

1. **Tokens Simbólicos Privados do Módulo (`_factoryToken`, `_loadToken`)**:
   - **Motivação**: São símbolos declarados no escopo do arquivo JavaScript com finalidade estritamente interna de controle de acesso entre as classes `HashedLinkedList` e `HashedLinkedListFactory`. Não são exportados e não integram a superfície pública da API acessível a consumidores externos.

2. **Constantes Sentinelas Internas (`UNKNOWN`, `DISABLED`)**:
   - **Motivação**: Representam valores sentinelas internos do protocolo de endereçamento (`0xFFFFFFFF` e `0xFFFFFFFE`, respectivamente) utilizados nas palavras `32u` do barramento para indicar ponteiro nulo e cursor inativo. Não são expostas na API pública.