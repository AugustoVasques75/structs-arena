# Documento de Defesa Técnica e Rationale Arquitetural: Módulo HashedLinkedList

## 1. Resumo Executivo e Arquitetura de Alto Nível

O módulo `HashedLinkedList` estabelece uma solução de engenharia de dados de alta performance em ambiente JavaScript/Node.js, estruturada para mitigar os custos tradicionais de alocação de memória, *garbage collection* (GC) e sobrecarga de protótipos em coleções dinâmicas. O design baseia-se no padrão de **Indexação Híbrida Desacoplada**, no qual a topologia de ponteiros e o ciclo de vida dos nós são gerenciados em uma arena de memória nativa contígua através da biblioteca `Balloc` (utilizando palavras `32u`), enquanto os valores de payload são mantidos em um mapa hash plano sem protótipo (`Object.create(null)`).

A arquitetura expõe três componentes ontológicos fundamentais:
1. **`HashedLinkedList`**: Estrutura principal que gerencia o encadeamento simples (linear ou cíclico), suporte a múltiplos cursores independentes e serialização binária compacta via `cbor-x`.
2. **`HashedLinkedListFactory`**: Fachada/Fábrica de alocação que gerencia uma instância centralizada de `Balloc`, permitindo a coexistência de múltiplas listas encadeadas compartilhando o mesmo barramento contíguo de memória.
3. **`HashedLinkedListDeserializationError`**: Classe de erro especializada para discriminação taxonômica de falhas de desserialização e integridade binária.

```text
+---------------------------------------------------------------------------------+
|                            HashedLinkedListFactory                              |
|  +---------------------------------------------------------------------------+  |
|  |                         Balloc (Word Type: 32u)                           |  |
|  +---------------------------------------------------------------------------+  |
+---------------------------------------+-----------------------------------------+
                                        |
                   +--------------------+--------------------+ 
                   | Memória Compartilhada (_factoryToken)   |
                   v                                         v
+-------------------------------------+   +-------------------------------------+ 
|       HashedLinkedList (Inst. A)    |   |       HashedLinkedList (Inst. B)    | 
| +---------------------------------+ |   | +---------------------------------+ | 
| | Descritores Balloc (32u):       | |   | | Descritores Balloc (32u):       | | 
| | - idxNext                       | |   | | - idxNext                       | | 
| | - freeStack                     | |   | | - freeStack                     | | 
| | - cursorStack                   | |   | | - cursorStack                   | | 
| | - cursorFreeStack               | |   | | - cursorFreeStack               | | 
| +---------------------------------+ |   | +---------------------------------+ | 
| +---------------------------------+ |   | +---------------------------------+ | 
| | Tabela Hash:                    | |   | | Tabela Hash:                    | | 
| | Object.create(null)             | |   | | Object.create(null)             | | 
| +---------------------------------+ |   | +---------------------------------+ | 
+-------------------------------------+   +-------------------------------------+ 
```

---

## 2. Fundamentação e Decisões de Design (Trade-offs)

### 2.1. Layout de Memória Híbrido: Barramento Balloc `32u` vs. Tabela Hash Plana
- **Decisão**: Segregar o layout estrutural dos dados de payload. A topologia (ponteiros de próximo nó, pilhas de reciclagem de índices e estados de cursores) é alocada no `Balloc` utilizando inteiros não assinados de 32 bits (`32u`). O payload é associado via chaves numéricas em um objeto JS sem protótipo (`Object.create(null)`).
- **Trade-offs**:
  - *Vantagens*: Elimina buscas na cadeia de protótipos (`__proto__`) e colisões de chaves reservadas (ex: `toString`, `valueOf`). Reduz drasticamente a pressão sobre o V8 GC, pois a conectividade dos ponteiros não envolve a alocação de objetos de nó individualizados (`{ value, next }`). Permite travessia linear indexada por offset numérico extremamente rápida.
  - *Desvantagens*: Mantém uma leve sobrecarga de chaveamento entre o ponteiro numérico do `Balloc` e o acesso da propriedade na tabela hash. Contudo, em volumes massivos, a eficiência do cache de ponteiros de 32 bits compensa essa conversão.

### 2.2. Subsistema de Múltiplos Cursores (`cursorStack` e `cursorFreeStack`)
- **Decisão**: Alocar cursores de navegação independentes indexados em pilhas nativas do `Balloc` com suporte a reutilização LIFO de descritores de cursores desativados.
- **Mecanismo de Sentinelas**:
  - `UNKNOWN` (`0xFFFFFFFF`): Indica cursor desposicionado (estado neutro).
  - `DISABLED` (`0xFFFFFFFE`): Indica descritor de cursor desativado em `cursorStack` pendente de reciclagem via `cursorFreeStack`.
- **Trade-offs**:
  - *Vantagens*: Permite iteradores concorrentes e seguros em thread única operando sobre a mesma estrutura estrutural. O cursor `0` é fixo como cursor padrão, garantindo contrato determinístico.
  - *Desvantagens*: Métodos de mutação estrutural como `delete()` e `deleteFirst()` exigem o realinhamento de todos os cursores ativos apontando para o nó removido através do método privado `#updateCursors()`, resultando em complexidade temporal $O(k)$, onde $k$ é a quantidade total de cursores alocados.

### 2.3. Estratégia de Reciclagem de Índices (`freeStack`) e Coleta de Lixo (`clear`)
- **Decisão**: Utilizar uma pilha LIFO (`freeStack`) para armazenar identificadores de nós deletados, evitando a reorganização física de matrizes a cada remoção.
- **Trade-offs**:
  - *Vantagens*: Inserções e deleções ocorrem em tempo amortizado $O(1)$. O cálculo de cardinalidade (`get length`) é obtido de forma instantânea $O(1)$ pela fórmula `occupied(idxNext) - occupied(freeStack)`, eliminando a necessidade de contadores redundantes.
  - *Desvantagens*: Acúmulo de lacunas até a invocação explícita de `clear()`, a qual força uma dupla varredura de compactação (`dataBus.gc()`) no barramento e purga completa da tabela hash.

### 2.4. Arquitetura de Fábrica com Memória Compartilhada (`HashedLinkedListFactory`)
- **Decisão**: Prover instâncias acopladas a uma única arena de memória através de tokens privados de controle (`_factoryToken` e `_loadToken`).
- **Trade-offs**:
  - *Vantagens*: Agrupamento espacial em cache (locality of reference), reduzindo a fragmentação de heap quando múltiplas listas são instanciadas. Permite operações de lote sobre um mesmo barramento de memória.
  - *Desvantagens*: Uma falha de esgotamento de memória no `Balloc` compartilhado afeta todas as instâncias vinculadas à fábrica.

### 2.5. Serialização e Desserialização Binária CBOR (`dump` / `load`)
- **Decisão**: Utilização da biblioteca `cbor-x` para empacotamento compacto de snapshots de listas, unindo buffers brutos extraídos de `dataBus.dump()` e o mapa `hashTable`.
- **Trade-offs**:
  - *Vantagens*: Gera representações binárias compactas e de alta performance de transporte/armazenamento.
  - *Desvantagens*: Restrito a objetos serializáveis por CBOR dentro da `hashTable` (referências circulares no payload causarão exceção na codificação).

---

## 3. Conformidade, Invariantes e Garantias Operacionais

### 3.1. Invariantes Arquiteturais Estritos
1. **Invariante de Cardinalidade**: Em qualquer estado operacional, `length === dataBus.occupied(idxNext) - dataBus.occupied(freeStack)`.
2. **Invariante do Cursor Imutável**: O cursor de índice `0` jamais pode ser excluído (`deleteCursor(0)` obrigatoriamente retorna `false`).
3. **Invariante de Reversão de Foco**: Caso o cursor ativo no momento (`#cursorIdx`) seja deletado via `deleteCursor(cursor)`, a seleção de cursor reverte imediatamente e automaticamente para o cursor `0`.
4. **Invariante de Topologia de Cauda**: O nó indicado por `#tail` possui obrigatoriamente seu ponteiro de sucessão em `idxNext` apontando para `UNKNOWN` (em modo não cíclico).
5. **Invariante do Modo Cíclico**: Quando `isCyclic === true`, a invocação de `next()` sobre a cauda (`#tail`) redireciona o cursor para a cabeça (`#head`) retornando `true`.

### 3.2. Matriz de Complexidade Operacional

| Operação | Complexidade Temporal | Complexidade Espacial | Garantia Amortizada | Efeitos Colaterais / Especiais |
|---|---|---|---|---|
| `constructor` | $O(1)$ | $O(1)$ | Não | Aloca blocos base no `Balloc` |
| `insert(value)` | $O(1)$ | $O(1)$ | Sim (realloc `idxNext`) | Aloca nó e insere na cauda |
| `insertFirst(value)` | $O(1)$ | $O(1)$ | Sim (realloc `idxNext`) | Aloca nó e insere na cabeça |
| `set(value)` | $O(1)$ | $O(1)$ | Não | Altera valor na `hashTable` |
| `delete()` | $O(k)$ | $O(1)$ | Sim (realloc `freeStack`) | Remove sucessor do cursor ativo; $k$ cursores |
| `deleteFirst()` | $O(k)$ | $O(1)$ | Sim (realloc `freeStack`) | Remove nó da cabeça; realinha $k$ cursores |
| `next()` | $O(1)$ | $O(1)$ | Não | Atualiza o ponteiro do cursor ativo |
| `peek()` | $O(1)$ | $O(1)$ | Não | Operação de consulta sem mutação |
| `reset()` | $O(1)$ | $O(1)$ | Não | Reseta cursor ativo para `UNKNOWN` |
| `clear()` | $O(n + c)$ | $O(1)$ | Não | Executa `gc()` duplo e re-aloca blocos |
| `createCursor()` | $O(1)$ | $O(1)$ | Sim (realloc `cursorStack`) | Aloca slot de cursor |
| `deleteCursor(cursor)` | $O(1)$ | $O(1)$ | Sim (realloc `cursorFreeStack`) | Marca cursor como `DISABLED` |
| `setCursor(cursor)` | $O(1)$ | $O(1)$ | Não | Persiste e alterna o cursor ativo |
| `cloneCursor(cursor)` | $O(1)$ | $O(1)$ | Sim | Duplica estado em novo cursor |
| `dump(options)` | $O(n)$ | $O(n)$ | Não | Gera buffer binário CBOR |
| `static load(...)` | $O(n)$ | $O(n)$ | Não | Restaura estrutura a partir de CBOR |
| `get length` | $O(1)$ | $O(1)$ | Não | Cálculo derivado de contadores nulos |

---

### 3.3. Análise Crítica de Inconsistências e Ambiguidades Encontradas na Especificação

Durante o processo de auditoria técnica da API e especificação de implementação, foram identificadas **4 inconsistências/ambiguidades operacionais** no código original que devem ser documentadas para fins de governança:

1. **Tratamento Assimétrico de Exceções na Desserialização**:
   - *Problema*: Na carga autônoma via `HashedLinkedList.load()` (que passa `HashedLinkedList.#token`), erros de validação de formato ou falhas do decodificador CBOR são capturados por um bloco `try/catch` e relançados como uma instância especializada `HashedLinkedListDeserializationError` envelopando o erro original na propriedade `cause`.
   - *Divergência*: No caminho acionado via fábrica externa (`_loadToken`), a validação de cabeçalho lança diretamente um `TypeError("Formato de dump inválido.")` sem encapsulamento na classe customizada de erro. Isso cria uma assimetria no tratamento de exceções pelo cliente da API.

2. **Divergência de Mensagens e Erro Gráfico de Digitação**:
   - *Problema*: No fluxo autônomo, pacotes com formato incorreto disparam `TypeError` e versões incorretas disparam `RangeError`, com a mensagem contendo um erro de digitação: `"... rebecida v..."` em vez de `"... recebida v..."`.
   - *Divergência*: No fluxo da fábrica, as duas falhas são unificadas e disparadas como `TypeError` genérico.

3. **Assimetria na Validação de Parâmetros do Construtor**:
   - *Problema*: O construtor autônomo da `HashedLinkedList` valida estritamente o tipo de `arg1` para `boolean`, `null` ou `undefined`, lançando `TypeError` caso seja fornecido outro tipo primitivo.
   - *Divergência*: A classe `HashedLinkedListFactory` não realiza qualquer validação de tipo sobre `memSize` e `metadataSize` no seu construtor, delegando a responsabilidade exclusivamente aos erros internos da biblioteca `Balloc`.

4. **Exposição Insegura de Propriedade Pública na Factory**:
   - *Problema*: A propriedade `this.memory` na classe `HashedLinkedListFactory` é declarada como uma propriedade pública mutável sem encapsulamento privado.
   - *Risco*: Permite que código externo modifique, sobrescreva ou invoque métodos destrutivos diretamente no barramento `Balloc`, violando o isolamento de memória e potencialmente corrompendo todas as listas vinculadas àquela fábrica.

---

## 4. Conclusão Técnica

A arquitetura do módulo `HashedLinkedList` representa uma solução refinada de engenharia de software para cenários em JavaScript onde a alocação maciça de objetos e a pausa de *Garbage Collection* representam gargalos críticos. A estratégia de desacoplar a conectividade topológica (gerenciada via `Balloc` em palavras `32u`) do armazenamento de valores (tabela hash sem protótipo) confere à estrutura tempos de execução altamente preditivos e eficiência de memória de nível de linguagem de baixo nível.

O subsistema de múltiplos cursores com persistência *lazy* e reciclagem de índices LIFO atende aos requisitos de travessia paralela complexa. Recomenda-se, para revisões futuras da API, a padronização do tratamento de exceções no fluxo de carga via fábrica e o encapsulamento da propriedade `this.memory` na `HashedLinkedListFactory` para garantir a blindagem total da arena de memória compartilhada.