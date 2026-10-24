# LinkedList API

## 1. `LinkedList`

Lista encadeada implementada sobre a memória gerenciada por `Balloc`. A navegação é controlada por um cursor ativo. A lista pode operar em modo cíclico ou não cíclico.

Balloc é um alocador de memória baseado em bump allocation e pode encontrado em mais detalhes em:
📦 **[Balloc NPM Package](https://www.npmjs.com/package/balloc)** | 🔗 **[Repositório Balloc no GitHub](https://github.com/AugustoVasques75/balloc)**

A API Balloc pode ser encontrada em:
| Idioma | Link |
|---|---|
| Arabic | [./docs/API — balloc.ar.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.ar.md) |
| Chinese | [./docs/API — balloc.zh.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.zh.md) |
| Spanish | [./docs/API — balloc.es.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.es.md) |
| English | [./docs/API — balloc.en.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.en.md) |
| Japanese | [./docs/API — balloc.ja.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.ja.md) |
| Portuguese | [./docs/API — balloc.pt.md](https://github.com/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.pt.md) |

### Construtor

```js
new LinkedList(
    cyclic = false,
    memSize = 128,
    bucketSize = "32u",
    metadataSize = 64,
    memory = new Balloc(memSize, bucketSize, metadataSize)
)
```

| Parâmetro | Tipo | Padrão | Descrição |
|---|---|---|---|
| `cyclic` | `boolean` | `false` | Define se a navegação retorna ao início ao alcançar o final. |
| `memSize` | Conforme `Balloc` | `128` | Tamanho de memória passado ao alocador. |
| `bucketSize` | `string` | `"32u"` | Tipo de elemento configurado no `Balloc`. |
| `metadataSize` | Conforme `Balloc` | `64` | Tamanho dos metadados passado ao alocador. |
| `memory` | `Balloc` | Nova instância de `Balloc` | Memória utilizada pela lista. Permite compartilhar um alocador existente. |

Quando `memory` é fornecido, a lista utiliza essa instância em vez de criar outra.

### Métodos públicos

#### `insert(value)`

Insere um valor no final da lista.

- Se a lista estiver vazia, o novo nó passa a ser `head` e `tail`.
- Não altera a posição do cursor ativo.
- Retorna o próprio `value`.

#### `insertFirst(value)`

Insere um valor no início da lista.

- Se a lista estiver vazia, utiliza o comportamento de `insert(value)`.
- Atualiza `head`.
- Não altera a posição do cursor ativo.
- Retorna o próprio `value`.

#### `delete()`

Remove o nó seguinte ao cursor ativo.

- Retorna `undefined` se o cursor não estiver posicionado em um nó válido ou se estiver em `tail`.
- O cursor ativo permanece no nó anterior ao removido.
- Os outros cursores posicionados no nó removido são atualizados conforme as regras de navegação da lista.
- O armazenamento do nó removido é liberado ou reutilizado conforme o gerenciamento interno de índices.

#### `deleteFirst()`

Remove o primeiro nó da lista.

- Retorna `undefined` se a lista estiver vazia.
- Atualiza `head`.
- Se o nó removido também for `tail`, a lista fica vazia e o cursor ativo é invalidado.
- Se um cursor estiver posicionado no nó removido, ele é invalidado ou atualizado conforme as regras internas de cursor.
- O armazenamento do nó removido é liberado ou reutilizado conforme o gerenciamento interno de índices.

#### `next()`

Avança o cursor ativo e retorna o valor selecionado.

- Se o cursor estiver inválido, inicia a navegação em `head`.
- Em uma lista cíclica, avançar a partir de `tail` retorna a `head`.
- Em uma lista não cíclica, avançar a partir de `tail` retorna `undefined`, sem alterar a posição do cursor.
- Retorna `undefined` quando não há nó selecionável.

#### `peek()`

Retorna o próximo valor que seria selecionado por `next()`, sem avançar o cursor.

- Se o cursor estiver inválido, consulta `head`.
- Se estiver em `tail`, retorna `head` em uma lista cíclica e `undefined` em uma lista não cíclica.
- Retorna `undefined` se não houver nó selecionável.

#### `reset()`

Invalida o cursor ativo.

Após a operação, `current` retorna `undefined`. A próxima chamada a `next()` inicia a navegação em `head`, se houver um nó.

#### `createCursor()`

Cria um cursor adicional e retorna seu identificador numérico.

- O cursor criado começa inválido, sem nó selecionado.
- O identificador pode ser reutilizado conforme o gerenciamento interno de cursores.
- O cursor `0` é o cursor padrão.

#### `deleteCursor(cursor)`

Remove o cursor identificado por `cursor`.

- O cursor `0` não pode ser removido.
- Retorna `false` se o identificador for inválido ou o cursor já estiver removido.
- Retorna `true` quando a remoção é realizada.
- Se o cursor removido for o cursor ativo, o cursor padrão passa a ser o ativo.
- A posição previamente mantida pelo cursor padrão é preservada.

#### `setCursor(cursor)`

Define qual cursor será utilizado como cursor ativo.

- Retorna `true` quando a troca é realizada.
- Retorna `false` quando o identificador é inválido, está fora do intervalo válido ou corresponde a um cursor desativado.
- Uma troca inválida não altera o cursor ativo.
- Cada cursor preserva sua própria posição.

### Getters públicos

| Getter | Retorno | Descrição |
|---|---|---|
| `current` | Valor armazenado ou `undefined` | Valor do nó selecionado pelo cursor ativo. |
| `head` | Valor armazenado ou `undefined` | Valor do primeiro nó. |
| `tail` | Valor armazenado ou `undefined` | Valor do último nó. |
| `isCyclic` | `boolean` | Indica se a lista é cíclica. |
| `length` | `number` | Quantidade lógica de nós da lista. |

`current`, `head` e `tail` retornam `undefined` quando não existe um valor correspondente.

---

## 2. `LinkedListFactory`

Fábrica responsável por manter uma instância compartilhada de `Balloc` e criar listas que utilizam essa mesma instância.

### Construtor

```js
new LinkedListFactory(
    memSize = 128,
    bucketSize = "32u",
    metadataSize = 64
)
```

| Parâmetro | Tipo | Padrão | Descrição |
|---|---|---|---|
| `memSize` | Conforme `Balloc` | `128` | Tamanho de memória passado ao alocador. |
| `bucketSize` | `string` | `"32u"` | Tipo de elemento configurado no `Balloc`. |
| `metadataSize` | Conforme `Balloc` | `64` | Tamanho dos metadados passado ao alocador. |

O construtor cria a instância de `Balloc` mantida pela fábrica.

### Propriedade

| Propriedade | Tipo | Descrição |
|---|---|---|
| `memory` | `Balloc` | Instância de memória compartilhada pelas listas criadas pela fábrica. |

### `createLinkedList(cyclic = false)`

Cria uma nova `LinkedList` que utiliza a instância `memory` mantida pela fábrica.

| Parâmetro | Tipo | Padrão | Descrição |
|---|---|---|---|
| `cyclic` | `boolean` | `false` | Define se a nova lista será cíclica. |

**Retorno:** uma nova instância de `LinkedList`.

A criação utiliza os valores padrão dos parâmetros intermediários do construtor de `LinkedList` e fornece a memória compartilhada da fábrica como último argumento.

```js
createLinkedList(cyclic = false) {
    return new LinkedList(
        cyclic,
        undefined,
        undefined,
        undefined,
        this.memory
    );
}
```

Cada chamada cria uma nova lista, mas reutiliza a mesma instância de `Balloc`.

---

## 3. Tipos de `bucketSize` do `Balloc`

`bucketSize` define o tipo numérico dos elementos do alocador. Não representa a quantidade máxima de nós da lista.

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

---

## 4. Contratos relevantes para os testes

- **Lista vazia:** `head`, `tail` e `current` devem ser verificados conforme o estado do cursor; operações que não encontram um nó retornam `undefined` quando especificado acima.
- **Cursor:** a posição do cursor ativo e as posições dos demais cursores são estados distintos.
- **Lista cíclica:** o retorno de `tail` para `head` aplica-se às operações de navegação descritas para o modo cíclico.
- **Lista não cíclica:** alcançar `tail` não permite avançar para `head`.
- **Fábrica:** listas criadas pela mesma fábrica recebem a mesma referência de `memory`.
- **Remoção:** os valores retornados, a atualização dos cursores e os limites da lista devem ser verificados separadamente.
- **Memória:** reutilização de índices e comportamento interno do alocador devem ser testados conforme o contrato próprio de `Balloc`, sem inferir garantias adicionais a partir da API da lista.
