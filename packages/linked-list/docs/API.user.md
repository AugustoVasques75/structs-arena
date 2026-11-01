## 1. `LinkedList`

- **Descrição**:
  A classe `LinkedList` disponibiliza uma implementação de lista simplesmente encadeada de alto desempenho, desenhada para operar com eficiência sobre buffers de memória contígua e linear gerenciados pela biblioteca `Balloc`. Ao invés de empregar referências diretas de objetos dinâmicos em heap gerenciado pelo coletor de lixo (GC) do motor de execução, a lista projeta nós lógicos e topologias de encadeamento sobre barramentos binários tipados. A arquitetura sustenta alocação contígua e sequencial com reaproveitamento de nós via pilha LIFO de reciclagem interna, minimiza pausas de desalocação, oferece controle refinado de múltiplos cursores de travessia concorrentes e permite serialização e restauração instantânea em representação binária estruturada via `cbor-x`.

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
 │    ├── constructor (Construção Pública Inicial)
 │    └── constructor (Restauração Interna Privilegiada)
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

- **Descrição**: 
Inicializa uma nova lista encadeada alocada sobre barramentos de memória binária linear. Configura o comportamento estrutural da lista (linear ou cíclico), aloca os descritores contíguos para o armazenamento de dados e encadeamento topológico, e inicia o cursor primário desposicionado.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `cyclic` (`boolean`): Define se a lista deve se comportar de maneira cíclica (conectando o fim de volta ao início durante navegações) ou linear.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo (valores nulos ou indefinidos são tratados como `false`).
    - Mutabilidade: Imutável.
    - Restrições: Se fornecido e não-nulo, deve ser estritamente do tipo primitivo booleano.
    - Valor padrão: `false`.
  - `memSize` (`number`): Capacidade inicial em bytes reservada no barramento de dados.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo (repassado ao padrão da memória alocadora).
    - Mutabilidade: Imutável.
    - Restrições: Inteiro positivo maior que zero.
    - Valor padrão: `128`.
  - `bucketSize` (`string`): Tipo primitivo de representação numérica das palavras do barramento de dados (`8i`, `8u`, `16i`, `16u`, `32i`, `32u`, `32f`, `64i`, `64u`, `64f`).
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Formato de palavra válido aceito pelo alocador `Balloc`.
    - Valor padrão: `"32u"`.
  - `metadataSize` (`number`): Quantidade de bytes alocada para os cabeçalhos de controle da memória contígua.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Inteiro não negativo.
    - Valor padrão: `64`.
  - `memory` (`Balloc`): Instância externa compartilhada do alocador de memória na qual o barramento de valores deve ser criado.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Mutável.
    - Restrições: Instância válida do alocador `Balloc` compatível.
    - Valor padrão: `undefined`.

- **Retorno**:
  - Tipo: `LinkedList`.
  - Significado: Nova instância de lista encadeada inicializada e em estado vazio.
  - Garantias: Instância alocada com tamanho inicial 0, cursores registrados e sentinelas posicionadas.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `TypeError`: Lançado se o argumento `cyclic` for definido, não nulo e diferente do tipo `boolean`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1) relativo à pré-alocação dos buffers.
  - Amortizada: Não aplicável.

- **Exemplo**:
  ```javascript
  // Criação de lista encadeada simples com valores padrão (inteiros de 32 bits)
  const list = new LinkedList();

  // Criação de lista cíclica configurada para floats de 64 bits
  const cyclicList = new LinkedList(true, 256, "64f");
  ```

---

#### `constructor(token, datapack, options = { cursors: false }, memory = undefined)`

- **Descrição**: 
Construtor de uso interno privilegiado, invocado para reconstruir e restaurar o estado completo de uma lista encadeada a partir de um pacote serializado em formato CBOR. Esta ramificação é selecionada exclusivamente quando o primeiro argumento corresponde ao símbolo de segurança interno da classe.

- **Visibilidade**: Interno.

- **Parâmetros**:
  - `token` (`symbol`): Símbolo restrito da classe utilizado como autorização de desserialização.
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser rigorosamente idêntico ao identificador privado de autorização da classe.
    - Valor padrão: Nenhum.
  - `datapack` (`Uint8Array` | `Buffer`): Fluxo binário CBOR previamente emitido por `dump()` contendo dados e metadados estruturais.
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Buffer codificado conforme as convenções da biblioteca para a versão 1 da lista encadeada.
    - Valor padrão: Nenhum.
  - `options` (`{ cursors?: boolean }`): Objeto de parametrização definindo se a topologia dos cursores deve ser restaurada.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Objeto com chave booleana opcional `cursors`.
    - Valor padrão: `{ cursors: false }`.
  - `memory` (`Balloc`): Barramento compartilhado opcional sobre o qual carregar os blocos de dados.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Mutável.
    - Restrições: Instância válida de `Balloc`.
    - Valor padrão: `undefined`.

- **Retorno**:
  - Tipo: `LinkedList`.
  - Significado: Instância reconstruída com dados e ponteiros restaurados.
  - Garantias: Integridade completa dos encadeamentos persistidos.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `LinkedListDeserializationError`: Lançado caso o buffer esteja corrompido, o cabeçalho declare formato diferente de `"LinkedList"` ou a versão da estrutura seja incompatível com `1`.

- **Complexidade**:
  - Temporal: O(n), onde n é a quantidade de bytes do pacote serializado.
  - Espacial: O(n) proporcional aos blocos restaurados nos alocadores.
  - Amortizada: Não aplicável.

- **Exemplo**:
  ```javascript
  // Invocação direta restrita à classe; para uso público, utilize LinkedList.load()
  const restored = LinkedList.load(savedBuffer, { cursors: true });
  ```

---

### 1.2. Métodos públicos

#### `insert(value)`

- **Descrição**: 
Insere um novo elemento no final (cauda) da lista encadeada. Se a lista estiver vazia, define tanto a cabeça quanto a cauda para o novo nó. Caso a lista já possua elementos, encadeia a cauda atual ao novo nó e move a referência de cauda para o novo elemento. Não altera a posição dos cursores existentes.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `value` (`*`): Valor primitivo a ser armazenado no nó criado.
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser conversível para o tipo numérico especificado no barramento de dados.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Retorna o próprio valor inserido.
  - Garantias: Confirma a inserção bem-sucedida do nó na lista.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Propaga falhas de alocação de memória caso o alocador contíguo atinja seu limite máximo.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1) amortizado.
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  list.insert(10);
  list.insert(20);
  console.log(list.tail); // 20
  console.log(list.length); // 2
  ```

---

#### `insertFirst(value)`

- **Descrição**: 
Insere um novo elemento no início (cabeça) da lista encadeada. Se a lista estiver vazia, delega a operação para o método `insert`. Caso contrário, conecta o novo nó como antecessor da cabeça atual e atualiza a referência de cabeça da lista para o novo elemento.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `value` (`*`): Valor a ser alocado e posicionado na primeira posição da lista.
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve atender à compatibilidade do tipo numérico do barramento de dados.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Retorna o próprio valor inserido.
  - Garantias: O nó é alocado e se torna imediatamente o primeiro elemento da lista.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Propaga eventuais falhas de expansão de memória do alocador subjacente.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1) amortizado.
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  list.insert(20);
  list.insertFirst(10);
  console.log(list.head); // 10
  console.log(list.tail); // 20
  ```

---

#### `set(value)`

- **Descrição**: 
Atualiza o conteúdo do nó atualmente apontado pelo cursor ativo da lista. Não realiza mutação estrutural nem afeta a posição de ponteiros na coleção. Caso o cursor ativo esteja desposicionado, nenhuma escrita ocorre.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `value` (`*`): Novo valor a ser gravado no nó selecionado.
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser compatível com a representação de dados da lista.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: Retorna `true` se o valor foi gravado com sucesso no nó apontado pelo cursor ativo; `false` se o cursor ativo estiver desposicionado.
  - Garantias: Não introduz ou remove nós da lista.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Nenhuma exceção documentada em condições normais de operação.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  list.insert(10);
  list.next(); // posiciona cursor no nó 10
  list.set(99); // atualiza de 10 para 99
  console.log(list.current); // 99
  ```

---

#### `delete()`

- **Descrição**: 
Remove da lista o elemento situado imediatamente após o nó apontado pelo cursor ativo. Redireciona o encadeamento para pular o elemento excluído, atualiza a cauda se o excluído for o último nó, remapeia cursores que apontavam para o nó descartado e recicla a posição de memória desalocada para reuso futuro.

- **Visibilidade**: Público.

- **Parâmetros**:
  - _

- **Retorno**:
  - Tipo: `*`.
  - Significado: O valor previamente contido no nó removido, ou `undefined` se a exclusão for impossibilitada por o cursor estar desposicionado ou já estar posicionado na cauda da lista.
  - Garantias: Reduz o comprimento da lista em 1 unidade em caso de sucesso.
  - Ausência de retorno: Possível (retorna `undefined`).

- **Erros**:
  - `_`: Nenhuma exceção explícita lançada.

- **Complexidade**:
  - Temporal: O(c), onde c é a quantidade total de cursores registrados na lista.
  - Espacial: O(1) amortizado.
  - Amortizada: O(c).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  list.insert(10);
  list.insert(20);
  list.insert(30);
  list.next(); // cursor aponta para 10
  const deleted = list.delete(); // remove o nó seguinte (20)
  console.log(deleted); // 20
  console.log(list.length); // 2
  ```

---

#### `deleteFirst()`

- **Descrição**: 
Remove e desaloca o primeiro elemento (`head`) da lista. Remapeia qualquer cursor apontado para a cabeça para o novo nó inicial, ajusta a cauda caso o elemento removido seja o único existente na coleção e disponibiliza a posição de memória liberada para reciclagem imediata.

- **Visibilidade**: Público.

- **Parâmetros**:
  - _

- **Retorno**:
  - Tipo: `*`.
  - Significado: O valor previamente alocado na cabeça da lista, ou `undefined` caso a lista esteja vazia.
  - Garantias: O segundo nó torna-se a nova cabeça da lista; a extensão da lista é decrementada em 1 unidade.
  - Ausência de retorno: Possível (retorna `undefined`).

- **Erros**:
  - `_`: Nenhuma exceção explícita lançada.

- **Complexidade**:
  - Temporal: O(c), onde c é o número de cursores ativos registrados na lista.
  - Espacial: O(1) amortizado.
  - Amortizada: O(c).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  list.insert(10);
  list.insert(20);
  const first = list.deleteFirst();
  console.log(first); // 10
  console.log(list.head); // 20
  ```

---

#### `next()`

- **Descrição**: 
Avança a posição do cursor ativo da lista para o nó subsequente. Caso o cursor ativo esteja desposicionado, avança-o para o nó de cabeça (`head`). Em listas lineares, retorna `false` caso o cursor já esteja na cauda. Em listas cíclicas, ao atingir a cauda, retorna `true` e redireciona o cursor novamente para a cabeça da lista.

- **Visibilidade**: Público.

- **Parâmetros**:
  - _

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` se o cursor avançou para um nó válido; `false` se a lista estiver vazia ou se o cursor já estiver no final de uma lista linear.
  - Garantias: Em caso de retorno `true`, o getter `current` refletirá o valor do nó atingido.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Nenhuma exceção explícita lançada.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  list.insert(10);
  list.insert(20);
  while (list.next()) {
    console.log(list.current);
  }
  // Saída:
  // 10
  // 20
  ```

---

#### `peek()`

- **Descrição**: 
Inspeciona e retorna o valor contido no próximo nó elegível da travessia sem modificar a posição de nenhum cursor. Se o cursor estiver desposicionado, examina a cabeça. Se estiver na cauda de uma lista linear, retorna `undefined`. Se estiver na cauda de uma lista cíclica, retorna o valor da cabeça.

- **Visibilidade**: Público.

- **Parâmetros**:
  - _

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor do elemento seguinte na sequência de navegação, ou `undefined` caso não haja próximo nó ou a lista esteja vazia.
  - Garantias: Não provoca mutações de estado na lista ou nos cursores.
  - Ausência de retorno: Possível (retorna `undefined`).

- **Erros**:
  - `_`: Nenhuma exceção explícita lançada.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  list.insert(10);
  list.insert(20);
  list.next(); // cursor aponta para 10
  console.log(list.peek()); // 20 (cursor permanece em 10)
  console.log(list.current); // 10
  ```

---

#### `reset()`

- **Descrição**: 
Redefine o cursor ativo da lista de volta para o estado desposicionado. Com isso, uma invocação posterior de `current` resultará em `undefined`, e a próxima chamada a `next()` reiniciará a navegação a partir do nó de cabeça.

- **Visibilidade**: Público.

- **Parâmetros**:
  - _

- **Retorno**:
  - Tipo: `void`.
  - Significado: Ausência de retorno de valor.
  - Garantias: O cursor ativo é desvinculado de qualquer nó.
  - Ausência de retorno: Sim.

- **Erros**:
  - `_`: Nenhuma exceção explícita lançada.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  list.insert(10);
  list.next();
  console.log(list.current); // 10
  list.reset();
  console.log(list.current); // undefined
  ```

---

#### `clear(cyclic = this.#cyclic)`

- **Descrição**: 
Esvazia a lista encadeada integralmente, liberando todos os blocos contíguos de dados, índices e pilhas de cursores de volta ao alocador de memória. Dispara a compactação por coleta de lixo interna dos barramentos (`gc`), recria as estruturas com alocação limpa, restabelece o cursor padrão desposicionado e permite redefinir opcionalmente o comportamento cíclico da lista.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `cyclic` (`boolean`): Novo comportamento cíclico atribuído à lista após a limpeza.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Booleano.
    - Valor padrão: Valor da configuração cíclica atual da instância.

- **Retorno**:
  - Tipo: `void`.
  - Significado: Nenhum retorno útil.
  - Garantias: Extensão da lista zerada, ponteiros de cabeça e cauda desconfigurados, cursores secundários eliminados.
  - Ausência de retorno: Sim.

- **Erros**:
  - `_`: Propaga falhas originadas pelos barramentos de memória subjacentes.

- **Complexidade**:
  - Temporal: O(m), dependente do custo da compactação de blocos (`gc`) do alocador.
  - Espacial: O(1).
  - Amortizada: O(m).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  list.insert(10);
  list.insert(20);
  list.clear();
  console.log(list.length); // 0
  console.log(list.head); // undefined
  ```

---

#### `createCursor()`

- **Descrição**: 
Aloca e registra um novo cursor independente para travessia concorrente na mesma lista. Reutiliza preferencialmente identificadores de cursores excluídos via reciclagem interna; caso não haja identificadores livres, expande a pilha de cursores. O novo cursor inicia desposicionado.

- **Visibilidade**: Público.

- **Parâmetros**:
  - _

- **Retorno**:
  - Tipo: `number`.
  - Significado: Identificador numérico inteiro estritamente positivo representando o novo cursor criado.
  - Garantias: O cursor retornado é válido e pode ser selecionado via `setCursor`.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Propaga erros caso o alocador falhe ao expandir a pilha de controle de cursores.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1) amortizado.
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  list.insert(10);
  list.insert(20);
  const c2 = list.createCursor();
  list.setCursor(c2);
  list.next();
  console.log(list.current); // 10
  ```

---

#### `deleteCursor(cursor)`

- **Descrição**: 
Desativa e libera um cursor secundário previamente criado, marcando seu registro como inativo e disponibilizando seu identificador para reaproveitamento. Não permite a exclusão do cursor padrão de identificador 0. Se o cursor removido for o cursor ativo no momento, transfere o contexto ativo imediatamente de volta para o cursor padrão 0.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `cursor` (`number`): Identificador do cursor a ser desativado.
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser um número inteiro estritamente superior a 0 e correspondente a um cursor existente e ativo.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` se o cursor foi desativado com sucesso; `false` se o identificador informado for inválido, for o cursor principal (0) ou referenciar um cursor já excluído.
  - Garantias: O identificador excluído deixa de ser selecionável.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Nenhuma exceção explícita lançada.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1) amortizado.
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  const c1 = list.createCursor();
  console.log(list.deleteCursor(c1)); // true
  console.log(list.deleteCursor(0));  // false (cursor padrão protegido)
  ```

---

#### `setCursor(cursor)`

- **Descrição**: 
Altera o contexto de navegação da lista para operar sobre o cursor identificado pelo argumento. Antes de trocar a seleção, salva o estado atual do cursor em execução em seu slot persistido e carrega o estado do cursor escolhido para a execução imediata. Chamadas subsequentes a `next`, `current`, `set` e `delete` refletirão a posição do cursor carregado.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `cursor` (`number`): Identificador do cursor que deve assumir o contexto ativo.
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser um número inteiro correspondente a um cursor ativo não desativado.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` se a seleção foi completada com sucesso; `false` se o identificador informado for inexistente ou estiver inativo.
  - Garantias: Em caso de retorno `true`, o contexto ativo é comutado de forma atômica.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Nenhuma exceção explícita lançada.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  list.insert(10);
  list.insert(20);
  const c2 = list.createCursor();

  list.next(); // cursor padrão avança para 10
  list.setCursor(c2); // chaveia para c2
  list.next(); list.next(); // c2 avança para 20

  list.setCursor(0); // retorna ao cursor padrão
  console.log(list.current); // 10
  ```

---

#### `cloneCursor(cursor)`

- **Descrição**: 
Cria um novo cursor independente cuja posição inicial é exatamente duplicada a partir da posição de um cursor de origem informado. Caso o cursor de origem informado seja o cursor ativo no momento, obtém a posição em tempo real do registrador privado; caso seja um cursor inativo, obtém o valor gravado em sua pilha. Modificações futuras no novo cursor não afetam o cursor clonado.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `cursor` (`number`): Identificador do cursor que terá sua posição replicada.
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Inteiro que identifique um cursor ativo válido.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `number | undefined`.
  - Significado: O identificador do novo cursor criado com posição idêntica à do cursor de origem, ou `undefined` caso o cursor de origem seja inválido ou esteja desativado.
  - Garantias: Novo cursor desacoplado do cursor de origem.
  - Ausência de retorno: Possível (retorna `undefined`).

- **Erros**:
  - `_`: Propaga falhas de alocação de memória na pilha de cursores.

- **Complexidade**:
  - Temporal: O(1) amortizado.
  - Espacial: O(1) amortizado.
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  list.insert(10);
  list.insert(20);
  list.next(); // cursor 0 em 10
  const cFork = list.cloneCursor(0);
  list.setCursor(cFork);
  console.log(list.current); // 10
  ```

---

#### `dump(options = { cursors: false })`

- **Descrição**: 
Serializa o estado integral da lista encadeada (metadados de formato, versão, topologia linear/cíclica, tipo de palavra, cabeça, cauda, cursores e blocos de dados contíguos de memória) em um pacote binário codificado no formato padrão CBOR via `cbor-x`. Permite incluir ou omitir a pilha de múltiplos cursores de travessia conforme a opção informada.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `options` (`{ cursors?: boolean }`): Opções de configuração da serialização.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Objeto de opções com propriedade booleana `cursors`.
    - Valor padrão: `{ cursors: false }`.

- **Retorno**:
  - Tipo: `Uint8Array`.
  - Significado: Pacote binário serializado pronto para persistência ou transmissão em rede.
  - Garantias: Estrutura binária aceita pelo método estático de restauração `LinkedList.load`.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Propaga falhas ocorridas na codificação binária.

- **Complexidade**:
  - Temporal: O(n), onde n é a quantidade de blocos e dados ocupados.
  - Espacial: O(n) pelo buffer de bytes gerado.
  - Amortizada: O(n).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  list.insert(100);
  list.insert(200);
  const binaryPack = list.dump({ cursors: true });
  ```

---

#### `static load(data, options = { cursors: false }, memory = undefined)`

- **Descrição**: 
Método estático utilitário que restaura e instancia uma `LinkedList` a partir de um pacote binário serializado previamente gerado por `dump()`. Valida o formato de arquivo, verifica a versão suportada e reconstrói o grafo linear de memória, permitindo opcionalmente restaurar cursores e acoplar a lista a um barramento de memória compartilhado.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `data` (`Buffer` | `Uint8Array`): Pacote binário CBOR correspondente a uma `LinkedList` versão 1.
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Sequência de bytes válida e bem formada.
    - Valor padrão: Nenhum.
  - `options` (`{ cursors?: boolean }`): Configuração indicando se cursores persistidos devem ser reativados.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Objeto literal de opções.
    - Valor padrão: `{ cursors: false }`.
  - `memory` (`Balloc`): Barramento de dados compartilhado opcional no qual carregar o bloco de valores da lista.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Mutável.
    - Restrições: Instância válida de `Balloc`.
    - Valor padrão: `undefined`.

- **Retorno**:
  - Tipo: `LinkedList`.
  - Significado: Nova instância restaurada e plenamente operacional da lista encadeada.
  - Garantias: Conteúdo e ordenação equivalentes ao estado da lista original no momento da chamada de `dump`.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `LinkedListDeserializationError`: Lançado caso os bytes estejam ilegíveis, o identificador de formato seja diferente de `LinkedList` ou a versão da estrutura seja incompatível com a versão esperada (`1`).

- **Complexidade**:
  - Temporal: O(n), onde n é a quantidade de bytes desserializados.
  - Espacial: O(n).
  - Amortizada: O(n).

- **Exemplo**:
  ```javascript
  const restoredList = LinkedList.load(binaryPack, { cursors: true });
  console.log(restoredList.head); // 100
  console.log(restoredList.length); // 2
  ```

---

### 1.3. Propriedades públicas

#### `get current()`

- **Descrição**: 
Recupera o valor contido no nó sobre o qual o cursor ativo se encontra posicionado no momento da leitura. Caso o cursor ativo esteja desposicionado (estado inicial ou após invocação de `reset`), retorna `undefined`. Não provoca deslocamento de cursor nem mutação de dados.

- **Visibilidade**: Público.

- **Parâmetros**:
  - _

- **Retorno**:
  - Tipo: `*`.
  - Significado: O valor alocado no nó ativo, ou `undefined` caso o cursor esteja desposicionado.
  - Garantias: Operação idempotente e livre de efeitos colaterais.
  - Ausência de retorno: Possível (retorna `undefined`).

- **Erros**:
  - `_`: Nenhuma exceção lançada.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  console.log(list.current); // undefined
  list.insert(10);
  list.next();
  console.log(list.current); // 10
  ```

---

#### `get head()`

- **Descrição**: 
Recupera o valor armazenado no primeiro elemento (`head`) da lista encadeada sem modificar ponteiros de navegação ou cursores. Caso a lista esteja vazia, retorna `undefined`.

- **Visibilidade**: Público.

- **Parâmetros**:
  - _

- **Retorno**:
  - Tipo: `*`.
  - Significado: O valor do elemento inicial da lista, ou `undefined` se a lista não contiver nós.
  - Garantias: Leitura direta em tempo constante.
  - Ausência de retorno: Possível (retorna `undefined`).

- **Erros**:
  - `_`: Nenhuma exceção lançada.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  list.insert(5);
  list.insert(15);
  console.log(list.head); // 5
  ```

---

#### `get tail()`

- **Descrição**: 
Recupera o valor armazenado no último elemento (`tail`) da lista encadeada sem afetar cursores ou a estrutura dos nós. Caso a coleção não possua elementos alocados, retorna `undefined`.

- **Visibilidade**: Público.

- **Parâmetros**:
  - _

- **Retorno**:
  - Tipo: `*`.
  - Significado: O valor do elemento final da lista, ou `undefined` caso esteja vazia.
  - Garantias: Acesso direto em tempo constante sem iteração.
  - Ausência de retorno: Possível (retorna `undefined`).

- **Erros**:
  - `_`: Nenhuma exceção lançada.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  list.insert(5);
  list.insert(15);
  console.log(list.tail); // 15
  ```

---

#### `get isCyclic()`

- **Descrição**: 
Informa se a instância da lista encadeada foi configurada com política cíclica de navegação, na qual a cauda se conecta logicamente de volta à cabeça em operações de travessia.

- **Visibilidade**: Público.

- **Parâmetros**:
  - _

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` caso a lista seja cíclica; `false` se operar em modo linear tradicional.
  - Garantias: Retorno estritamente booleano.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Nenhuma exceção lançada.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const cyclicList = new LinkedList(true);
  console.log(cyclicList.isCyclic); // true
  ```

---

#### `get length()`

- **Descrição**: 
Calcula e retorna a quantidade de nós logicamente ativos armazenados na lista encadeada. O cômputo é derivado da diferença aritmética entre os nós fisicamente ocupados no barramento de índices e a contagem de nós disponíveis na pilha de reciclagem de nós desalocados.

- **Visibilidade**: Público.

- **Parâmetros**:
  - _

- **Retorno**:
  - Tipo: `number`.
  - Significado: Quantidade total de elementos atualmente existentes na coleção.
  - Garantias: Inteiro não-negativo (>= 0) em tempo constante.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Nenhuma exceção lançada.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const list = new LinkedList();
  console.log(list.length); // 0
  list.insert(10);
  list.insert(20);
  console.log(list.length); // 2
  ```

---

## 2. `LinkedListFactory`

- **Descrição**:
  A classe `LinkedListFactory` implementa o padrão de fábrica (*Factory*) para gerenciar a instanciação e restauração de múltiplas listas encadeadas `LinkedList` que compartilham um barramento de dados contíguo comum (`memory`). Essa abordagem proporciona alta localidade espacial de referência, compartilhamento unificado de memória binária entre diferentes estruturas e simplificação do gerenciamento de capacidade física no alocador `Balloc`.

### 2.1. Constructor

#### `constructor(memSize = 128, bucketSize = "32u", metadataSize = 64)`

- **Descrição**: 
Cria uma instância da fábrica provisionando um barramento alocador `Balloc` compartilhado conforme o tamanho, tipo primitivo de palavra e espaço de cabeçalho solicitados.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `memSize` (`number`): Capacidade inicial em bytes do alocador compartilhado.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Inteiro positivo.
    - Valor padrão: `128`.
  - `bucketSize` (`string`): Tipo de palavra primitiva alocada no barramento compartilhado (`32u`, `64f`, etc.).
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Tipo de palavra suportado por `Balloc`.
    - Valor padrão: `"32u"`.
  - `metadataSize` (`number`): Tamanho em bytes alocado para os metadados do barramento.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Inteiro não-negativo.
    - Valor padrão: `64`.

- **Retorno**:
  - Tipo: `LinkedListFactory`.
  - Significado: Nova instância da fábrica pronta para originar listas encadeadas integradas.
  - Garantias: Propriedade pública `memory` devidamente alocada e operacional.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Propaga falhas de alocação de memória geradas na instanciação de `Balloc`.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const factory = new LinkedListFactory(1024, "32u", 64);
  ```

---

### 2.2. Métodos públicos

#### `createLinkedList(cyclic = false)`

- **Descrição**: 
Cria e devolve uma nova instância de `LinkedList` cujo barramento de valores de dados é acoplado diretamente à memória compartilhada gerenciada pela fábrica.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `cyclic` (`boolean`): Define se a nova lista encadeada criada deve operar em modo cíclico.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Booleano.
    - Valor padrão: `false`.

- **Retorno**:
  - Tipo: `LinkedList`.
  - Significado: Nova lista encadeada vinculada ao barramento da fábrica.
  - Garantias: O barramento de dados da lista criada aponta para `this.memory`.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Propaga erros de alocação caso o pool compartilhado atinja o limite máximo sem possibilidade de expansão.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const factory = new LinkedListFactory();
  const listA = factory.createLinkedList();
  const listB = factory.createLinkedList(true);
  ```

---

#### `loadLinkedList(data, options = { cursors: false })`

- **Descrição**: 
Desserializa um pacote binário gerado por `dump()` e reconstitui a `LinkedList` utilizando o barramento de dados compartilhado da fábrica para acomodar o bloco de valores restaurado.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `data` (`Buffer` | `Uint8Array`): Pacote binário CBOR contendo a estrutura serializada da lista.
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Buffer CBOR válido de `LinkedList` versão 1.
    - Valor padrão: Nenhum.
  - `options` (`{ cursors?: boolean }`): Objeto de opções indicando se os cursores registrados devem ser recriados.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Objeto de opções.
    - Valor padrão: `{ cursors: false }`.

- **Retorno**:
  - Tipo: `LinkedList`.
  - Significado: Instância restaurada de `LinkedList` operando sobre o barramento da fábrica.
  - Garantias: Recomposição integral dos nós sobre o pool da fábrica.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `LinkedListDeserializationError`: Lançado se os dados estiverem corrompidos, forem de formato divergente ou apresentarem versão incompatível.

- **Complexidade**:
  - Temporal: O(n), onde n é o tamanho do pacote binário.
  - Espacial: O(n).
  - Amortizada: O(n).

- **Exemplo**:
  ```javascript
  const factory = new LinkedListFactory();
  const restoredList = factory.loadLinkedList(binaryPack, { cursors: true });
  ```

---

### 2.3. Propriedades públicas

#### `memory`

- **Descrição**: 
Propriedade pública que referencia a instância de `Balloc` gerida pela fábrica e compartilhada entre as listas criadas e restauradas através dela.

- **Visibilidade**: Público.

- **Parâmetros**:
  - _

- **Retorno**:
  - Tipo: `Balloc`.
  - Significado: Instância ativa do alocador de memória contígua da fábrica.
  - Garantias: Permanece disponível durante todo o ciclo de vida da fábrica.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Nenhuma exceção lançada na consulta.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  const factory = new LinkedListFactory();
  console.log(factory.memory.size); // inspeciona a memória alocada
  ```

---

## 3. `LinkedListDeserializationError`

- **Descrição da atividade fim e arquitetura da classe**:
  Classe de erro especializada que estende a classe nativa `Error`. Sua finalidade é discriminar com precisão diagnóstica falhas ocorridas durante os estágios de decodificação de bytes, conferência de cabeçalho, compatibilidade de versões e restauração de ponteiros a partir de streams binárias em `LinkedList`.

### 3.1. Constructor

#### `constructor(message, options)`

- **Descrição**: 
Instancia um novo erro de desserialização, repassando a mensagem de diagnóstico e o objeto de opções com a propriedade `cause` para rastrear a exceção causadora raiz.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `message` (`string`): Mensagem explicativa que detalha o motivo do insucesso na desserialização.
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: Nenhum.
  - `options` (`ErrorOptions`): Objeto contendo opções adicionais de erro do motor JavaScript, em especial `{ cause: Error }`.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Objeto compatível com `ErrorOptions`.
    - Valor padrão: `undefined`.

- **Retorno**:
  - Tipo: `LinkedListDeserializationError`.
  - Significado: Objeto de exceção tipada pronto para ser lançado ou inspecionado.
  - Garantias: Encadeamento prototípico íntegro com a classe `Error` nativa.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Nenhuma exceção lançada no construtor.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1).

- **Exemplo**:
  ```javascript
  try {
    LinkedList.load(corruptedBuffer);
  } catch (err) {
    if (err instanceof LinkedListDeserializationError) {
      console.error(err.message, err.cause);
    }
  }
  ```

---

## Apêndice

### A. Contratos relevantes para os testes

1. **Condição Inicial da Lista**:
   - Instâncias novas devem inicializar com `length === 0`, e os getters `head`, `tail` e `current` devem avaliar estritamente como `undefined`.
   - O cursor padrão de identificador 0 deve existir internamente e apontar para o sentinela desposicionado.
2. **Validações de Entrada do Construtor**:
   - Fornecer qualquer argumento no primeiro parâmetro que não seja `boolean`, `null` ou `undefined` deve lançar `TypeError` com a mensagem apropriada.
3. **Operações em Lista Vazia**:
   - Invocação de `next()` deve retornar `false` e preservar o estado inalterado.
   - Invocação de `peek()`, `delete()` e `deleteFirst()` deve retornar `undefined`.
   - Invocação de `set(valor)` deve retornar `false`.
4. **Invariantes de Mutação Estrutural**:
   - A primeira inserção (via `insert` ou `insertFirst`) deve configurar simultaneamente `head` e `tail` com o mesmo valor.
   - Inserções subsequentes por `insert` alteram `tail` sem modificar `head`.
   - Inserções via `insertFirst` alteram `head` sem modificar `tail`.
   - Em listas lineares (`isCyclic === false`), ao atingir `tail`, `next()` deve retornar `false` e permanecer na cauda.
   - Em listas cíclicas (`isCyclic === true`), ao atingir `tail`, `next()` deve retornar `true` e redirecionar o cursor para `head`.
5. **Comportamento de Exclusão e Reciclagem**:
   - `delete()` deve remover o elemento posterior ao cursor ativo e retornar seu valor primitivo alocado.
   - `deleteFirst()` deve remover a cabeça atual, promover o segundo nó para a nova cabeça e retornar o valor desalocado.
   - A exclusão de um nó que seja o último alocado fisicamente deve executar redução contígua dos barramentos; caso intermediário, deve registrar seu índice em `freeStack` para reaproveitamento em inserções futuras.
   - Se outros cursores apontavam para o nó excluído, devem ser remapeados para o sucessor do excluído.
6. **Ciclo de Vida de Múltiplos Cursores**:
   - `createCursor()` deve gerar IDs inteiros positivos crescentes ou reutilizados de `cursorFreeStack`.
   - `deleteCursor(0)` deve sempre retornar `false`, garantindo que o cursor padrão nunca seja eliminado.
   - Se o cursor ativo for desativado via `deleteCursor`, o foco de execução deve migrar imediatamente para o cursor padrão 0.
   - `cloneCursor` deve duplicar a posição atual de navegação de um cursor sem compartilhar o ponteiro após a criação.
7. **Integridade de Serialização Binária**:
   - `dump()` seguido de `LinkedList.load()` deve gerar uma instância idêntica com `length`, `head`, `tail` e sequência de nós correspondentes.
   - Com `options.cursors = false`, cursores secundários não devem ser restaurados e o cursor padrão deve iniciar desposicionado.
   - Com `options.cursors = true`, a totalidade dos cursores e o cursor ativo devem ser recompostos.
   - Buffers incompatíveis, com `format !== "LinkedList"` ou `version !== 1` devem lançar `LinkedListDeserializationError`.

### B. Ambiguidades e inconsistências

1. **Assinatura Sintática dos Parâmetros do Construtor**:
   - A implementação interna declara formalmente `constructor(arg1, arg2, arg3, arg4, arg5)` sem valores padrão de sintaxe ES6 na assinatura direta do método, resolvendo os padrões em tempo de execução via operador de coalescência nula (`arg1 ?? false`, etc.). O preenchimento com `null` utilizado pela fábrica `LinkedListFactory` explora essa característica ao enviar `new LinkedList(cyclic, null, null, null, this.memory)`.
2. **Erros de Grafia em Mensagens de Exceção**:
   - Nas mensagens de erro de formato e versão do pacote serializado, a palavra "recebida" foi implementada com erro tipográfico como `rebecida` (`Esperada LinkedList, rebecida v...` e `Esperada v1, rebecida v...`). A asserção de mensagens literais em suítes de testes deve atentar para essa grafia observável.
3. **Redirecionamento em `#updateCursors` no Método `delete()`**:
   - O método `delete()` invoca internamente `#updateCursors(idx, this.#cyclic && next === this.#tail ? this.#head : next)`. Se a lista for cíclica e o nó seguinte ao removido for a cauda, os cursores são apontados diretamente para `head`. Esse comportamento produz descontinuidade na observação caso o cursor estivesse inspecionando um nó que acabou de ser excluído antes da cauda.
4. **Comparação de Sentinela em `next()`**:
   - A verificação de lista vazia no método `next()` emprega igualdade frouxa (`this.#head == UNKNOWN`) em vez de igualdade estrita (`===`), divergindo do padrão de estrita comparação adotado em todos os demais métodos da classe.

### C. Artefatos não documentados

1. **Constantes Sentinelas Privadas do Módulo (`UNKNOWN` e `DISABLED`)**:
   - `UNKNOWN` (`0xFFFFFFFF >>> 0`):
     - *Motivo da não inclusão como artefato público*: Sentinela numérica interna não exportada pelo módulo, utilizada para sinalizar índices de nós indefinidos, cabeças vazias ou cursores desposicionados.
   - `DISABLED` (`0xFFFFFFFE >>> 0`):
     - *Motivo da não inclusão como artefato público*: Sentinela de controle interno utilizada para marcar slots de cursores desativados na pilha contígua.
2. **Métodos Privados da Classe `LinkedList` (`#recycleNode`, `#allocateNode`, `#updateCursors`)**:
   - *Motivo da não inclusão em tópicos autônomos*: Métodos com modificador privado estrito (`#`) da linguagem ECMAScript, inacessíveis fora do escopo léxico interno da classe. Seus comportamentos operacionais, alocações e efeitos colaterais foram integralmente contextualizados dentro da documentação de seus respectivos chamadores públicos (`insert`, `insertFirst`, `delete`, `deleteFirst`).