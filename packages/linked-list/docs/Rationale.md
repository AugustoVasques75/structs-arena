# Documento de Defesa Técnica: Arquitetura e Implementação do Módulo LinkedList em Memória Binária Contígua

## 1. Resumo Executivo e Arquitetura de Alto Nível

O módulo `LinkedList` representa uma solução de alta performance para gerenciamento de estruturas de dados lineares e cíclicas em ambientes JavaScript/Node.js. Diferente das implementações tradicionais que dependem de nós instanciados como objetos dinâmicos no heap do V8 — as quais introduzem fragmentação de memória, *overhead* de ponteiros do *engine* e pressões frequentes do *Garbage Collector* (GC) —, a presente arquitetura projeta a lista encadeada diretamente sobre barramentos de memória binária gerenciados pela biblioteca `Balloc` e serializados via `cbor-x`.

### 1.1 Visão Geral da Arquitetura de Barramento Duplo

A estrutura é fundamentada na separação estrita entre o armazenamento de dados e a topologia de ponteiros de controle através de dois barramentos independentes:

1. **`dataBus` (Barramento de Dados)**: Reservado exclusivamente para os valores primitivos contidos na lista. Suporta tipos numéricos (`8i`, `8u`, `16i`, `16u`, `32i`, `32u`, `32f`, `64i`, `64u`, `64f`), otimizando o *layout* de memória para operações contíguas e *cache locality*.
2. **`idxBus` (Barramento de Índices)**: Configurado estritamente com inteiros sem sinal de 32 bits (`32u`). Gerencia a topologia lógica da lista através dos blocos:
   - `idxNext`: Armazena o ponteiro para o próximo nó.
   - `freeStack`: Pilha LIFO de reciclagem de nós desalocados.
   - `cursorStack`: Pilha de estados de múltiplos cursores de navegação.
   - `cursorFreeStack`: Pilha LIFO de reciclagem de identificadores de cursores desativados.

```text
+-------------------------------------------------------------------------+
|                              LinkedList                                 |
+-------------------------------------------------------------------------+
|  [dataBus: Balloc]                     [idxBus: Balloc (32u)]          |
|  +-----------------------+             +-----------------------------+  |
|  | values: [v0, v1, ...] |             | idxNext: [next0, next1, ...] |  |
|  +-----------------------+             | freeStack: [recycled_idx]   |  |
|                                        | cursorStack: [c0, c1, ...]  |  |
|                                        | cursorFreeStack: [free_c]   |  |
|                                        +-----------------------------+  |
+-------------------------------------------------------------------------+
```

### 1.2 Ecossistema de Classes

- **`LinkedList`**: Classe principal responsável pelas operações de mutação, navegação por cursores, gerenciamento de topologia e serialização.
- **`LinkedListFactory`**: Fábrica especializada que viabiliza a criação e restauração de múltiplas instâncias de `LinkedList` compartilhando o mesmo barramento `memory` (`Balloc`), promovendo alta densidade de dados e reaproveitamento de memória contígua.
- **`LinkedListDeserializationError`**: Exceção especializada para o domínio de restauração binária, garantindo o rastreamento tipado e desacoplado de falhas de desserialização.

---

## 2. Fundamentação e Decisões de Design (Trade-offs)

### 2.1 Alocação por *Bump Allocation* e Reciclagem LIFO vs. V8 Garbage Collection

- **Decisão**: Adotar *bump allocation* apoiado por `Balloc` associado a uma pilha de reciclagem LIFO (`freeStack`) embutida em `idxBus`.
- **Justificativa**: Em cenários de alta frequência de inserção e remoção, o encadeamento padrão do V8 gera milhares de objetos e referências temporárias, provocando pausas imprevisíveis de GC (*stop-the-world*). Com a arquitetura proposta, o nó removido é inserido na pilha `freeStack` ou removido por `pop` contíguo caso esteja no topo físico do bloco. A alocação em `#allocateNode` consome primeiro os índices da `freeStack`, garantindo reuso de memória com complexidade $O(1)$ sem interagir com o heap do V8.
- **Trade-offs**: Restringe os valores armazenados aos tipos suportados pelos buckets de `Balloc`. O ganho de performance e determinismo do tempo de execução compensa a limitação de tipos numéricos primitivos.

### 2.2 Lista Simplesmente Encadeada com Operações Modificadoras Relativas ao Cursor

- **Decisão**: Utilizar encadeamento simples (`idxNext`) em vez de duplo (`prev`/`next`), projetando o método `delete()` para remover o nó *subsequente* ao cursor ativo.
- **Justificativa**: Eliminar os ponteiros de retorno (`prev`) reduz a ocupação de memória do `idxBus` em 50% por nó. Como a remoção altera o nó apontado por `idxNext` da posição atual (`#cursor`), a exclusão é efetuada em tempo constante $O(1)$ sem a necessidade de varredura prévia ou ponteiros reversos.
- **Trade-offs**: A navegação é estritamente unidirecional (avanço via `next()`). A exclusão via `delete()` atua no elemento posterior ao cursor (`#cursor`), exigindo que a aplicação posicione o cursor no elemento imediatamente anterior ao nó que se deseja remover.

### 2.3 Subsistema de Múltiplos Cursores Concorrentes

- **Decisão**: Manter um cursor padrão (ID 0) e permitir a alocação de cursores secundários através das estruturas `cursorStack` e `cursorFreeStack`.
- **Justificativa**: Viabiliza leituras e travessias concorrentes sobre a mesma estrutura de dados em memória contígua. O estado do cursor ativo no momento é mantido em uma variável privada de alto desempenho (`#cursor`), sendo persistido no slot correspondente em `cursorStack` apenas durante trocas de contexto (`setCursor`), exclusão (`deleteCursor`), clonagem (`cloneCursor`) ou serialização (`dump`).
- **Trade-offs**: Métodos que removem nós (`delete` e `deleteFirst`) precisam invocar a rotina privada `#updateCursors` para remapear todos os cursores ativos que apontavam para o nó excluído, resultando em complexidade temporal $O(C)$, onde $C$ é a quantidade de cursores alocados.

### 2.4 Encapsulamento de Construtor por Token Estático Privado

- **Decisão**: Proteger a sobrecarga interna de reconstrução/desserialização do construtor utilizando a verificação do símbolo estático privado `LinkedList.#token`.
- **Justificativa**: Evita que a API pública exponha construtores inseguros ou ambíguos. A reinstanciação a partir de pacotes CBOR é restringida ao método estático público `LinkedList.load` e à fábrica `LinkedListFactory.loadLinkedList`, os quais repassam a credencial privada `#token` com segurança total de escopo.

---

## 3. Conformidade, Invariantes e Garantias Operacionais

### 3.1 Invariantes Estruturais

1. **Estado Vazio**: Uma lista recém-criada ou limpa via `clear()` preserva impreterivelmente `#head === UNKNOWN`, `#tail === UNKNOWN` e `#cursor === UNKNOWN` (onde `UNKNOWN = 0xFFFFFFFF`).
2. **Cursor Padrão Imutável**: O cursor primário de índice `0` nunca pode ser removido pelo método `deleteCursor(0)`, garantindo que sempre exista ao menos um ponto de navegação ativo.
3. **Cálculo da Cardinalidade ($O(1)$)**: A propriedade `length` é determinada em tempo constante por `idxBus.occupied(idxNext) - idxBus.occupied(freeStack)`, mantendo precisão exata entre alocações físicas e remoções salvas na pilha de reciclagem.
4. **Nó Desativado/Sentinela**: Cursores desativados em `cursorStack` recebem o valor `DISABLED` (`0xFFFFFFFE`), impedindo sua seleção via `setCursor` ou duplicação via `cloneCursor`.

### 3.2 Análise Crítica de Inconsistências e Anomalias Encontradas na Implementação

Durante a auditoria técnica da especificação e código-fonte, foram identificadas as seguintes particularidades operacionais:

1. **Checagem de Igualdade Frouxa no Método `next()`**:
   - Na verificação de lista vazia (linha 316): `if (this.#tail === this.#head && this.#head == UNKNOWN) return false;` é utilizado o operador de igualdade frouxa `==`. Embora funcionalmente equivalente a `===` dado que `UNKNOWN` é uma constante numérica bem definida, diverge do padrão estrito de tipagem adotado no restante da base de código.
2. **Erros Tipográficos nas Mensagens de Exceção**:
   - As mensagens lançadas durante falhas de validação de formato e versão no construtor de desserialização (linhas 46 e 47) contêm o erro ortográfico `rebecida` em vez de `recebida` (`Esperada LinkedList, rebecida...` / `Esperada v1, rebecida...`). O tratamento dessas falhas é encapsulado pela exceção customizada `LinkedListDeserializationError`.
3. **Passagem de Argumentos Nulos na Fábrica (`LinkedListFactory`)**:
   - O método `createLinkedList` invoca `new LinkedList(cyclic, null, null, null, this.memory)`. O construtor da `LinkedList` trata adequadamente os parâmetros via operador de coalescência nula (`arg2 ?? 128`, `arg3 ?? "32u"`, `arg4 ?? 64`), garantindo que a injeção do barramento `memory` compartilhado no quinto argumento funcione sem degradação ou estouro de limite de memória.
4. **Redirecionamento Cíclico em `#updateCursors` durante `delete()`**:
   - A invocação `#updateCursors(idx, this.#cyclic && next === this.#tail ? this.#head : next);` redireciona os cursores afetados diretamente para `#head` quando o sucessor do nó excluído coincide com a cauda em listas cíclicas. Essa regra garante a continuidade sem interrupções da iteração circular.

---

## 4. Conclusão Técnica

A arquitetura do módulo `LinkedList` atinge com êxito os objetivos de sistemas de alta performance ao abdicar da alocação convencional no heap do V8 em favor de uma projeção direta em memória binária contígua via `Balloc`. As garantias operacionais de tempo constante $O(1)$ para mutações, o gerenciamento de reciclagem de nós por pilha LIFO e a compatibilidade nativa com múltiplos cursores e serialização compacta em CBOR consolidam o módulo como uma solução robusta, previsível e altamente otimizada para ecossistemas de engenharia de dados e software de baixa latência.