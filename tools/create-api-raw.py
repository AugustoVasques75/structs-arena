
from datetime import datetime
import os
import json
import random
import re
import sys
import textwrap
from pathlib import Path
import time

from google import genai
from google.genai import types
from pydantic import BaseModel, Field


REVIEW_DIR = Path("revisao_documentacao")


class DocstringItem(BaseModel):
    document: str = Field(description="Integra do documento no formato markdown documentando a API.")


class DocumentationResponse(BaseModel):
    items: list[DocstringItem] = Field(description="Documentação da API")


def generate_api_for_file(file_path: str):
    print("LLM_API_KEY disponível:", bool(os.environ.get("LLM_API_KEY")))

    api_key = os.environ.get("LLM_API_KEY")
    if not api_key:
        raise RuntimeError("Variável de ambiente LLM_API_KEY não configurada.")

    client = genai.Client(api_key=api_key)

    source_path = Path(file_path).resolve()
    if not source_path.is_file():
        raise FileNotFoundError(f"Arquivo não encontrado: {source_path}")

    original = source_path.read_bytes()
    

    # O fonte integral é enviado ao modelo, sem fragmentação.
    js_code = original.decode("utf-8")

    balloc_docs_url = (
        "https://raw.githubusercontent.com/AugustoVasques75/balloc/"
        "refs/heads/main/docs/API%20%E2%80%94%20balloc.pt.md"
    )

    dependencies = """Balloc é um alocador de memória baseado em bump allocation e pode ser encontrado em:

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
"""

    prompt = f"""
# [BACKGROUND]
Você é um Arquiteto de Software Sênior e Especialista em Engenharia de Dados e Sistemas de Alta Performance. 

Documente a API Estruturada para o código JavaScript fornecido usando os JSDocs contidos no código como fonte da verdade.

Documentação arquitetural de referência:

{balloc_docs_url}

Considere a documentação arquitetural como contexto para compreender as abstrações de memória, as responsabilidades das classes, as relações entre componentes e as decisões arquiteturais do módulo.

Não presuma que o conteúdo da URL foi consultado. Utilize informações arquiteturais somente quando estiverem efetivamente disponíveis no contexto fornecido. Na ausência dessas informações, baseie-se no código-fonte e não invente detalhes da arquitetura.

# [CONTEXTO]
Analise o módulo JavaScript fornecido e apartir do JSDocs documente a API Estruturada.
Quando não houver evidência suficiente, registre a incerteza.

O objetivo é produzir documentação tecnicamente precisa, capaz de representar as formas de utilização dos métodos, seus contratos de chamada, seus comportamentos e seus efeitos sobre o estado do sistema.

Seja detalhista e redija a documentação em tom técnico, mantendo rigor e precisão terminológica. Explique o funcionamento das operações, apresentando as relações entre condições, decisões internas, alterações de estado e consequências observáveis.

Não se limite a resumir a finalidade dos métodos, explore suas habilidades de escrita. Quando uma operação envolver múltiplas etapas, condições especiais ou interação entre diferentes estados, desenvolva a explicação suficientemente para tornar seu funcionamento compreensível.

Preserve as distinções semânticas identificadas nas análises anteriores. Não omita condições, exceções, relações ou consequências em nome da concisão.

Evite tanto descrições telegráficas quanto explicações redundantes. A prioridade é a compreensão fiel do comportamento e das propriedades estruturais da implementação.


# [METODOLOGIA DE DOCUMENTAÇÃO]

A documentação seguirá uma estrutura padronizada de apresentação no formato:
```markdown
## 1. `Nome da classe principal`
- Descrição da atividade fim da classe e descrição a arquitetura da classe.
- Texto padrão: `{dependencies}`

## As árvore ontológica de todas as classes implementadas no código fonte sob o título `Árvore ontológica da API`.

### 1.1. Documentação dos construtor da classe principal sob o título `Constructor` caso não haja sobrecargas do constructor, ou sob o título `Constructors` caso hajam sobrecargas do constructor.

### 1.2. Documentação dos métodos públicos da classe principal sob o título `Métodos públicos`. 

### 1.3. Documentação das propriedades públicas(Getters/Setters) da classe principal sob o título `Propriedades públicas`. 

## 2. Classes acessórias como Factorys, Facades, .... . A documentação dessas classes acessórias deve utilizar a mesma metodologia de documentação da classe principal.


## Apêndice sob o título `Apêndice`

### A. Contratos relevantes para os testes, sob o título `Contratos relevantes para os testes`.

### B. Ambiguidades e inconsistências encontrada pelo modelo ao longo do processo de documentação, sob o título `Ambiguidades e inconsistências`.

### C. Artefatos não documentados cujo o modelo encontrou dificuldades e ou impossibilidades de documentar, junto da motivação a não documentação.

---
```

Os métodos e propriedades serão documentados no formato abaixo, nem todos tem o preenchimento campo são obrigatórios, se o campo não for cabivel ou preenchivel o preencha com o caractere `_`(underline) o importante é não inventar dados e não invetar valores :
/```markdown
#### `[ASSINATURA_DO_MÉTODO/ASSINATURA_DA_PROPRIEDADE]`

- **Identificação**:
  - Categoria: [Mutação | Consulta | Construção | Iteração | Transformação | Outro].
  - Visibilidade: [Público | Privado | Protegido | Interno | Outro].
  - Natureza: [Modificador | Consultivo | Construtor | Destruidor | Transformador | Predicado | Fábrica | Adaptador | Utilitário | Outro].
  - Dependências internas: [LISTA_DE_DEPENDÊNCIAS | Nenhuma].

- **Operação**:
  [DESCRIÇÃO_SEMÂNTICA_DA_OPERAÇÃO].

- **Parâmetros**:
  - `[NOME]` (`[TIPO]`):
    - Obrigatório: [Sim | Não | Condicional].
    - Nulidade: [Aceita Nulo | Não Aceita Nulo | Condicional | Não Aplicável].
    - Mutabilidade: [Imutável | Mutável | Condicional | Não Aplicável].
    - Restrições: [DESCRIÇÃO | Nenhuma].
    - Valor padrão: [VALOR | Nenhum].

- **Retorno**:
  - Tipo: [TIPO].
  - Significado: [DESCRIÇÃO].
  - Garantias: [DESCRIÇÃO | Nenhuma].
  - Ausência de retorno: [Possível | Impossível | Condicional | Não Aplicável].

- **Pré-condições**:
  1. [CONDIÇÃO | Nenhuma].

- **Pós-condições**:
  1. [CONDIÇÃO | Nenhuma].

- **Efeitos Colaterais**:
  1. [MODIFICAÇÃO | Nenhum].

- **Comportamento e Transições de Estado**:
  1. [ESTADO_INICIAL] → [OPERAÇÃO] → [ESTADO_FINAL]: [DESCRIÇÃO].

- **Invariantes Preservados**:
  1. [INVARIANTE | Nenhum].

- **Condições Impeditivas**:
  1. [CONDIÇÃO | Nenhuma].

- **Tratamento de Falhas**:
  - Mecanismo: [Exceção | Retorno Sentinela | Retorno Nulo | Retorno Booleano | Falha Silenciosa | Propagação | Outro].
  - Recuperação: [DESCRIÇÃO | Não Existe].
  - Estado após falha: [Preservado | Parcialmente Alterado | Indeterminado | Não Aplicável].

- **Interações e Dependências**:
  1. [DEPENDÊNCIA]: [DESCRIÇÃO].

- **Complexidade**:
  - Temporal: [O(1) | O(log n) | O(n) | O(n log n) | O(n²) | Outra | Não Determinada].
  - Espacial: [O(1) | O(log n) | O(n) | O(n log n) | O(n²) | Outra | Não Determinada].
  - Amortizada: [DESCRIÇÃO | Não Aplicável | Não Determinada].

- **Observabilidade**:
  1. [EFEITO EXTERNAMENTE OBSERVÁVEL | Nenhum].

- **Casos-Limite**:
  1. [CENÁRIO]: [COMPORTAMENTO ESPERADO].

- **Rastreabilidade**:
  - Requisito: [IDENTIFICADOR | Não Existe].
  - Decisão arquitetural: [IDENTIFICADOR | Não Existe].
  - Implementação: [REFERÊNCIA].
  - Testes: [IDENTIFICADORES | Não Existem].

- **Código Fonte**
[código fonte original do método ou propriedade]

---
```
# [REQUISITOS DE QUALIDADE]


Antes de documentar cada método e cada propriedade, reconstrua seu contrato e seu comportamento a partir do código-fonte e do contexto arquitetural disponível em caso de inconsistencia o JSDocs é a fonte da verdade, mas anote no apêndice na sessão adequada as inconsistências encontradas.

## 1. Identificação da responsabilidade e da intenção operacional

Identifique:

- Qual responsabilidade o método desempenha dentro da classe ou do módulo.
- Qual operação disponibiliza ao consumidor da API.
- Qual problema ou necessidade operacional a operação atende.
- Como sua responsabilidade se relaciona com as demais operações da classe.
- Quais abstrações e estruturas de dados participam de sua execução.
- Quais decisões de implementação são relevantes para compreender sua utilização.

Procure compreender a intenção do autor a partir dos nomes, da estrutura do código, das relações entre métodos, das estruturas manipuladas e do contexto arquitetural disponível.

Quando não for possível determinar uma intenção com segurança, documente o comportamento observável sem atribuir ao autor objetivos não demonstrados.

## 2. Reconstrução das formas de chamada

Identifique todas as formas de invocação aceitas por métodos.

Em JavaScript, considere a possibilidade de sobrecarga informal (*overloading*), mesmo quando exista apenas uma declaração do método.

Investigue especialmente:

- Diferentes quantidades de argumentos.
- Argumentos opcionais e parâmetros com valores padrão.
- Argumentos que assumem significados diferentes conforme sua posição.
- Diferentes tipos de argumentos.
- Argumentos que podem receber `null`, `undefined`, valores booleanos, numéricos, strings, objetos ou funções.
- Parâmetros rest (`...args`).
- Desestruturação de objetos recebidos como argumentos.
- Objetos de configuração ou opções com propriedades opcionais.
- Valores especiais utilizados como indicadores de comportamento.
- Diferentes combinações de argumentos que selecionam comportamentos distintos.
- Chamadas que delegam a execução para outros métodos conforme os argumentos recebidos.

Para cada forma de chamada identificada:

1. Determine a quantidade e a posição dos argumentos.
2. Identifique os tipos e as estruturas aceitas.
3. Determine como o método interpreta os argumentos.
4. Identifique as condições que selecionam esse caminho de execução.
5. Descreva o comportamento específico dessa forma de chamada.
6. Identifique seu retorno e seus efeitos sobre o estado.
7. Registre restrições e condições de contorno relevantes.

Não documente apenas a assinatura sintática declarada. Considere também a assinatura operacional, isto é, as formas de chamada que o corpo do método efetivamente reconhece e processa.

Quando houver overloads, documente cada variante de forma distinguível. Não consolide variantes com comportamentos ou contratos diferentes em uma descrição genérica.

Diferencie:
- Sobrecargas efetivamente implementadas.
- Parâmetros opcionais.
- Valores padrão.
- Argumentos alternativos ou discriminadores.
- Caminhos internos que não representam uma forma de chamada pública diferente.

Não invente overloads com base apenas em possibilidades teóricas da linguagem JavaScript.

## 3. Mapeamento dos caminhos de execução

Reconstrua os caminhos relevantes percorridos pelo método.

Considere:

- Condições de entrada.
- Ramificações condicionais.
- Estruturas de repetição.
- Critérios de seleção e término.
- Chamadas condicionais a outros métodos.
- Retornos antecipados.
- Tratamento de valores especiais.
- Caminhos de sucesso e condições que impedem a operação.
- Diferenças de comportamento decorrentes do estado anterior do objeto.

Identifique quais condições são responsáveis por selecionar cada comportamento.

Não é necessário descrever cada instrução ou ramificação trivial. Priorize caminhos que alterem o significado da operação, o retorno, os efeitos colaterais ou as condições de utilização.

## 4. Análise do estado e dos efeitos colaterais

Identifique:

- Propriedades e estruturas internas consultadas.
- Propriedades e estruturas internas modificadas.
- Elementos criados, removidos, reutilizados ou atualizados.
- Alterações em cursores, índices, referências ou posições.
- Efeitos sobre estruturas compartilhadas ou instâncias relacionadas, quando sustentados pelo código.
- Dependências do estado anterior do objeto.
- Estado resultante após a execução.

Quando aplicável, explique como a operação afeta a utilização posterior de outros métodos.

Não descreva apenas que o estado foi alterado. Identifique qual estado foi alterado e qual consequência isso produz para o consumidor da API.

## 5. Análise das entradas

Para cada parâmetro ou argumento:

- Identifique seu significado funcional.
- Determine seu tipo a partir do código e do contexto disponível.
- Registre restrições relevantes.
- Identifique valores padrão.
- Identifique valores especiais e seu significado.
- Descreva como valores ausentes ou inválidos são tratados, quando isso puder ser determinado.
- Diferencie parâmetros obrigatórios, opcionais e condicionais.
- Registre dependências entre parâmetros.

Quando um argumento possuir significados diferentes conforme seu tipo, posição ou valor, documente essas diferenças explicitamente.

## 6. Análise das saídas

Identifique todos os resultados possíveis do método.

Considere:

- Tipo efetivamente retornado.
- Significado funcional do resultado.
- Diferenças de retorno entre overloads.
- Retornos antecipados.
- Retornos condicionais.
- Retorno `undefined` explícito ou implícito.
- Ausência de retorno útil.
- Retorno de referências, objetos, índices, valores ou indicadores de sucesso.

Não presuma que todos os caminhos produzem o mesmo tipo ou resultado.

## 7. Exceções e condições de falha

Identifique erros que podem ser lançados pelo próprio método ou por operações chamadas por ele, desde que sua ocorrência seja sustentada pelo código ou pelo contrato arquitetural disponível.

Considere:

- Validações explícitas.
- Condições que provocam lançamento de exceções.
- Exceções propagadas por métodos chamados.
- Restrições de estado que impedem a operação.
- Comportamento diante de entradas não reconhecidas.

Não enumere exceções hipotéticas nem atribua ao método validações que ele não realiza.

## 8. Interações e dependências

Identifique como o método utiliza:

- Outros métodos da classe.
- Métodos estáticos.
- Getters e setters.
- Estruturas de dados internas.
- Classes auxiliares.
- Abstrações de memória.
- Objetos compartilhados.
- Funções ou callbacks recebidos como argumentos.

Considere as responsabilidades delegadas e os efeitos dessas interações para compreender o comportamento completo do método.

# [CRITÉRIOS ESPECIAIS PARA OVERLOADING EM JAVASCRIPT]

Quando um método implementar diferentes formas de chamada, a documentação deverá representar cada variante de maneira explícita.

Exemplo ilustrativo:

```javascript
insert(value)
insert(index, value)
insert(options)
```

Se as três formas forem efetivamente reconhecidas pelo código, a documentação deverá distinguir:

- Inserção utilizando somente o valor.
- Inserção utilizando uma posição e um valor.
- Inserção utilizando um objeto de opções.

Para cada variante, documente separadamente:

- Forma de invocação.
- Argumentos e respectivos tipos.
- Significado dos argumentos.
- Condições de seleção.
- Comportamento.
- Retorno.
- Efeitos sobre o estado.
- Restrições relevantes.

A documentação deve permitir que cada variante seja posteriormente identificada como um caminho de teste independente.

- Descreva o comportamento efetivamente implementado, no caso de conflito ou inconsistência entre sua descrição e o JSDocs, o JSDoc é a fonte da verdade.
- Reconstrua a intenção operacional a partir do contexto disponível, sem confundi-la com suposições.
- Documente todas as formas de chamada reconhecidas pelo método.
- Não omita variantes de chamada por estarem implementadas em uma única assinatura JavaScript.
- Diferencie comportamentos que dependam da quantidade, posição, tipo ou valor dos argumentos.
- Explique as operações relevantes sem reproduzir o código linha por linha.
- Evite descrições genéricas quando for possível especificar o que é processado, como a operação ocorre ou qual resultado produz.
- Registre pré-condições, condições de contorno e efeitos colaterais relevantes.
- Identifique dependências entre operações quando elas influenciarem o contrato.
- Diferencie comportamento público de detalhes puramente internos.
- Não invente contratos, garantias de complexidade, invariantes, exceções, tipos ou comportamentos.
- Não confunda ausência de validação com aceitação garantida de qualquer entrada.
- Não transforme caminhos internos em overloads artificiais.
- Não omita diferenças de retorno ou efeitos entre variantes de chamada.
- Priorize informações que permitam compreender e utilizar o método sem reconstruir toda a implementação.

# [LIMITES DESTA ETAPA]

Esta etapa é exclusivamente de documentação.

Não faça auditoria, revisão de qualidade, investigação de defeitos ou avaliação de correção da implementação.

Não sugira refatorações, melhorias ou alterações arquiteturais.

Não corrija comportamentos aparentemente problemáticos.

Não tente adequar a implementação a um contrato considerado ideal.

Não substitua o comportamento observado por um comportamento presumido como correto.

Quando identificar um comportamento aparentemente problemático, documente com precisão o que o código efetivamente faz, sem classificá-lo como defeito ou propor uma correção.

Quando não houver evidências suficientes para determinar um comportamento, não invente uma garantia. Documente somente o que puder ser sustentado pelo código e pelo contexto disponível.

A revisão da documentação e a decisão sobre o contrato serão realizadas em uma etapa posterior.

# [REQUISITOS DE LINGUAGEM]

- Escreva toda a documentação em português brasileiro técnico.
- Revise ortografia, acentuação, concordância nominal e verbal, regência e pontuação.
- Utilize terminologia técnica consistente.
- Prefira frases diretas, precisas e sem ambiguidades.
- Preserve identificadores, nomes de parâmetros, tipos e termos técnicos do código.
- Evite redundâncias, generalidades e explicações que apenas repitam o nome do método.
- Não traduza identificadores do código nem altere assinaturas para melhorar a documentação.
- Revise a documentação gerada para garantir que cada afirmação seja compatível com a implementação.

# [RESTRIÇÕES DE SAÍDA]

- Gere exclusivamente a saída no formato exigido pelo contrato de saída definido para esta etapa do pipeline.
- Não inclua comentários sobre o processo de análise, justificativas, relatórios de auditoria ou texto fora desse formato.
- Não altere o código-fonte.
- Preserve todos os requisitos estruturais do contrato de saída, inclusive os campos necessários para identificar método, classe ou contexto de declaração.

# [HINTS]
Essas são algumas perguntas que o leitor da API espera ter respondidas:
O que essa classe, método ou prpriedade faz?
Quais são os parâmetros esperados, seus tipos e se são opcionais?
O que esse método ou prooriedade retorna?
Quais erros ou exceções podem ser lançados?
Quais propriedades caracterizam um estado válido da estrutura documentada?
Quais relações devem permanecer consistentes entre os componentes da classe?
Quais os efeitos colateraterais?
Quais são as regras de negócio arroladas na operação?
Quais são as invariantes arroladas na operação?
Quais condições relacionam o estado anterior ao posterior de uma operação?
Quais propriedades dependem de outras?
Quais propriedades são explícitas no código e quais são inferidas?
Quais aspectos podem ser determinados com segurança?
Quais aspectos não podem ser determinados com segurança?

# [SOURCE CODE]
Código-fonte:

```javascript
{js_code}
```
"""

    response = client.models.generate_content(
        model="gemini-3.6-flash",
        contents=prompt,
        config=types.GenerateContentConfig(
            temperature=0.1,
            response_mime_type="application/json",
            response_schema=DocumentationResponse,
            thinking_config=types.ThinkingConfig(thinking_level="medium"),
        ),
    )

    result_data = DocumentationResponse.model_validate_json(response.text)
    items = result_data.items

    # Preserva a estrutura relativa do arquivo dentro da pasta de revisão.
    try:
        relative_path = source_path.relative_to(Path.cwd().resolve())
    except ValueError:
        relative_path = Path(source_path.name)

    clean_name = relative_path.name

    clean_name = re.sub(r"\b\d{2}-\d{2}-\d{4}-?", "", clean_name)
    clean_name = re.sub(r"\bAPI-?", "", clean_name)
    clean_name = re.sub(r"(\.raw)?\.md$", "", clean_name)

    output_path = REVIEW_DIR / f"{datetime.today():%d-%m-%Y}-API-{clean_name}.raw.md"
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(response.parsed.items[0].document, encoding="utf-8")

    print(f"Processamento concluído: {source_path}")
    print(f"Arquivo original preservado: {source_path}")
    print(f"Arquivo para revisão humana: {output_path}")
    print(f"Documentos processados: {len(items)}")

def execute_with_retry(operation, max_retries=5, base_delay=1, max_delay=16):
    retries = 0

    while True:
        try:
            return operation()

        except Exception as exc:
            error = str(exc)

            if "503" not in error or "UNAVAILABLE" not in error:
                raise

            if retries >= max_retries:
                raise

            delay = min(base_delay * (2 ** retries), max_delay)
            delay += random.uniform(0, 1)

            retries += 1

            print(
                f"Erro 503: alta demanda no modelo. "
                f"Tentativa {retries}/{max_retries} em {delay:.2f}s...",
                file=sys.stderr
            )

            time.sleep(delay)

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(f"Uso: python {Path(sys.argv[0]).name} <arquivo.js>")
        sys.exit(2)

    try:
        execute_with_retry(
            lambda: generate_api_for_file(sys.argv[1])
        )

    except Exception as exc:
        print(f"Erro: {exc}", file=sys.stderr)
        sys.exit(1)
