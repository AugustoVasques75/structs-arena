# Contrato Público da API

## HashedDoubledLinkedList

**Base documental:** `05-11-2026-API-index.js.raw.md`\
**Escopo:** superfície pública documentada da implementação analisada.\
**Status:** contrato derivado da API bruta; não constitui especificação
de endpoints HTTP.

------------------------------------------------------------------------

## 1. Visão geral

`HashedDoubledLinkedList` implementa uma lista duplamente ligada
indexada. Os dados dos elementos são mantidos em `dataBus`; a topologia
e os índices são armazenados em buffers gerenciados por `Balloc`. Os nós
são identificados por índices numéricos, e não por objetos de nó
conectados por referências do runtime.

A implementação oferece:

-   inserção e remoção nas extremidades e em relação ao cursor;
-   navegação linear ou cíclica;
-   um cursor principal e cursores independentes;
-   reciclagem LIFO de índices de nós e de cursores;
-   serialização e restauração em CBOR;
-   compartilhamento de uma arena `Balloc` por meio de
    `HashedDoubledLinkedListFactory`.

### Dependências externas

  -----------------------------------------------------------------------
  Dependência                         Responsabilidade
  ----------------------------------- -----------------------------------
  `Balloc`                            Alocação, gerenciamento,
                                      redimensionamento, liberação e dump
                                      de buffers.

  `cbor-x`                            Codificação e decodificação CBOR
                                      (`encode`/`decode`).
  -----------------------------------------------------------------------

Referências: - [Balloc --- NPM](https://www.npmjs.com/package/balloc) -
[Balloc --- GitHub](https://github.com/AugustoVasques75/balloc) -
[cbor-x --- NPM](https://www.npmjs.com/package/cbor-x) - [cbor-x ---
GitHub](https://github.com/kriszyp/cbor-x)

------------------------------------------------------------------------

## 2. Superfície pública

### 2.1 Classes e membros

  ----------------------------------------------------------------------------------------------------
  Símbolo                                         Tipo                    Descrição
  ----------------------------------------------- ----------------------- ----------------------------
  `HashedDoubledLinkedList`                       Classe                  Estrutura de lista e
                                                                          operações sobre seus
                                                                          elementos.

  `HashedDoubledLinkedListFactory`                Classe                  Cria e restaura listas
                                                                          usando uma arena `Balloc`
                                                                          compartilhada.

  `HashedDoubledLinkedListDeserializationError`   Classe `Error`          Erro tipado de
                                                                          decodificação/restauração.
  ----------------------------------------------------------------------------------------------------

### 2.2 Inventário de membros de `HashedDoubledLinkedList`

**Construção e restauração**

-   `new HashedDoubledLinkedList(cyclic = false, capacity = 128, bucketSize = "32u", metadataSize = 64, memory?)`
-   `static load(data, options = { cursors: false }, memory?)`

**Inserção e atualização**

-   `insertAfter(value)`
-   `insertBefore(value)`
-   `insertHead(value)`
-   `insertTail(value)`
-   `set(value)`

**Remoção**

-   `delete(forward = true)`
-   `deleteBefore(forward = true)`
-   `deleteAfter(forward = true)`
-   `deleteHead(forward = true)`
-   `deleteTail(forward = true)`

**Navegação e inspeção**

-   `next()`
-   `previous()`
-   `peekAfter()`
-   `peekBefore()`
-   `reset()`

**Gerenciamento da lista e dos cursores**

-   `clear(cyclic = this.#cyclic)`
-   `createCursor()`
-   `deleteCursor(cursor)`
-   `setCursor(cursor)`
-   `cloneCursor(cursor)`

**Persistência**

-   `dump(options = { cursors: false })`

**Getters**

-   `current`
-   `tail`
-   `isCyclic`
-   `length`

### 2.3 Inventário de `HashedDoubledLinkedListFactory`

-   `new HashedDoubledLinkedListFactory(memSize = 128, bucketSize = "32u", metadataSize = 64)`
-   `createHashedDoubledLinkedList(cyclic = false)`
-   `loadHashedDoubledLinkedList(data, options = { cursors: false })`
-   Propriedade pública `memory`, contendo a instância compartilhada de
    `Balloc`.

### 2.4 Inventário de `HashedDoubledLinkedListDeserializationError`

-   `new HashedDoubledLinkedListDeserializationError(message, options?)`
-   Herda de `Error`.
-   Define `name` como `"HashedDoubledLinkedListDeserializationError"`.
-   Aceita `ErrorOptions`, incluindo `cause`.

------------------------------------------------------------------------

## 3. Convenções do contrato

### 3.1 Valores e sentinelas

Os métodos recebem e armazenam valores JavaScript sem restrição de tipo
(`*`), incluindo `null` e `undefined`, salvo quando o parâmetro possui
tipo específico.

`undefined` também é usado como retorno de ausência em várias operações.
Portanto, nos métodos de consulta, não é possível distinguir apenas pelo
retorno `undefined` entre: - ausência de elemento na posição consultada;
e - elemento existente cujo valor armazenado é explicitamente
`undefined`.

As sentinelas `UNKNOWN` e `DISABLED` são detalhes internos, não membros
públicos exportados.

### 3.2 Cursor principal

O cursor de identificador `0` é o cursor principal. A posição zero de
`cursorStack` é reservada a ele e `deleteCursor(0)` é rejeitado. A
instância mantém apenas um cursor ativo por vez; os demais estados
posicionais ficam armazenados no buffer de cursores.

### 3.3 Topologia

A lista pode ser linear ou cíclica. Em uma lista cíclica, a navegação e
as consultas relativas atravessam as extremidades: - `next()` no último
elemento retorna ao primeiro; - `previous()` no primeiro elemento
retorna ao último; - `peekAfter()` no último elemento consulta o
primeiro; - `peekBefore()` no primeiro elemento consulta o último.

Em uma lista linear, as operações de navegação nas extremidades não
avançam e retornam `false`; as consultas relativas retornam `undefined`.

### 3.4 Retornos de ausência

  -----------------------------------------------------------------------
  Retorno                             Interpretação contratual
  ----------------------------------- -----------------------------------
  `undefined`                         Ausência de elemento/posição,
                                      cursor inválido para a operação ou
                                      retorno de valor armazenado igual a
                                      `undefined`, conforme o método.

  `false`                             Operação booleana não realizada,
                                      cursor inválido ou limite de
                                      navegação atingido.

  `true`                              Operação booleana realizada com
                                      sucesso.
  -----------------------------------------------------------------------

A interpretação deve considerar o método chamado; `undefined` não é um
erro tipado.

------------------------------------------------------------------------

## 4. Construção e restauração da lista

### `new HashedDoubledLinkedList(cyclic = false, capacity = 128, bucketSize = "32u", metadataSize = 64, memory?)`

Cria uma lista vazia. O primeiro argumento configura a ciclicidade. Os
argumentos seguintes configuram a criação do `Balloc`, exceto quando uma
instância externa é fornecida em `memory`.

  ------------------------------------------------------------------------
  Parâmetro        Tipo                            Padrão Contrato
  ---------------- ---------------- --------------------- ----------------
  `cyclic`         `boolean`                      `false` Define a
                                                          topologia de
                                                          navegação.

  `capacity`       `number`                         `128` Capacidade
                                                          inicial do
                                                          alocador quando
                                                          não há `memory`
                                                          injetado.

  `bucketSize`     `string`                       `"32u"` Tipo de bucket
                                                          do `Balloc`.

  `metadataSize`   `number`                          `64` Tamanho de
                                                          metadados do
                                                          `Balloc`.

  `memory`         `Balloc`                   `undefined` Alocador externo
                                                          opcional.
  ------------------------------------------------------------------------

Na criação, a instância inicializa `dataBus` como objeto sem protótipo e
aloca os buffers de valores, índices anterior/próximo, pilha de nós
livres e estruturas de cursores. O cursor principal começa sem posição.

**Retorno:** instância de `HashedDoubledLinkedList`.

**Efeitos:** alocação de buffers em `Balloc`.

> A implementação também contém um caminho interno de construção usado
> na desserialização. Esse caminho é discriminado por token privado e
> não integra a assinatura pública de uso.

### `static load(data, options = { cursors: false }, memory?)`

Restaura uma lista a partir do buffer CBOR produzido por `dump()`.

  ------------------------------------------------------------------------------
  Parâmetro           Tipo              Padrão                 Contrato
  ------------------- ----------------- ---------------------- -----------------
  `data`              `Uint8Array`      ---                    Payload CBOR
                                                               compatível com o
                                                               formato e versão
                                                               suportados.

  `options`           `Object`          `{ cursors: false }`   Opções de
                                                               restauração.

  `options.cursors`   `boolean`         `false`                Solicita a
                                                               restauração dos
                                                               cursores quando o
                                                               pacote os contém.

  `memory`            `Balloc`          `undefined`            Arena de destino
                                                               opcional.
  ------------------------------------------------------------------------------

**Retorno:** nova instância restaurada.

**Falhas:** lança `HashedDoubledLinkedListDeserializationError`; a causa
original é preservada em `cause`.

O pacote aceito deve conter `format === "HashedDoubledLinkedList"` e
`version === 1`. Se os cursores não forem restaurados, a instância é
criada com o cursor principal inativo e estruturas de cursores novas.

------------------------------------------------------------------------

## 5. Inserção e atualização

### `insertAfter(value)`

Insere `value` imediatamente após o nó do cursor ativo.

-   **Parâmetro:** `value` --- qualquer valor JavaScript, inclusive
    `null` e `undefined`.
-   **Retorno:** o próprio `value`; retorna `undefined` se o cursor
    ativo estiver sem posição.
-   **Posição do cursor:** permanece no nó original.
-   **Complexidade:** O(1) amortizado, exceto eventual realocação dos
    buffers.
-   **Condição impeditiva:** cursor ativo sem nó selecionado.

Se a lista estiver vazia, o novo nó torna-se cabeça e cauda. Se o cursor
estiver na cauda, o novo nó passa a ser a cauda.

### `insertBefore(value)`

Insere `value` imediatamente antes do nó do cursor ativo.

-   **Parâmetro:** `value` --- qualquer valor JavaScript.
-   **Retorno:** o próprio `value`; retorna `undefined` se o cursor
    estiver sem posição.
-   **Posição do cursor:** permanece no nó original.
-   **Complexidade:** O(1) amortizado.
-   **Condição impeditiva:** cursor ativo sem nó selecionado.

Se o cursor estiver na cabeça, o novo nó passa a ser a cabeça.

### `insertHead(value)`

Insere `value` na cabeça da lista.

-   **Parâmetro:** `value` --- qualquer valor JavaScript.
-   **Retorno:** o próprio `value`.
-   **Posição dos cursores:** não é alterada.
-   **Complexidade:** O(1) amortizado.

Em lista vazia, o novo nó também é a cauda.

### `insertTail(value)`

Insere `value` na cauda da lista.

-   **Parâmetro:** `value` --- qualquer valor JavaScript.
-   **Retorno:** o próprio `value`.
-   **Posição dos cursores:** não é alterada.
-   **Complexidade:** O(1) amortizado.

Em lista vazia, o novo nó também é a cabeça.

### `set(value)`

Substitui o valor do nó selecionado pelo cursor ativo, sem alterar a
topologia.

-   **Parâmetro:** `value` --- qualquer valor JavaScript.
-   **Retorno:** `true` quando atualiza; `false` quando o cursor está
    sem posição.
-   **Complexidade:** O(1).
-   **Efeito:** sobrescreve o dado correspondente em `dataBus`.

------------------------------------------------------------------------

## 6. Remoção

Os métodos de remoção retornam o valor anteriormente armazenado no nó
removido. Quando não há nó elegível, retornam `undefined`.

O parâmetro `forward` controla o reposicionamento dos cursores que
apontavam para o nó removido: - `true` (padrão): direciona para o
sucessor, quando aplicável; - `false`: direciona para o antecessor ou
para `UNKNOWN`, conforme a operação e a extremidade.

A remoção libera o identificador estrutural para reutilização. A
atualização de cursores pode tornar o custo proporcional ao número de
cursores registrados.

### `delete(forward = true)`

Remove o elemento apontado pelo cursor ativo.

-   **Parâmetro:** `forward` --- `boolean`, padrão `true`.
-   **Retorno:** valor removido; `undefined` se o cursor estiver sem
    posição.
-   **Cursor ativo:** passa para o sucessor quando `forward` é
    verdadeiro ou para o antecessor quando falso, respeitadas as
    delegações para remoção de cabeça/cauda.
-   **Complexidade:** O(C), sendo C o número de cursores ocupados.

### `deleteBefore(forward = true)`

Remove o elemento imediatamente anterior ao cursor ativo.

-   **Parâmetro:** `forward` --- `boolean`, padrão `true`.
-   **Retorno:** valor removido; `undefined` se não houver cursor ativo
    ou antecessor.
-   **Cursor ativo:** permanece na posição original.
-   **Cursores sobre o nó removido:** reposicionados conforme `forward`.
-   **Complexidade:** O(C).

Se o antecessor for a cabeça, delega para `deleteHead(forward)`.

### `deleteAfter(forward = true)`

Remove o elemento imediatamente posterior ao cursor ativo.

-   **Parâmetro:** `forward` --- `boolean`, padrão `true`.
-   **Retorno:** valor removido; `undefined` se não houver cursor ativo
    ou sucessor.
-   **Cursor ativo:** permanece na posição original.
-   **Cursores sobre o nó removido:** reposicionados conforme `forward`.
-   **Complexidade:** O(C).

Se o sucessor for a cauda, delega para `deleteTail(forward)`.

### `deleteHead(forward = true)`

Remove o primeiro elemento.

-   **Parâmetro:** `forward` --- `boolean`, padrão `true`.
-   **Retorno:** valor removido; `undefined` se a lista estiver vazia.
-   **Cursores sobre a cabeça removida:** vão para a nova cabeça quando
    `forward` é verdadeiro; vão para `UNKNOWN` quando falso.
-   **Complexidade:** O(C).

Se a lista tinha apenas um nó, cabeça e cauda passam a ficar sem
posição.

### `deleteTail(forward = true)`

Remove o último elemento.

-   **Parâmetro:** `forward` --- `boolean`, padrão `true`.
-   **Retorno:** valor removido; `undefined` se a lista estiver vazia.
-   **Cursores sobre a cauda removida:** vão para a nova cauda quando
    `forward` é verdadeiro; vão para `UNKNOWN` quando falso.
-   **Complexidade:** O(C).

Se a lista tinha apenas um nó, cabeça e cauda passam a ficar sem
posição.

------------------------------------------------------------------------

## 7. Navegação e inspeção

### `next()`

Move o cursor ativo para o próximo elemento.

-   **Retorno:** `true` se posicionou ou avançou; `false` se a lista
    está vazia ou se o cursor já está na cauda de uma lista linear.
-   **Cursor sem posição:** posiciona na cabeça, se houver elementos.
-   **Lista cíclica:** da cauda retorna à cabeça.
-   **Complexidade:** O(1).

### `previous()`

Move o cursor ativo para o elemento anterior.

-   **Retorno:** `true` se posicionou ou recuou; `false` se a lista está
    vazia ou se o cursor já está na cabeça de uma lista linear.
-   **Cursor sem posição:** posiciona na cauda, se houver elementos.
-   **Lista cíclica:** da cabeça retorna à cauda.
-   **Complexidade:** O(1).

### `peekAfter()`

Consulta o valor seguinte sem mover o cursor.

-   **Retorno:** valor do sucessor lógico ou `undefined` quando não
    existe.
-   **Cursor sem posição:** consulta a cabeça.
-   **Cursor na cauda:** consulta a cabeça em lista cíclica; retorna
    `undefined` em lista linear.
-   **Complexidade:** O(1).
-   **Efeito colateral:** nenhum.

### `peekBefore()`

Consulta o valor anterior sem mover o cursor.

-   **Retorno:** valor do antecessor lógico ou `undefined` quando não
    existe.
-   **Cursor sem posição:** consulta a cauda.
-   **Cursor na cabeça:** consulta a cauda em lista cíclica; retorna
    `undefined` em lista linear.
-   **Complexidade:** O(1).
-   **Efeito colateral:** nenhum.

### `reset()`

Desassocia o cursor ativo, sem remover elementos ou alterar os demais
cursores.

-   **Parâmetros:** nenhum.
-   **Retorno:** `undefined` (sem retorno explícito).
-   **Efeito:** a próxima chamada a `next()` começa pela cabeça;
    `previous()` começa pela cauda.
-   **Complexidade:** O(1).

------------------------------------------------------------------------

## 8. Gerenciamento da lista

### `clear(cyclic = this.#cyclic)`

Esvazia integralmente a lista e recria os buffers estruturais.

-   **Parâmetro:** `cyclic` --- `boolean`, padrão igual à ciclicidade
    atual.
-   **Retorno:** `undefined` (sem retorno explícito).
-   **Efeitos:** remove todos os nós, descarta todos os cursores
    independentes, recria o cursor principal inativo e executa `gc()` no
    `Balloc`.
-   **Pós-condição:** `length === 0`; `current` e `tail` retornam
    `undefined`; `cursorStack` contém somente o cursor principal.
-   **Atenção:** operação destrutiva; posições de cursores independentes
    são perdidas.

------------------------------------------------------------------------

## 9. Cursores independentes

Os cursores permitem manter posições de navegação independentes sobre a
mesma lista. Apenas um cursor fica ativo para as operações posicionais
em cada instante. O identificador `0` pertence ao cursor principal.

### `createCursor()`

Cria um cursor independente, inicialmente sem posição.

-   **Parâmetros:** nenhum.
-   **Retorno:** identificador inteiro maior que zero.
-   **Efeito:** reutiliza identificadores previamente liberados antes de
    ampliar a estrutura.
-   **Complexidade:** O(1) amortizado.

### `deleteCursor(cursor)`

Desativa um cursor independente.

-   **Parâmetro:** `cursor` --- inteiro positivo, existente e ainda
    habilitado.
-   **Retorno:** `true` se desativou; `false` se inválido, já desativado
    ou igual a `0`.
-   **Efeito:** disponibiliza o identificador para reciclagem. Se era o
    cursor ativo, o cursor principal passa a ser o ativo.
-   **Restrição:** o cursor principal `0` nunca pode ser removido.
-   **Complexidade:** O(1) amortizado.

### `setCursor(cursor)`

Seleciona o cursor que será usado pelas operações posicionais
subsequentes.

-   **Parâmetro:** `cursor` --- inteiro não negativo, existente e
    habilitado.
-   **Retorno:** `true` se selecionado; `false` se inválido ou
    desativado.
-   **Efeito:** salva a posição do cursor ativo anterior e carrega a
    posição do cursor solicitado.
-   **Atalho:** selecionar o cursor já ativo retorna `true`.
-   **Complexidade:** O(1).

### `cloneCursor(cursor)`

Cria um cursor independente com a mesma posição do cursor de origem.

-   **Parâmetro:** `cursor` --- identificador inteiro existente e
    habilitado, inclusive `0`.
-   **Retorno:** novo identificador; `undefined` se a origem for
    inválida ou desativada.
-   **Efeito:** não altera a posição da origem nem seleciona o clone
    como cursor ativo.
-   **Complexidade:** O(1) amortizado.

------------------------------------------------------------------------

## 10. Persistência CBOR

### `dump(options = { cursors: false })`

Serializa o estado da lista em um `Uint8Array` CBOR.

  ------------------------------------------------------------------------------
  Parâmetro           Tipo              Padrão                 Contrato
  ------------------- ----------------- ---------------------- -----------------
  `options`           `Object`          `{ cursors: false }`   Opções de
                                                               serialização.

  `options.cursors`   `boolean`         `false`                Inclui o estado
                                                               dos cursores
                                                               independentes
                                                               quando `true`.
  ------------------------------------------------------------------------------

O pacote inclui o identificador de formato `HashedDoubledLinkedList`,
versão `1`, ciclicidade, limites da lista, dados, buffers de valores e
índices e pilha de nós livres. Com `cursors: true`, também inclui os
buffers de cursores e o índice do cursor ativo.

**Retorno:** `Uint8Array`.

**Efeito colateral:** sincroniza a posição do cursor ativo no buffer
`cursorStack`.

**Falhas:** erros de codificação CBOR são propagados pelo método.

### `static load(data, options = { cursors: false }, memory?)`

Ver seção [Construção e restauração da
lista](#4-construção-e-restauração-da-lista).

### Compatibilidade do pacote

-   `format` esperado: `"HashedDoubledLinkedList"`.
-   `version` esperada: `1`.
-   Cargas com formato ou versão divergentes são rejeitadas.
-   A restauração encapsula a falha em
    `HashedDoubledLinkedListDeserializationError`, preservando a causa
    em `cause`.

------------------------------------------------------------------------

## 11. Propriedades públicas

  -----------------------------------------------------------------------
  Propriedade       Tipo              Semântica         Complexidade
  ----------------- ----------------- ----------------- -----------------
  `current`         `*`               Valor no nó       O(1)
                                      apontado pelo     
                                      cursor ativo;     
                                      `undefined` se o  
                                      cursor não tiver  
                                      posição.          

  `tail`            `*`               Valor do último   O(1)
                                      nó; `undefined`   
                                      se a lista        
                                      estiver vazia.    
                                      Independente do   
                                      cursor ativo.     

  `isCyclic`        `boolean`         Indica se a       O(1)
                                      navegação é       
                                      cíclica.          

  `length`          `number`          Quantidade de nós O(1)
                                      ativos.           
  -----------------------------------------------------------------------

As propriedades são getters; a leitura não modifica a lista.

------------------------------------------------------------------------

## 12. Fábrica com arena compartilhada

### `new HashedDoubledLinkedListFactory(memSize = 128, bucketSize = "32u", metadataSize = 64)`

Cria uma fábrica e uma arena `Balloc` compartilhada por todas as listas
criadas ou carregadas por ela.

  ------------------------------------------------------------------------
  Parâmetro        Tipo                            Padrão Restrições
  ---------------- ---------------- --------------------- ----------------
  `memSize`        `number`                         `128` Inteiro seguro
                                                          entre `2` e
                                                          `0x80000000`.

  `bucketSize`     `string`                       `"32u"` Formato
                                                          reconhecido por
                                                          `Balloc`.

  `metadataSize`   `number`                          `64` Inteiro seguro
                                                          entre `16` e
                                                          `0x80000000`.
  ------------------------------------------------------------------------

**Falhas:** `RangeError` quando `memSize` ou `metadataSize` não for
inteiro seguro ou estiver fora dos limites. A construção também pode
propagar falhas do `Balloc`.

**Propriedade:** `memory` expõe a instância de `Balloc` criada pela
fábrica.

### `createHashedDoubledLinkedList(cyclic = false)`

Cria uma lista vazia conectada à arena `memory` da fábrica.

-   **Parâmetro:** `cyclic` --- `boolean`, padrão `false`.
-   **Retorno:** `HashedDoubledLinkedList`.
-   **Efeito:** aloca os descritores da lista na arena compartilhada.
-   **Falhas:** propaga falhas de alocação.

### `loadHashedDoubledLinkedList(data, options = { cursors: false })`

Restaura uma lista CBOR na arena compartilhada da fábrica.

-   **Parâmetro `data`:** `Uint8Array` compatível com o formato e versão
    suportados.
-   **Parâmetro `options`:** objeto de opções; `options.cursors`
    controla a restauração dos cursores.
-   **Retorno:** `HashedDoubledLinkedList`.
-   **Falhas:** `HashedDoubledLinkedListDeserializationError`.

------------------------------------------------------------------------

## 13. Erro de desserialização

### `new HashedDoubledLinkedListDeserializationError(message, options?)`

Exceção específica para falhas durante a leitura/restauração de pacotes
CBOR.

  Propriedade/parâmetro   Contrato
  ----------------------- --------------------------------------------------
  `message`               Mensagem descritiva encaminhada a `Error`.
  `options`               Opções nativas de `Error`, incluindo `cause`.
  `name`                  `"HashedDoubledLinkedListDeserializationError"`.
  `cause`                 Causa original, quando fornecida.

A classe mantém compatibilidade com a cadeia de protótipos de `Error`.

------------------------------------------------------------------------

## 14. Complexidade operacional resumida

  -----------------------------------------------------------------------
  Operação                                         Complexidade declarada
  ------------------------------ ----------------------------------------
  `insertAfter`, `insertBefore`,                          O(1) amortizado
  `insertHead`, `insertTail`     

  `set`                                                              O(1)

  `delete`, `deleteBefore`,                   O(C), C = cursores ocupados
  `deleteAfter`, `deleteHead`,   
  `deleteTail`                   

  `next`, `previous`,                                                O(1)
  `peekAfter`, `peekBefore`,     
  `reset`                        

  `createCursor`,                                         O(1) amortizado
  `deleteCursor`, `cloneCursor`  

  `setCursor`                                                        O(1)

  `length`, `current`, `tail`,                                       O(1)
  `isCyclic`                     

  `clear`                        O(B + G), B = descritores liberados; G =
                                                   custo de `Balloc.gc()`

  `dump`                                  O(N), N = volume de dados e nós

  `load`                               O(N), N = tamanho/processamento do
                                                                   pacote
  -----------------------------------------------------------------------

Os custos amortizados das operações de inserção e criação de cursores
podem incluir realocação dos buffers.

------------------------------------------------------------------------

## 15. Exemplos de uso

### Criar e percorrer uma lista

``` javascript
const list = new HashedDoubledLinkedList();

list.insertTail("A");
list.insertTail("B");
list.insertTail("C");

while (list.next()) {
    console.log(list.current);
}
```

O cursor principal começa sem posição. A primeira chamada a `next()`
posiciona-o na cabeça.

### Inserir relativamente ao cursor

``` javascript
list.reset();
list.next();                 // cursor em "A"
list.insertAfter("A.1");     // cursor permanece em "A"
```

### Usar um cursor independente

``` javascript
const cursor = list.createCursor();
list.setCursor(cursor);
list.next();

// Retorna ao cursor principal.
list.setCursor(0);
```

### Serializar e restaurar

``` javascript
const dump = list.dump({ cursors: true });
const restored = HashedDoubledLinkedList.load(dump, { cursors: true });
```

### Compartilhar uma arena

``` javascript
const factory = new HashedDoubledLinkedListFactory(128, "32u", 64);

const first = factory.createHashedDoubledLinkedList();
const second = factory.createHashedDoubledLinkedList(true);
```

------------------------------------------------------------------------

## 16. Observações, limites e inconsistências identificadas na API bruta

Os pontos abaixo são preservados como ressalvas da implementação
analisada; não foram corrigidos por inferência.

1.  **Campo `type` do dump:** `dump()` lê `this.dataBus.wordType`, mas a
    inicialização descrita cria `dataBus` com `Object.create(null)` e
    não documenta atribuição de `wordType`. O próprio índice bruto
    aponta que, nesse cenário, `pack.type` pode ser `undefined` e a
    restauração usa fallback `"32u"`.
2.  **Argumentos posicionais da fábrica:**
    `createHashedDoubledLinkedList()` chama o construtor passando `null`
    nos argumentos intermediários e injeta a arena no quinto argumento.
    O comportamento depende da coalescência nula usada pelo construtor.
3.  **Ambiguidade de `undefined`:** `current`, `peekAfter()` e
    `peekBefore()` podem retornar `undefined` tanto para ausência de
    posição quanto para um valor `undefined` armazenado.
4.  **Testes:** a API bruta declara que não existem testes documentados
    para os membros analisados. O apêndice lista contratos que devem ser
    cobertos por testes, mas não apresenta resultados de execução.
5.  **Detalhes internos excluídos:** `UNKNOWN`, `DISABLED`, o token
    privado de restauração e os métodos privados `#recycleNode`,
    `#allocateNode`, `#releaseNode` e `#updateCursors` não fazem parte
    do contrato público.

------------------------------------------------------------------------

## 17. Garantias que o consumidor pode assumir

Com base no contrato documentado:

-   inserções e remoções atualizam a topologia da lista e retornam os
    valores definidos nas respectivas operações;
-   operações relativas ao cursor não o deslocam, exceto quando
    explicitamente indicado;
-   consultas `peek*` e getters são leituras sem mutação;
-   a navegação respeita a configuração linear/cíclica;
-   o cursor principal `0` é permanente;
-   cursores independentes podem ser criados, clonados, alternados e
    desativados;
-   `dump()` produz um buffer CBOR destinado à restauração por `load()`;
-   a restauração valida formato e versão e expõe falhas por meio de
    erro tipado.

Não são especificadas garantias adicionais de concorrência, thread
safety, atomicidade transacional ou compatibilidade com versões futuras
do formato CBOR.
