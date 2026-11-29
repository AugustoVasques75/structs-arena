## 1. `HashedLinkedList`

- **Descrição da atividade fim da classe e descrição a arquitetura da classe**:
  A classe `HashedLinkedList` implementa uma estrutura de dados de lista encadeada simples com arquitetura híbrida de alto desempenho. Sua topologia estrutural (ponteiros de encadeamento, pilhas de reciclagem de identificadores e cursores de navegação independentes) é gerenciada em estruturas de memória de baixa sobrecarga e endereçamento contíguo provisionadas por uma instância de `Balloc` (utilizando palavras `32u`). Simultaneamente, a carga útil de valores associada a cada nó é mantida em um mapa de dispersão livre de protótipo (`Object.create(null)`), indexada diretamente pelos identificadores numéricos alocados. Essa dissociação entre a conectividade estrutural e os valores permite travessia eficiente linear ou circular, suporte a múltiplos cursores concorrentes com isolamento de estado, reciclagem imediata de posições liberadas e serialização compacta compatível com a biblioteca `cbor-x`.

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
    │   └── static load(serializedData, options)
    └── Propriedades Públicas (Getters)
        ├── current
        ├── head
        ├── tail
        ├── isCyclic
        └── length
```

### 1.1. Constructor

#### `constructor(cyclic = false)`

- **Descrição**: 
Inicializa uma nova lista encadeada autônoma, criando e gerenciando internamente sua própria arena de memória contígua `Balloc`. Configura a topologia de navegação da lista (cíclica ou linear), instancia a tabela hash de dados desacoplada, provisiona os vetores de conectividade e inicializa o cursor principal desposicionado no estado neutro.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `cyclic` (`boolean`): Sinalizador que determina se a iteração da lista deve retornar à cabeça após atingir o final.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo (avalia valores nulos ou indefinidos como `false`).
    - Mutabilidade: Imutável.
    - Restrições: Se fornecido, deve ser estritamente do tipo `boolean`, `null` ou `undefined`.
    - Valor padrão: `false`.

- **Retorno**:
  - Tipo: `HashedLinkedList`.
  - Significado: Nova instância de lista encadeada vazia.
  - Garantias: Instância limpa, com cardinalidade zero (`length === 0`), extremidades não definidas e cursor principal no estado desposicionado.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `TypeError`: Lançado quando o argumento fornecido não for do tipo booleano, nulo ou indefinido.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  import { HashedLinkedList } from 'balloc';

  // Criação de lista encadeada linear
  const list = new HashedLinkedList();

  // Criação de lista encadeada cíclica
  const cyclicList = new HashedLinkedList(true);
  ```
---

### 1.2. Métodos públicos

#### `insert(value)`

- **Descrição**: 
Insere um novo elemento no final da lista encadeada (na cauda). O método aloca um novo identificador estrutural (reutilizando índices da pilha de posições livres ou alocando uma nova posição sequencial), persiste o valor informado no mapa de dados e ajusta o encadeamento a partir da extremidade final. Se a lista estiver vazia, o elemento torna-se simultaneamente o primeiro e o último nó.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `value` (`*`): Valor a ser armazenado na lista.
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Retorna o mesmo valor fornecido na entrada.
  - Garantias: O elemento é anexado à cauda e passa a ser retornado pela propriedade `tail`.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Falhas de alocação de capacidade física na memória subjacente podem propagar exceções da arena.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1) amortizado para eventuais expansões do barramento estrutural contíguo.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  list.insert('primeiro');
  list.insert('segundo');
  console.log(list.tail); // 'segundo'
  console.log(list.length); // 2
  ```
---

#### `insertFirst(value)`

- **Descrição**: 
Insere um novo elemento no início da lista encadeada (na cabeça). Caso a lista esteja vazia, a inserção delega operacionalmente para `insert(value)`. Caso já possua nós cadastrados, aloca um novo índice estrutural, direciona o ponteiro do novo nó para a antiga cabeça da lista e atualiza o cabeçalho para apontar para o novo nó.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `value` (`*`): Valor a ser inserido no topo da lista.
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Retorna o mesmo valor fornecido na entrada.
  - Garantias: O valor torna-se acessível de imediato através da propriedade `head`.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Propagação de esgotamento de barramento estrutural.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1) amortizado em relação à expansão do vetor de conectividade.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  list.insert('B');
  list.insertFirst('A');
  console.log(list.head); // 'A'
  console.log(list.tail); // 'B'
  ```
---

#### `set(value)`

- **Descrição**: 
Substitui o valor contido no nó sobre o qual o cursor ativo está atualmente posicionado. Se o cursor estiver desposicionado (estado neutro), a atualização é abortada sem mutações e a operação falha. Caso o cursor esteja fixado sobre um nó existente, o valor correspondente no mapa de dados é sobrescrito.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `value` (`*`): Novo valor a ser atribuído ao nó ativo.
    - Obrigatório: Sim.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` caso a atualização ocorra com sucesso; `false` caso o cursor ativo esteja desposicionado.
  - Garantias: Não altera a cardinalidade, a conectividade estrutural nem a posição dos cursores.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Nenhuma exceção documentada em condições regulares de operação.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  list.insert('valor original');
  list.next(); // posiciona o cursor no primeiro item
  const alterado = list.set('valor atualizado');
  console.log(alterado); // true
  console.log(list.current); // 'valor atualizado'
  ```
---

#### `delete()`

- **Descrição**: 
Remove o nó posicionado imediatamente após o nó apontado pelo cursor ativo. O encadeamento do nó ativo é redirecionado para saltar o nó excluído e referenciar o sucessor seguinte. Todos os demais cursores que eventualmente apontavam para o nó removido são realinhados para o seu sucessor (ou para o início da lista em caso de nós terminais em topologia cíclica). Caso o nó removido seja a cauda da lista, o cursor ativo assume o papel de nova cauda. O identificador do nó é desvinculado e reciclado para futuras inserções.

- **Visibilidade**: Público.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Retorna o valor armazenado no nó removido, ou `undefined` se a exclusão for impossível.
  - Garantias: Decrementa o comprimento da lista em 1 caso seja bem-sucedido.
  - Ausência de retorno: Possível (`undefined` quando o cursor estiver desposicionado ou quando estiver situado sobre a cauda da lista).

- **Erros**:
  - `_`: Nenhuma exceção estrutural direta.

- **Complexidade**:
  - Temporal: O(k), onde k representa a quantidade de cursores alocados na estrutura.
  - Espacial: O(1).
  - Amortizada: O(1) amortizado para registro na pilha de reciclagem.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  list.insert('A');
  list.insert('B');
  list.insert('C');
  list.next(); // cursor aponta para 'A'
  const removido = list.delete(); // remove o sucessor de 'A', que é 'B'
  console.log(removido); // 'B'
  console.log(list.peek()); // 'C'
  ```
---

#### `deleteFirst()`

- **Descrição**: 
Remove o primeiro elemento (`head`) da lista encadeada. Realinha todos os cursores que apontavam para o nó removido para o seu sucessor imediato. Caso a lista contenha apenas um elemento, redefine a cabeça, a cauda e o cursor para o estado vazio. Promove o sucessor a nova cabeça da lista, recicla a posição física alocada e retorna o valor contido no elemento excluído.

- **Visibilidade**: Público.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor contido no primeiro nó desvinculado, ou `undefined` caso a lista esteja vazia.
  - Garantias: Reorganiza o cabeçalho e reduz `length` em 1 para listas não vazias.
  - Ausência de retorno: Possível (`undefined` em listas vazias).

- **Erros**:
  - `_`: Nenhuma exceção documentada.

- **Complexidade**:
  - Temporal: O(k), onde k representa a quantidade de cursores alocados.
  - Espacial: O(1).
  - Amortizada: O(1) amortizado para realocação eventual na pilha livre.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  list.insert('primeiro');
  list.insert('segundo');
  const valor = list.deleteFirst();
  console.log(valor); // 'primeiro'
  console.log(list.head); // 'segundo'
  ```
---

#### `next()`

- **Descrição**: 
Avança o cursor ativo para o próximo nó da sequência de iteração. Se a lista estiver vazia, retorna `false`. Se o cursor estiver desposicionado, move-o para a cabeça (`head`) e retorna `true`. Se o cursor já estiver posicionado sobre a cauda (`tail`): em listas cíclicas, retrocede para a cabeça e retorna `true`; em listas lineares, permanece na cauda e retorna `false`. Nos demais casos intermediários, avança para o sucessor imediato e retorna `true`.

- **Visibilidade**: Público.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` caso o cursor tenha sido deslocado com sucesso para um nó existente; `false` caso a navegação não possa avançar.
  - Garantias: Quando `true`, a propriedade `current` reflete imediatamente o valor do novo nó focado.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Nenhuma exceção disparada.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  list.insert('X');
  list.insert('Y');
  console.log(list.next()); // true (cursor em 'X')
  console.log(list.current); // 'X'
  console.log(list.next()); // true (cursor em 'Y')
  console.log(list.next()); // false (fim da lista linear)
  ```
---

#### `peek()`

- **Descrição**: 
Inspeciona e retorna o valor que seria atingido no próximo avanço de navegação (`next()`), sem provocar qualquer mutação no cursor ativo ou no estado interno da lista. Se o cursor estiver desposicionado, inspeciona a cabeça. Se estiver na cauda: retorna a cabeça se a lista for cíclica, ou `undefined` se a lista for linear. Em lista vazia, retorna `undefined`.

- **Visibilidade**: Público.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor do próximo elemento da sequência de iteração ou `undefined`.
  - Garantias: Operação de consulta estritamente pura, livre de efeitos colaterais sobre o estado da lista e dos cursores.
  - Ausência de retorno: Possível (`undefined`).

- **Erros**:
  - `_`: Nenhuma exceção.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  list.insert('item 1');
  list.insert('item 2');
  console.log(list.peek()); // 'item 1' (sem alterar cursor)
  list.next();
  console.log(list.peek()); // 'item 2'
  ```
---

#### `reset()`

- **Descrição**: 
Desposiciona o cursor atualmente ativo, retornando-o ao estado neutro inicial. Não provoca qualquer efeito sobre os dados armazenados, a topologia da lista ou sobre os demais cursores alocados. Após sua execução, a propriedade `current` passa a retornar `undefined`, e a próxima chamada a `next()` posicionará o cursor novamente na cabeça da lista.

- **Visibilidade**: Público.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `void`.
  - Significado: Não possui retorno útil.
  - Garantias: O cursor ativo é redefinido de forma idempotente para o estado neutro.
  - Ausência de retorno: Sim.

- **Erros**:
  - `_`: Nenhuma exceção.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  list.insert('dados');
  list.next();
  console.log(list.current); // 'dados'
  list.reset();
  console.log(list.current); // undefined
  ```
---

#### `clear(cyclic = this.#cyclic)`

- **Descrição**: 
Esvazia integralmente a lista encadeada e redefine todas as suas estruturas estruturais internas. Libera todos os descritores e blocos de memória previamente alocados na arena, elimina todas as entradas de dados do mapa, redefine os apontamentos de extremidades e cursores, aciona ciclos consecutivos de coleta e compactação de memória no alocador e restaura a lista para o estado inicial vazio. Permite reconfigurar opcionalmente a topologia cíclica.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `cyclic` (`boolean`): Novo comportamento cíclico desejado para a lista após a limpeza.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: O valor da propriedade `isCyclic` atualmente em vigência na lista.

- **Retorno**:
  - Tipo: `void`.
  - Significado: Sem retorno.
  - Garantias: Cardinalidade reduzida a 0 (`length === 0`), cursores secundários eliminados e memória compactada.
  - Ausência de retorno: Sim.

- **Erros**:
  - `_`: Falhas de realocação no subsistema de memória podem propagar exceções da arena.

- **Complexidade**:
  - Temporal: O(n + c), onde n é a quantidade de itens presentes e c é o número de cursores alocados.
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  list.insert('A');
  list.insert('B');
  list.clear();
  console.log(list.length); // 0
  console.log(list.head); // undefined
  ```
---

#### `createCursor()`

- **Descrição**: 
Aloca e registra um novo cursor independente para navegação concorrente na lista. Se houver cursores secundários anteriormente excluídos disponíveis na pilha de reciclagem, o método reutiliza esse identificador. Caso contrário, provisiona uma nova posição na pilha de cursores. O novo cursor é inicializado no estado neutro (desposicionado) e sua criação não afeta o cursor ativo atual.

- **Visibilidade**: Público.

- **Parâmetros**:
  - Nenhum.

- **Retorno**:
  - Tipo: `number`.
  - Significado: Identificador numérico inteiro positivo representativo do cursor alocado.
  - Garantias: Identificador exclusivo e pronto para utilização com `setCursor()`.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Erros de expansão de barramento contíguo em caso de esgotamento de memória.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1) amortizado para expansão do vetor de cursores.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  list.insert('item');
  const cursorB = list.createCursor();
  console.log(typeof cursorB); // 'number'
  ```
---

#### `deleteCursor(cursor)`

- **Descrição**: 
Desativa e desvincula um cursor independente previamente alocado. O cursor principal (índice 0) é protegido e não pode ser removido. Caso o cursor excluído seja o que está ativo no momento, a lista reverte automaticamente o foco de navegação para o cursor principal (0) e recarrega seu estado. O identificador desativado é disponibilizado para reciclagem futura.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `cursor` (`number`): Identificador numérico do cursor a ser removido.
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser um número inteiro estritamente maior que 0 e pertencer a um cursor existente e ativo.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` se o cursor foi removido com sucesso; `false` se o identificador for inválido, for o cursor padrão (0) ou pertencer a um cursor já excluído.
  - Garantias: Se o cursor excluído for o ativo, a propriedade `current` passa a refletir o estado do cursor 0.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Nenhuma exceção.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1) amortizado para reciclagem na pilha livre.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  const cursorAux = list.createCursor();
  list.setCursor(cursorAux);
  const removido = list.deleteCursor(cursorAux);
  console.log(removido); // true
  ```
---

#### `setCursor(cursor)`

- **Descrição**: 
Alterna o foco de navegação e mutação da lista para o cursor especificado pelo identificador numérico informado. Antes de realizar a transição, persiste a posição atual do cursor ativo em vigor na sua respectiva posição da pilha de cursores, seleciona o novo cursor solicitado e carrega sua posição correspondente. Operações subsequentes (`current`, `next`, `set`, `delete`) passam a operar no contexto do novo cursor.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `cursor` (`number`): Identificador numérico do cursor a ser ativado.
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser um número inteiro válido, dentro dos limites alocados e não desativado.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` caso a alternância seja realizada com sucesso; `false` caso o cursor seja inválido ou esteja inativo.
  - Garantias: Preserva com segurança o estado de navegação do cursor anterior.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Nenhuma exceção lançada.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  list.insert('primeiro');
  list.insert('segundo');
  const c2 = list.createCursor();
  list.next(); // Cursor principal em 'primeiro'

  list.setCursor(c2); // Chaveia para o segundo cursor
  list.next(); // Avança c2 para 'primeiro'
  list.next(); // Avança c2 para 'segundo'
  console.log(list.current); // 'segundo'

  list.setCursor(0); // Volta ao cursor principal
  console.log(list.current); // 'primeiro'
  ```
---

#### `cloneCursor(cursor)`

- **Descrição**: 
Cria um novo cursor independente cuja posição de navegação inicial é duplicada a partir de um cursor de origem existente. O novo cursor herda exatamente o mesmo ponto de navegação (inclusive se o cursor de origem estiver desposicionado), tornando-se completamente independente para iterações futuras sem interferir na posição do cursor clonado.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `cursor` (`number`): Identificador numérico do cursor de origem.
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Deve ser um número inteiro correspondente a um cursor válido e ativo.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `number|undefined`.
  - Significado: Identificador numérico do novo cursor criado ou `undefined` se o cursor de origem for inválido ou estiver inativo.
  - Garantias: O cursor de destino é desacoplado do original.
  - Ausência de retorno: Possível (`undefined` sob cursor de origem inválido).

- **Erros**:
  - `_`: Propagação de erro de esgotamento de barramento ao alocar novo descritor.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: O(1) amortizado para alocação do novo cursor.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  list.insert('A');
  list.insert('B');
  list.next(); // cursor 0 em 'A'
  const clone = list.cloneCursor(0);
  list.setCursor(clone);
  console.log(list.current); // 'A'
  ```
---

#### `dump(options = { cursors: false })`

- **Descrição**: 
Serializa o estado integral da lista encadeada em uma carga binária compacta codificada no padrão CBOR via biblioteca `cbor-x`. O pacote gerado encapsula metadados de cabeçalho, tipo de palavra de memória, sinalizador cíclico, nós de extremidade, mapa de valores e o despejo binário dos índices estruturais contíguos. Através das opções, permite incluir opcionalmente os estados e pilhas de cursores secundários ativos.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `options` (`{ cursors?: boolean }`): Objeto de configuração da serialização.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo (usa o padrão caso omitido).
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: `{ cursors: false }`.

- **Retorno**:
  - Tipo: `Buffer`.
  - Significado: Buffer binário contendo os dados empacotados em conformidade com CBOR.
  - Garantias: Representação estrita do estado da estrutura para transporte ou persistência.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Exceções de serialização da biblioteca CBOR (ex.: em presença de valores com referências circulares no mapa de dados).

- **Complexidade**:
  - Temporal: O(n), proporcional à quantidade de elementos e volume de dados armazenados.
  - Espacial: O(n) alocados para o buffer de saída.
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  list.insert({ id: 1, label: 'exemplo' });
  const buffer = list.dump({ cursors: true });
  console.log(Buffer.isBuffer(buffer)); // true
  ```
---

#### `static load(serializedData, options = { cursors: false })`

- **Descrição**: 
Reconstitui e retorna de forma autônoma uma nova instância de `HashedLinkedList` a partir de um pacote binário CBOR previamente gerado pelo método `dump()`. A nova lista aloca sua própria arena de memória contígua `Balloc` e restaura seus nós, extremidades, mapa de dados e índices estruturais. Opcionalmente restaura as posições dos cursores secundários se solicitado e presente no pacote de origem.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `serializedData` (`Buffer|Uint8Array`): Carga binária codificada contendo o snapshot da lista.
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Pacote CBOR válido gerado por `dump()`.
    - Valor padrão: Nenhum.
  - `options` (`{ cursors?: boolean }`): Configurações de restauração.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Objeto de opções.
    - Valor padrão: `{ cursors: false }`.

- **Retorno**:
  - Tipo: `HashedLinkedList`.
  - Significado: Nova instância de lista encadeada com estado reconstituído.
  - Garantias: A nova lista opera em sua própria memória independente com integridade garantida dos dados restaurados.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `HashedLinkedListDeserializationError`: Lançado quando o pacote contiver formato inválido, versão incompatível ou estiver corrompido.

- **Complexidade**:
  - Temporal: O(n), proporcional ao tamanho do pacote serializado.
  - Espacial: O(n).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  const buffer = listOriginal.dump();
  const listRestaurada = HashedLinkedList.load(buffer);
  console.log(listRestaurada.length === listOriginal.length); // true
  ```
---

### 1.3. Propriedades públicas

#### `get current`

- **Descrição**: 
Retorna o valor contido no nó sobre o qual o cursor ativo está atualmente posicionado. Se o cursor estiver desposicionado (estado neutro), retorna `undefined`.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `_`: Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor contido no elemento focalizado pelo cursor ativo, ou `undefined`.
  - Garantias: Operação idempotente e livre de efeitos colaterais.
  - Ausência de retorno: Possível (`undefined`).

- **Erros**:
  - `_`: Nenhum.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  console.log(list.current); // undefined
  list.insert('primeiro');
  list.next();
  console.log(list.current); // 'primeiro'
  ```
---

#### `get head`

- **Descrição**: 
Retorna o valor contido no primeiro nó da lista encadeada (cabeça), sem alterar a posição de nenhum cursor de navegação. Retorna `undefined` caso a lista esteja vazia.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `_`: Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor do primeiro nó da lista ou `undefined` se a lista não possuir nós.
  - Garantias: Operação livre de efeitos colaterais.
  - Ausência de retorno: Possível (`undefined`).

- **Erros**:
  - `_`: Nenhum.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  list.insert('início');
  list.insert('fim');
  console.log(list.head); // 'início'
  ```
---

#### `get tail`

- **Descrição**: 
Retorna o valor contido no último nó da lista encadeada (cauda), sem depender nem alterar o estado dos cursores de iteração. Retorna `undefined` caso a lista esteja vazia.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `_`: Nenhum.

- **Retorno**:
  - Tipo: `*`.
  - Significado: Valor do último nó da lista ou `undefined` caso a lista esteja vazia.
  - Garantias: Operação livre de efeitos colaterais.
  - Ausência de retorno: Possível (`undefined`).

- **Erros**:
  - `_`: Nenhum.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  list.insert('A');
  list.insert('B');
  console.log(list.tail); // 'B'
  ```
---

#### `get isCyclic`

- **Descrição**: 
Informa se a lista encadeada está configurada para operar com topologia de navegação cíclica (`true`) ou linear (`false`).

- **Visibilidade**: Público.

- **Parâmetros**:
  - `_`: Nenhum.

- **Retorno**:
  - Tipo: `boolean`.
  - Significado: `true` caso a navegação seja cíclica; `false` se for linear.
  - Garantias: Reflete a configuração vigente na instância.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Nenhum.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  const linear = new HashedLinkedList(false);
  console.log(linear.isCyclic); // false
  const ciclica = new HashedLinkedList(true);
  console.log(ciclica.isCyclic); // true
  ```
---

#### `get length`

- **Descrição**: 
Calcula dinamicamente e retorna a quantidade total de nós logicamente presentes na lista encadeada. O cômputo é derivado instantaneamente a partir das métricas de ocupação do alocador de índices, subtraindo os identificadores reciclados presentes na pilha livre dos slots totais preenchidos.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `_`: Nenhum.

- **Retorno**:
  - Tipo: `number`.
  - Significado: Número inteiro representando a cardinalidade exata da lista.
  - Garantias: Sempre maior ou igual a zero (`length >= 0`).
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Nenhum.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  const list = new HashedLinkedList();
  console.log(list.length); // 0
  list.insert('item');
  console.log(list.length); // 1
  ```
---

## 2. Classes acessórias

### `HashedLinkedListFactory`

- **Descrição da atividade fim da classe e descrição a arquitetura da classe**:
A classe `HashedLinkedListFactory` provê um mecanismo de fábrica e barramento unificado de alocação de memória baseado no padrão Facade. Ela mantém uma única instância central de `Balloc` (operando com palavras `32u`) compartilhada por múltiplas instâncias de `HashedLinkedList` por ela criadas ou desserializadas. Essa arquitetura viabiliza agrupamento de dados, melhora a localidade espacial de referências e elimina a sobrecarga de instanciação isolada de múltiplos alocadores contíguos.

#### 2.1. Constructor

##### `constructor(memSize = 128, metadataSize = 64)`

- **Descrição**: 
Inicializa uma nova fábrica de listas encadeadas, alocando a arena compartilhada `Balloc` com a capacidade inicial e o espaço reservado de metadados especificados.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `memSize` (`number`): Capacidade inicial em bytes do alocador compartilhado.
    - Obrigatório: Não.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Número inteiro positivo.
    - Valor padrão: `128`.
  - `metadataSize` (`number`): Capacidade em bytes alocada para os metadados do cabeçalho de memória.
    - Obrigatório: Não.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Número inteiro positivo.
    - Valor padrão: `64`.

- **Retorno**:
  - Tipo: `HashedLinkedListFactory`.
  - Significado: Nova instância de fábrica operacional.
  - Garantias: Propriedade `memory` pronta para provisionamento de estruturas.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Propagação de erros de validação do construtor `Balloc` caso os valores numéricos sejam inválidos.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  import { HashedLinkedListFactory } from 'balloc';

  const factory = new HashedLinkedListFactory(1024, 128);
  ```
---

#### 2.2. Métodos públicos

##### `createHashedLinkedList(cyclic = false)`

- **Descrição**: 
Instancia e retorna uma nova lista encadeada `HashedLinkedList` cujos índices estruturais e pilhas são vinculados diretamente ao barramento de memória contíguo central mantido pela fábrica.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `cyclic` (`boolean`): Sinalizador que determina se a nova lista encadeada operará em modo cíclico.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: `false`.

- **Retorno**:
  - Tipo: `HashedLinkedList`.
  - Significado: Instância de lista encadeada vazia acoplada à memória da fábrica.
  - Garantias: Conectada ao espaço de endereçamento compartilhado da fábrica.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Falhas de alocação de memória na arena compartilhada podem propagar exceções.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  const factory = new HashedLinkedListFactory();
  const list1 = factory.createHashedLinkedList();
  const list2 = factory.createHashedLinkedList(true);
  ```
---

##### `loadHashedLinkedList(data, options = { cursors: false })`

- **Descrição**: 
Reconstitui uma instância de `HashedLinkedList` a partir de um pacote binário CBOR previamente gerado por `dump()`, gravando todos os seus índices estruturais diretamente no espaço de endereçamento da fábrica.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `data` (`Buffer|Uint8Array`): Carga binária com os dados serializados.
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Pacote CBOR válido.
    - Valor padrão: Nenhum.
  - `options` (`{ cursors?: boolean }`): Configuração de restauração de cursores secundários.
    - Obrigatório: Não.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: `{ cursors: false }`.

- **Retorno**:
  - Tipo: `HashedLinkedList`.
  - Significado: Nova instância de lista encadeada reconstituída e vinculada à arena da fábrica.
  - Garantias: Estrutura completamente operacional associada ao ciclo de vida da fábrica.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `TypeError`: Lançado diretamente caso o pacote binário não pertença ao formato `HashedLinkedList` ou sua versão seja incompatível.

- **Complexidade**:
  - Temporal: O(n), proporcional ao volume de dados deserializados.
  - Espacial: O(n).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  const factory = new HashedLinkedListFactory();
  const listRestaurada = factory.loadHashedLinkedList(buffer);
  ```
---

#### 2.3. Propriedades públicas

##### `memory`

- **Descrição**: 
Referência à instância de `Balloc` gerenciada pela fábrica onde os blocos de índices das listas criadas ou carregadas são alocados.

- **Visibilidade**: Público.

- **Parâmetros**:
  - `_`: Nenhum.

- **Retorno**:
  - Tipo: `Balloc`.
  - Significado: Instância ativa do barramento de alocação compartilhada.
  - Garantias: Objeto operacional configurado com palavras do tipo `32u`.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Nenhum.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  const factory = new HashedLinkedListFactory();
  console.log(factory.memory.wordType); // '32u'
  ```
---

### `HashedLinkedListDeserializationError`

- **Descrição da atividade fim da classe e descrição a arquitetura da classe**:
Classe de exceção especializada que estende a classe padrão `Error`. Tem por finalidade permitir a identificação taxonômica precisa de falhas ocorridas durante a decodificação CBOR, inconsistências de cabeçalho estrutural ou incompatibilidade de versão durante a desserialização autônoma de instâncias de `HashedLinkedList`.

#### 2.1. Constructor

##### `constructor(message, options)`

- **Descrição**: 
Inicializa a exceção especializada com a mensagem informativa e opções adicionais (como a propriedade `cause` para rastreamento da causa raiz original).

- **Visibilidade**: Público.

- **Parâmetros**:
  - `message` (`string`): Descrição textual do erro ocorrido.
    - Obrigatório: Sim.
    - Nulidade: Não Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Nenhuma.
    - Valor padrão: Nenhum.
  - `options` (`ErrorOptions`): Objeto de opções da especificação ECMAScript para erros.
    - Obrigatório: Não.
    - Nulidade: Aceita Nulo.
    - Mutabilidade: Imutável.
    - Restrições: Pode conter o campo `cause`.
    - Valor padrão: Nenhum.

- **Retorno**:
  - Tipo: `HashedLinkedListDeserializationError`.
  - Significado: Instância da exceção especializada.
  - Garantias: Conexão estrita com a hierarquia nativa de `Error`.
  - Ausência de retorno: Impossível.

- **Erros**:
  - `_`: Nenhum.

- **Complexidade**:
  - Temporal: O(1).
  - Espacial: O(1).
  - Amortizada: Não Aplicável.

- **Exemplo**:
  ```javascript
  try {
    HashedLinkedList.load(bufferInvalido);
  } catch (err) {
    if (err instanceof HashedLinkedListDeserializationError) {
      console.error('Falha de desserialização:', err.message, err.cause);
    }
  }
  ```
---

## Apêndice

### A. Contratos relevantes para os testes

1. **Contrato de Inserção e Cardinalidade**:
   - Instâncias recém-criadas devem possuir obrigatoriamente `length === 0`, e as leituras de `head`, `tail` e `current` devem resultar em `undefined`.
   - Invocações de `insert(v)` e `insertFirst(v)` devem retornar o próprio valor `v` e incrementar a propriedade `length` em exatamente uma unidade.
   - Em estruturas contendo apenas um elemento, `head` e `tail` devem retornar referências idênticas a esse mesmo elemento.

2. **Contrato de Remoção (`delete` e `deleteFirst`)**:
   - `delete()` deve retornar `undefined` e não provocar mutações estruturais caso o cursor ativo esteja desposicionado ou esteja situado sobre a cauda (`tail`).
   - `deleteFirst()` em coleção vazia deve retornar `undefined`. Em listas com elemento único, deve restaurar a lista ao estado neutro de vacuidade (`head`, `tail` e `current` indefinidos).
   - Ambas as operações de exclusão devem redirecionar automaticamente os demais cursores que apontavam para o nó removido para o sucessor correspondente.

3. **Contrato de Navegação (`next`, `peek`, `reset`)**:
   - Estando o cursor desposicionado, a primeira execução de `next()` deve posicioná-lo sobre o nó cabeça (`head`) e retornar `true`.
   - Em listas lineares (`isCyclic === false`), ao atingir a cauda (`tail`), invocações subsequentes de `next()` devem retornar `false` e reter a posição na cauda.
   - Em listas cíclicas (`isCyclic === true`), ao atingir a cauda (`tail`), a invocação de `next()` deve retornar `true` e mover o cursor para a cabeça (`head`).
   - `peek()` deve antecipar o valor do próximo avanço sem provocar efeitos colaterais na posição do cursor ativo.
   - `reset()` deve reposicionar o cursor ativo para o estado neutro, fazendo com que `current` retorne `undefined`.

4. **Contrato de Cursores Múltiplos e Concorrentes**:
   - O cursor primário (índice 0) é protegido contra exclusão; `deleteCursor(0)` deve retornar estritamente `false`.
   - A exclusão do cursor atualmente em foco deve provocar a reversão automática do foco de navegação para o cursor padrão (0).
   - `setCursor()` deve persistir o estado do cursor anterior antes de efetuar a ativação do novo cursor selecionado.
   - `cloneCursor()` deve gerar um cursor independente com a mesma posição do cursor clonado.

5. **Contrato de Serialização e Desserialização**:
   - `dump()` deve produzir um buffer binário codificado no formato CBOR.
   - O método estático `HashedLinkedList.load()` encapsula falhas em instâncias de `HashedLinkedListDeserializationError`.
   - A omissão da opção `{ cursors: true }` no processo de carga deve redefinir o cursor para o estado desposicionado.

### B. Ambiguidades e inconsistências

1. **Divergência de Tratamento de Erros na Desserialização**:
   - O método estático público autônomo `HashedLinkedList.load()` captura as exceções e as relança como `HashedLinkedListDeserializationError` contendo a causa raiz. Em contraste, o método `factory.loadHashedLinkedList()` dispara diretamente `TypeError` sem encapsulamento taxonômico na classe de erro especializada, gerando assimetria no tratamento de falhas pelo consumidor da API.

2. **Exposição Irrestrita de Estrutura Interna na Factory**:
   - A classe `HashedLinkedListFactory` mantém a propriedade `memory` como um atributo público desprotegido, permitindo acesso direto ou mutação externa do objeto alocador de baixo nível compartilhado pelas listas.

3. **Assimetria de Validação de Argumentos**:
   - O construtor público autônomo de `HashedLinkedList` valida rigorosamente se o parâmetro `cyclic` pertence aos tipos `boolean`, `null` ou `undefined`, lançando `TypeError` em caso contrário. Já o construtor de `HashedLinkedListFactory` não implementa validações explícitas sobre `memSize` e `metadataSize`, dependendo integralmente do comportamento interno da classe `Balloc`.

### C. Artefatos não documentados

1. **Tokens Simbólicos Internos (`_factoryToken`, `_loadToken`)**:
   - **Motivação**: São símbolos internos não exportados utilizados para comunicação privada entre a fábrica e os construtores sobrecarregados da classe principal, não fazendo parte do contrato público da API de usuário.

2. **Valores Sentinelas de Memória (`UNKNOWN`, `DISABLED`)**:
   - **Motivação**: Representam constantes numéricas de baixo nível utilizadas exclusivamente dentro dos vetores de palavras `32u` do alocador para demarcação de ponteiros nulos e cursores inativos, sendo detalhes internos da implementação estrutural desacoplados da API de usuário.