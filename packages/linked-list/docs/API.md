# LinkedList API

## 1. `LinkedList`

Lista encadeada simples implementada sobre blocos de memória gerenciados por `Balloc`. Os valores dos nós são armazenados em um alocador de dados, enquanto os índices dos sucessores e as pilhas auxiliares são mantidos em um alocador independente.

A navegação é controlada por um cursor ativo, com suporte a cursores independentes. A lista pode operar em modo cíclico ou não cíclico.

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


## Árvore ontológica da API

- `LinkedList`
  - **Inserção**
    - `insert(value)` — insere no final.
    - `insertFirst(value)` — insere no início.
  - **Remoção**
    - `delete()` — remove o nó seguinte ao cursor ativo.
    - `deleteFirst()` — remove o primeiro nó.
    - `clear(cyclic)` — remove todos os nós e reinicializa a lista.
  - **Navegação**
    - `next()` — avança o cursor ativo.
    - `peek()` — consulta o próximo valor sem avançar.
    - `reset()` — desposiciona o cursor ativo.
  - **Manipulação de valores**
    - `set(value)` — atualiza o valor do nó selecionado.
  - **Gerenciamento de cursores**
    - `createCursor()` — cria um cursor independente.
    - `cloneCursor(cursor)` — clona a posição de um cursor.
    - `setCursor(cursor)` — seleciona o cursor ativo.
    - `deleteCursor(cursor)` — remove um cursor independente.
  - **Serialização**
    - `dump(options)` — serializa o estado da lista.
    - `load(data, options, memory)` — restaura uma lista serializada.
  - **Propriedades de estado**
    - `current` — valor do nó selecionado.
    - `head` — valor do primeiro nó.
    - `tail` — valor do último nó.
    - `length` — quantidade lógica de nós.
    - `isCyclic` — indica o modo de navegação cíclica.

- `LinkedListFactory`
  - **Criação**
    - `createLinkedList(cyclic)` — cria uma lista com memória compartilhada.
  - **Restauração**
    - `loadLinkedList(data, options)` — restaura uma lista usando a memória compartilhada.
  - **Propriedades de estado**
    - `memory` — instância compartilhada de `Balloc`.

### 1.1. Construtor

A construção pública aceita os parâmetros de navegação e memória:

```js
new LinkedList(cyclic = false, memSize = 128, bucketSize = "32u", metadataSize = 64, memory)
```

O construtor também possui uma sobrecarga interna, usada por `LinkedList.load()`, que recebe um token privado, o pacote serializado, as opções de restauração e, opcionalmente, uma instância de `Balloc`. Essa sobrecarga não constitui uma interface pública de construção.

| Parâmetro | Tipo | Padrão | Descrição |
|---|---|---|---|
| `cyclic` | `boolean` | `false` | Define se a navegação retorna ao início ao alcançar o final. |
| `memSize` | `number` | `128` | Tamanho inicial da memória do alocador de valores. |
| `bucketSize` | `string` | `"32u"` | Tipo numérico dos elementos armazenados no alocador de valores. |
| `metadataSize` | `number` | `64` | Tamanho dos metadados do alocador de valores. |
| `memory` | `Balloc` | Nova instância | Instância de `Balloc` compartilhada para armazenar os valores. |

Quando `memory` é omitido, o construtor cria uma nova instância de `Balloc` com os parâmetros de memória informados.

Quando `memory` é fornecido, a lista utiliza essa instância para armazenar os valores. Os índices dos sucessores e as pilhas auxiliares continuam sendo mantidos em uma instância independente de `Balloc`. O tamanho e o cabeçalho desse alocador de índices são obtidos da instância compartilhada.

`bucketSize` define o tipo numérico dos valores do nós.

| Valor | Tipo |
|---|---|
| `"8i"` | Inteiro com sinal de 8 bits |
| `"16i"` | Inteiro com sinal de 16 bits |
| `"32i"` | Inteiro com sinal de 32 bits |
| `"64i"` | Inteiro com sinal de 64 bits |
| `"8u"` | Inteiro sem sinal de 8 bits |
| `"16u"` | Inteiro sem sinal de 16 bits |
| `"32u"` | Inteiro sem sinal de 32 bits |
| `"64u"` | Inteiro sem sinal de 64 bits |
| `"32f"` | Ponto flutuante de 32 bits |
| `"64f"` | Ponto flutuante de 64 bits |

O padrão utilizado por `LinkedList` e `LinkedListFactory` é `"32u"`.

A aceitação efetiva de cada tipo depende da implementação de `Balloc`. Tipos não confirmados pela implementação não devem ser tratados como suportados.

O construtor também possui uma sobrecarga interna utilizada por `LinkedList.load()` para restaurar uma lista a partir de um pacote serializado. Essa sobrecarga recebe um token privado da classe, o pacote binário, as opções de restauração e, opcionalmente, uma instância de `Balloc`. Não constitui uma interface pública de construção.

**Exceções**

- `TypeError`: lançada quando o pacote de restauração não possui o formato `"LinkedList"` ou a versão `1` esperados.

### 1.2. Métodos públicos

#### `insert(value)`

Insere um valor no final da lista.

- Se a lista estiver vazia, o novo nó passa a ser `head` e `tail`.
- Caso contrário, o antigo `tail` passa a apontar para o novo nó.
- Não altera a posição do cursor ativo.
- Retorna o próprio `value`.

**Retorno:** `*` — o valor inserido.

#### `insertFirst(value)`

Insere um valor no início da lista.

- Se a lista estiver vazia, delega a inserção para `insert(value)`.
- Caso contrário, o novo nó passa a apontar para o antigo `head` e torna-se o novo `head`.
- Não altera a posição do cursor ativo.
- Retorna o próprio `value`.

**Retorno:** `*` — o valor inserido.

#### `delete()`

Remove o nó imediatamente seguinte ao cursor ativo.

- Retorna `undefined` se o cursor não estiver posicionado ou se estiver em `tail`.
- O cursor ativo permanece no nó anterior ao removido.
- Os demais cursores que selecionam o nó removido são atualizados conforme as regras de navegação da lista.
- Em modo cíclico, a atualização de cursores pode direcionar a seleção ao `head` quando o sucessor do nó removido corresponde ao `tail`.
- Se o índice removido ocupar a última posição física da alocação, ele é removido do final dos blocos de valores e sucessores.
- Caso contrário, o índice é armazenado em `freeStack` para reutilização posterior.

**Retorno:** `*` — valor removido ou `undefined` quando não há nó removível.

#### `deleteFirst()`

Remove o primeiro nó da lista.

- Retorna `undefined` se a lista estiver vazia.
- Atualiza `head` para o sucessor do nó removido.
- Se o nó removido também for `tail`, a lista fica vazia e `head`, `tail` e o cursor ativo são invalidados.
- Se o cursor ativo estiver posicionado no nó removido, ele passa a ficar sem posição selecionada.
- Os demais cursores que selecionam o nó removido são atualizados conforme as regras de navegação da lista.
- O índice removido é retirado fisicamente quando ocupa a última posição da alocação; caso contrário, é armazenado em `freeStack` para reutilização.

**Retorno:** `*` — valor removido ou `undefined` quando a lista está vazia.

#### `set(value)`

Atualiza o valor armazenado no nó atualmente selecionado pelo cursor ativo.

- Substitui o valor do nó sem alterar sua posição, os links da lista ou o estado dos demais cursores.
- Se o cursor não estiver posicionado, não realiza alterações.

| Parâmetro | Tipo | Descrição |
|---|---|---|
| `value` | `*` | Novo valor a ser armazenado no nó selecionado. |

**Retorno:** `boolean` — `true` quando o valor é atualizado; `false` quando nenhum nó está selecionado.

#### `next()`

Avança o cursor ativo e informa se o avanço foi realizado.

- Se o cursor estiver desposicionado, seleciona `head`.
- Em uma lista cíclica, avançar a partir de `tail` seleciona `head`.
- Em uma lista não cíclica, se o cursor já estiver em `tail`, retorna `false` sem alterar sua posição.
- Quando a lista está vazia, retorna `false`.

**Retorno:** `boolean` — `true` após o avanço; `false` quando não há nó selecionável.

#### `peek()`

Retorna o valor que seria selecionado pela próxima chamada a `next()`, sem modificar a posição do cursor.

- Se o cursor estiver inválido, retorna o valor de `head`.
- Se estiver em `tail`, retorna o valor de `head` em uma lista cíclica.
- Se estiver em `tail` em uma lista não cíclica, retorna `undefined`.
- Se a lista estiver vazia, retorna `undefined`.

**Retorno:** `*` — próximo valor selecionável ou `undefined`.

#### `reset()`

Invalida a posição do cursor ativo.

- Após a operação, `current` retorna `undefined`.
- A próxima chamada a `next()` posiciona o cursor em `head`, se houver um nó.
- Não modifica os nós, seus valores, os links ou o comprimento da lista.

**Retorno:** `void`.

#### `clear(cyclic = this.#cyclic)`

Remove todos os nós e reinicializa os blocos utilizados pela lista.

| Parâmetro | Tipo | Padrão | Descrição |
|---|---|---|---|
| `cyclic` | `boolean` | `this.#cyclic` (modo atual) | Define o modo de navegação após a limpeza. |

A operação:

- Os nós da lista são removidos.
- Atualiza o modo cíclico conforme o argumento.
- Invalida `head`, `tail` e a posição do cursor ativo.
- O cursor ativo retorna ao cursor padrão, de identificador 0.
- Libera as alocações de valores, sucessores e cursores.
- Executa a coleta de lixo dos alocadores.
- Cria novos blocos vazios para os valores, sucessores e cursores.
- Reinicializa o cursor padrão como não posicionado.

A limpeza mantém as instâncias dos alocadores associadas à lista, mas recria as alocações utilizadas.
A lista pode criar novos cursores normalmente depois de `clear()`.

**Retorno:** `void`.

#### `createCursor()`

Cria um cursor independente para a lista.

- O novo cursor começa sem posição selecionada.
- Sua primeira chamada a `next()` o posiciona em `head`, se a lista não estiver vazia.
- O cursor criado não altera a posição do cursor ativo.
- Identificadores anteriormente liberados podem ser reutilizados.
- O cursor padrão possui identificador `0`.

**Retorno:** `number` — identificador do novo cursor.

#### `deleteCursor(cursor)`

Remove um cursor independente.

| Parâmetro | Tipo | Descrição |
|---|---|---|
| `cursor` | `number` | Identificador do cursor a remover. |

- O cursor padrão, identificado por `0`, não pode ser removido.
- Identificadores não inteiros, negativos, inexistentes ou já removidos são rejeitados.
- Se o cursor removido for o cursor ativo, o cursor padrão passa a ser o ativo.
- A posição mantida pelo cursor padrão é preservada.
- Cursores removidos podem ter seus identificadores reutilizados.

**Retorno:** `boolean` — `true` quando o cursor é removido; `false` quando o identificador não corresponde a um cursor removível.

#### `setCursor(cursor)`

Seleciona o cursor que será utilizado pelas operações dependentes de navegação.

| Parâmetro | Tipo | Descrição |
|---|---|---|
| `cursor` | `number` | Identificador do cursor a selecionar. |

- A troca preserva a posição armazenada no cursor selecionado.
- A posição do cursor que deixa de ser ativo é armazenada para uso posterior.
- O cursor padrão possui identificador `0`.
- Identificadores inválidos, inexistentes ou pertencentes a cursores desativados não alteram o cursor ativo.

**Retorno:** `boolean` — `true` quando a seleção é realizada; `false` quando o cursor não pode ser selecionado.

#### `cloneCursor(cursor)`

Cria um novo cursor independente copiando a posição de outro cursor.

| Parâmetro | Tipo | Descrição |
|---|---|---|
| `cursor` | `number` | Identificador do cursor cuja posição será copiada. |

- Copia a posição atual do cursor de origem, inclusive seu estado não posicionado.
- Não altera o cursor de origem.
- Não altera qual cursor permanece ativo.
- Pode reutilizar um identificador previamente liberado.
- Rejeita identificadores inválidos, inexistentes ou pertencentes a cursores removidos.

**Retorno:** `number | undefined` — identificador do novo cursor ou `undefined` quando a origem é inválida.

#### `dump(options = { cursors: false })`

Serializa o estado da lista em um pacote binário.

| Parâmetro | Tipo | Padrão | Descrição |
|---|---|---|---|
| `options` | `object` | `{ cursors: false }` | Opções de serialização. |
| `options.cursors` | `boolean` | `false` | Define se os dados dos cursores devem ser incluídos. |

O pacote contém:

- Identificador do formato: `"LinkedList"`.
- Versão do formato: `1`.
- Modo de navegação cíclica.
- Tipo numérico utilizado no alocador de valores.
- Índices de `head` e `tail`.
- Dados serializados dos valores e dos sucessores.
- Pilha de índices livres.
- Quando `options.cursors` é verdadeiro, dados dos cursores, da pilha de cursores e da pilha de identificadores livres.

Quando a opção de cursores está desativada, o índice do cursor ativo é serializado como `0`, e as pilhas de cursores são omitidas do pacote.

**Retorno:** `Uint8Array` — pacote binário que pode ser utilizado por `LinkedList.load()`.

#### `LinkedList.load(data, options = { cursors: false }, memory)`

Restaura uma lista encadeada a partir de um pacote binário produzido por `dump()`.

| Parâmetro | Tipo | Padrão | Descrição |
|---|---|---|---|
| `data` | `Buffer \| Uint8Array` | Obrigatório | Pacote binário serializado. |
| `options` | `object` | `{ cursors: false }` | Opções de restauração. |
| `options.cursors` | `boolean` | `false` | Define se os cursores presentes no pacote devem ser restaurados. |
| `memory` | `Balloc` | Nova instância | Alocador compartilhado utilizado para restaurar os valores. |

A operação decodifica o pacote e cria uma nova instância de `LinkedList`, restaurando o modo cíclico, os limites da lista, os valores, os sucessores e a pilha de índices livres.

Os cursores e suas pilhas auxiliares são restaurados somente quando:

1. O pacote contém os dados dos cursores.
2. `options.cursors` é verdadeiro.

Caso contrário, a lista é restaurada sem recuperar o estado serializado dos cursores. O cursor ativo é inicializado a partir do estado padrão da restauração.

Quando `memory` é fornecido, ele é utilizado para carregar os valores restaurados. Os índices e as pilhas auxiliares são mantidos em um alocador independente.

**Retorno:** `LinkedList` — nova instância restaurada.

**Exceções**

- `TypeError`: lançada quando o formato ou a versão do pacote não corresponde ao esperado.

### 1.3. Getters públicos

| Getter | Retorno | Descrição |
|---|---|---|
| `current` | `* \| undefined` | Valor do nó selecionado pelo cursor ativo. |
| `head` | `* \| undefined` | Valor armazenado no primeiro nó da lista. |
| `tail` | `* \| undefined` | Valor armazenado no último nó da lista. |
| `isCyclic` | `boolean` | Indica se a navegação é cíclica. |
| `length` | `number` | Quantidade lógica de nós presentes na lista. |

#### `current`

Retorna o valor do nó selecionado pelo cursor ativo sem avançar a navegação.

- Não modifica a posição do cursor.
- Pode ser consultado repetidamente sem alterar o estado da lista.
- Retorna `undefined` quando o cursor não está posicionado em um nó válido, incluindo após `reset()` ou quando uma operação de remoção invalida sua posição.

#### `head`

Retorna o valor do primeiro nó, independentemente da posição do cursor.

Retorna `undefined` quando a lista está vazia.

#### `tail`

Retorna o valor do último nó, independentemente da posição do cursor.

Retorna `undefined` quando a lista está vazia.

#### `isCyclic`

Retorna `true` quando a navegação é cíclica e `false` caso contrário.

Em modo cíclico, a navegação a partir de `tail` retorna a `head`. Em modo não cíclico, a navegação não avança além de `tail`.

#### `length`

Retorna a quantidade lógica de nós presentes na lista.

O valor é calculado subtraindo a quantidade de índices livres em `freeStack` da quantidade de índices ocupados em `idxNext`.

Alterações na posição dos cursores não modificam `length`.

---

## 2. `LinkedListFactory`

Fábrica responsável por manter uma instância compartilhada de `Balloc` e criar listas que utilizam essa mesma instância para armazenar os valores.

### 2.1. Construtor

```js
new LinkedListFactory(
    memSize = 128,
    bucketSize = "32u",
    metadataSize = 64
)
```

| Parâmetro | Tipo | Padrão | Descrição |
|---|---|---|---|
| `memSize` | `number` | `128` | Tamanho inicial da memória do alocador. |
| `bucketSize` | `string` | `"32u"` | Tipo numérico dos elementos do alocador. |
| `metadataSize` | `number` | `64` | Tamanho dos metadados do alocador. |

O construtor cria uma instância de `Balloc`, armazenada na propriedade `memory`.

### 2.2. Propriedade pública

| Propriedade | Tipo | Descrição |
|---|---|---|
| `memory` | `Balloc` | Instância de memória compartilhada pelas listas criadas ou restauradas pela fábrica. |

### 2.3. `createLinkedList(cyclic = false)`

Cria uma nova `LinkedList` utilizando a instância `memory` mantida pela fábrica.

| Parâmetro | Tipo | Padrão | Descrição |
|---|---|---|---|
| `cyclic` | `boolean` | `false` | Define se a nova lista será cíclica. |

**Retorno:** `LinkedList` — nova lista.

A implementação fornece a memória compartilhada como quinto argumento do construtor:

```js
createLinkedList(cyclic = false) {
    return new LinkedList(cyclic, null, null, null, this.memory);
}
```

Os argumentos intermediários não são utilizados para configurar um novo alocador quando `memory` é fornecido.

Cada chamada cria uma nova lista, mas reutiliza a mesma instância de `Balloc`. Os alocadores utilizados para os índices dos sucessores e as pilhas auxiliares permanecem independentes para cada lista.

### 2.4. `loadLinkedList(data, options = { cursors: false })`

Restaura uma lista encadeada a partir de um pacote binário produzido por `LinkedList.dump()`, utilizando a memória compartilhada da fábrica.

| Parâmetro | Tipo | Padrão | Descrição |
|---|---|---|---|
| `data` | `Buffer \| Uint8Array` | Obrigatório | Pacote binário serializado. |
| `options` | `object` | `{ cursors: false }` | Opções de restauração. |
| `options.cursors` | `boolean` | `false` | Define se os dados dos cursores presentes no pacote devem ser restaurados. |

A implementação delega a restauração para `LinkedList.load()`, fornecendo `this.memory` como alocador dos valores.

**Retorno:** `LinkedList` — nova lista restaurada.

**Exceções**

- `TypeError`: propagada quando o pacote possui formato ou versão inválidos.

---


## Apêndice.

### A. Contratos relevantes para os testes

- **Lista vazia:** `head`, `tail` e `current` retornam `undefined` quando não há um valor correspondente. `next()` retorna `false`; `peek()`, `delete()` e `deleteFirst()` retornam `undefined` quando não há nó selecionável ou removível, conforme seus contratos.
- **Cursor ativo:** `current`, `next()`, `peek()` e `reset()` operam sobre o cursor selecionado por `setCursor()`.
- **Cursores independentes:** cada cursor mantém sua própria posição de navegação. Criar, clonar, selecionar ou remover um cursor não deve ser confundido com modificar a estrutura dos nós.
- **Lista cíclica:** alcançar `tail` permite retornar a `head` na navegação. As operações de remoção também consideram o modo cíclico ao atualizar os cursores que selecionam nós removidos.
- **Lista não cíclica:** alcançar `tail` não permite avançar para `head`. Uma chamada a `next()` que encontra o cursor em `tail` retorna `false` e preserva sua posição.
- **Inserção:** `insert()` e `insertFirst()` não reposicionam o cursor ativo.
- **Remoção:** devem ser verificados separadamente o valor retornado, a atualização dos limites da lista, a posição dos cursores e a reutilização dos índices.
- **Serialização:** os dados dos cursores só são incluídos quando `dump({ cursors: true })` é utilizado. A restauração desses dados depende também de `options.cursors` em `load()` ou `loadLinkedList()`.
- **Fábrica:** listas criadas ou restauradas pela mesma fábrica utilizam a mesma referência de `memory` para os valores, mas mantêm alocadores independentes para os índices e as pilhas auxiliares.
- **Memória:** a reutilização de índices e o comportamento interno dos alocadores devem ser testados conforme o contrato de `Balloc`, sem inferir garantias adicionais a partir da API da lista.

