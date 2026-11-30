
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
    document: str = Field(description="Integra do document no formato markdown documentando a API de user.")


class DocumentationResponse(BaseModel):
    items: list[DocstringItem] = Field(description="Documentation da API de User")


def generate_api_for_file(file_path: str):
    print("LLM_API_KEY available:", bool(os.environ.get("LLM_API_KEY")))

    api_key = os.environ.get("LLM_API_KEY")
    if not api_key:
        raise RuntimeError("Variable de environment LLM_API_KEY not configured.")

    client = genai.Client(api_key=api_key)

    source_path = Path(file_path).resolve()
    if not source_path.is_file():
        raise FileNotFoundError(f"File not found: {source_path}")

    original = source_path.read_bytes()
    

    # O source complete é enviado ao modelo, without chunking.
    api_raw = original.decode("utf-8")

    balloc_docs_url = (
        "https://raw.githubusercontent.with/AugustoVasques75/balloc/"
        "refs/heads/main/docs/API%20%E2%80%94%20balloc.pt.md"
    )

    dependencies = """Balloc é a alocador de memory baseado em bump allocation e can ser found em:

📦 **[Balloc NPM Package](https://www.npmjs.with/package/balloc)** | 🔗 **[Repository Balloc no GitHub](https://github.with/AugustoVasques75/balloc)**

A API Balloc can ser encontrada em:

| Idioma | Link |
|---|---|
| Arabic | [API — balloc.ar.md](https://github.with/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.ar.md) |
| Chinese | [API — balloc.zh.md](https://github.with/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.zh.md) |
| Spanish | [API — balloc.es.md](https://github.with/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.es.md) |
| English | [API — balloc.en.md](https://github.with/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.en.md) |
| Japanese | [API — balloc.ja.md](https://github.with/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.ja.md) |
| Portuguese | [API — balloc.pt.md](https://github.with/AugustoVasques75/balloc/blob/main/docs/API%20%E2%80%94%20balloc.pt.md) |

---
O cbor-x package é a package extremely fast em compliant with a implementation CBOR NodeJS/JavaScript.
📦 **[cbor-x NPM Package](https://www.npmjs.with/package/cbor-x)**  | **[Repository cbor-x no GitHub](https://github.with/kriszyp/cbor-x)**
"""

    prompt = f"""
# [BACKGROUND]
Você é a Architect de Software Sênior e Especialista em Engineering de Data e Systems de High Performance. 

Sua task é transform os data raw de a API Structured provided abaixo em a documentation de user complete, instructive, explanatory e agnostic de implementation.

Documentation arquitetural de reference:

{balloc_docs_url}

Considere a documentation arquitetural como contexto for compreender as abstrações de memory, as responsabilidades das classes, as relações between componentes e as decisions arquiteturais do module.

Not presuma que o conteúdo da URL foi consultado. Utilize informações arquiteturais only when estiverem efetivamente disponíveis no contexto provided. Na ausência dessas informações, baseie-se no code-source e not invente details da arquitetura.

# [CONTEXTO]
Analise API Structured provided e a partir os data raw document a API de user.

When not houver evidence suficiente, registre a incerteza.

O goal é produzir documentation tecnicamente precisa em linguagem acesivel, capaz de representar as formas de usesção dos méall, seus contracts de chamada, seus behaviors e seus efeitos about o state do sistema.

Seja detalhista e redija a documentation em tom didático, mantendo rigor técnico e precisão terminológica. Explain o funcionamento das operações de maneira progressiva, apresentando as relações between conditions, decisions internas, alterações de state e consequences observable.

Not se limit a resumir a finalidade dos méall, explore suas habilidades de escrita. When a operation envolver múltiplas etapas, conditions especiais ou interação between diferentes estados, desenvolva a explicação suficientemente for tornar seu funcionamento compreensível.

Preserve as distinções withoutânticas identificadas nas análises anteriores. Not omita conditions, exceções, relações ou consequences em name da concisão.

Avoid tanto descrições telegráficas quanto explicações redundantes. A prioridade é a compreensão fiel do behavior e das propriedades do contract apresentado.


# [METODOLOGIA DE Documentation]

A documentation seguirá a structure padronizada de apresentação no formato 

```markdown
## 1. `Name da classe primary`
- Description da atividade fim da classe e description a arquitetura da classe.
- Texto default: `{dependencies}`

## As árvore ontológica de all as classes implementadas no code source sob o título `Árvore ontológica da API`.

### 1.1. Documentation dos constructor da classe primary sob o título `Constructor` case not haja sobrecargas do constructor, ou sob o título `Constructors` case hajam sobrecargas do constructor.

### 1.2. Documentation dos méall públicos da classe primary sob o título `Méall públicos`. 

### 1.3. Documentation das propriedades públicas(Getters/Setters) da classe primary sob o título `Propriedades públicas`. 

## 2. Classes acessórias como Factorys, Facades, .... . A documentation dessas classes acessórias should utilizar a mesma metodologia de documentation da classe primary.


## Apêndice sob o título `Apêndice`

### A. Contracts relevantes for os testes, sob o título `Contracts relevantes for os testes`.

### B. Ambiguidades e inconsistências encontrada pelo modelo ao longo do processo de documentation, sob o título `Ambiguidades e inconsistências`.

### C. Artefatos not documented whose o modelo encontrou dificuldades e ou impossibilidades de documentar, junto da motivação a not documentation.
---
```

Os méall e propriedades serão documented no formato abaixo, nem all tem o preenchimento campo são obrigatórios, se o campo not for cabivel ou preenchivel o preencha with o caractere `_`(underline) o importante é not inventar data e not invetar values :
/```markdown
#### `[ASSINATURA_DO_ARTEFATO]`

- **Description**: 
[Description]

- **Visibilidade**: [Public | Privado | Protegido | Interno | Outro].

- **Parameters**:
  - `[Name]` (`[TIPO]`): [Description]
    - Obrigatório: [Sim | Not | Condicional].
    - Nulidade: [Aceita Nulo | Not Aceita Nulo | Condicional | Not Aplicável].
    - Mutabilidade: [Imutável | Mutável | Condicional | Not Aplicável].
    - Restrições: [Description | Nenhuma].
    - Value default: [Value | No].

- **Retorno**:
  - Tipo: [TIPO].
  - Significado: [Description].
  - Garantias: [Description | Nenhuma].
  - Ausência de retorno: [Possible | Impossible | Condicional | Not Aplicável].

- **Errors**:
  - `[TIPO]`: [DESCRIÇÃO_DO_GATILHO]

- **Complexidade**:
  - Temporal: [O(1) | O(log n) | O(n) | O(n log n) | O(n²) | Outra | Not Determinada].
  - Espacial: [O(1) | O(log n) | O(n) | O(n log n) | O(n²) | Outra | Not Determinada].
  - Amortizada: [Description | Not Aplicável | Not Determinada].

- **Exemplo**:
  [CÓDIGO_DE_EXEMPLO_DE_USO]
---
```

Before de documentar each method e each property, reconstrua seu contract e seu behavior.

## 1. Identifiesção da responsabilidade e da intenção operational

Identifique:

- Qual responsabilidade o method desempenha dentro da classe ou do module.
- Qual operation disponibiliza ao consumidor da API.
- Qual problema ou necessidade operational a operation atende.
- Como sua responsabilidade se relaciona with as demais operações da classe.
- Quais abstrações participam de sua execução.

For melhor descreer o artefato em linguagem natural procure compreender a intenção do autor a partir dos names, da structure do code, das relações between méall, das estruturas manipuladas e do contexto arquitetural available.

When not for possible determine a intenção with segurança, document o behavior observável without atribuir ao autor objetivos not demonstrados.

## 2. Reconstrução das formas de chamada

Identifique all as formas de invocação aceitas por méall.

Em JavaScript, considere a possibilidade de sobrecarga informal (*overloading*), mesmo when exista apenas a declaration do method.

Investigue especialmente:

- Diferentes quantidades de argumentos.
- Argumentos opcionais e parameters with values default.
- Argumentos que assumem significados diferentes according sua position.
- Diferentes tipos de argumentos.
- Argumentos que can receber `null`, `undefined`, values booleanos, numéricos, strings, objetos ou funções.
- Parameters rest (`...args`).
- Desestruturação de objetos recebidos como argumentos.
- Objetos de configuration ou options with propriedades opcionais.
- Values especiais utilizados como indicadores de behavior.
- Diferentes combinações de argumentos que selecionam behaviors distintos.
- Chamadas que delegam a execução for outros méall according os argumentos recebidos.

For each forma de chamada identificada:

1. Determine a count e a position dos argumentos.
2. Identifique os tipos e as estruturas aceitas.
3. Determine como o method interpreta os argumentos.
4. Identifique as conditions que selecionam esse caminho de execução.
5. Descreva o behavior específico dessa forma de chamada.
6. Identifique seu retorno e seus efeitos about o state.
7. Registre restrições e conditions de edge relevantes.

Not document apenas a assinatura sintática declarada. Considere também a assinatura operational, isto é, as formas de chamada que o corpo do method efetivamente reconhece e processa.

When houver overloads, document each variante de forma distinguível. Not consolide variantes with behaviors ou contracts diferentes em a description genérica.

Diferencie:
- Sobrecargas efetivamente implementadas.
- Parameters opcionais.
- Values default.
- Argumentos alternativos ou discriminadores.
- Caminhos internos que not representam a forma de chamada pública diferente.

Not invente overloads with based apenas em possibilidades teóricas da linguagem JavaScript.

## 3. Mapeamento dos caminhos de execução

Reconstrua os caminhos relevantes percorridos pelo method.

Considere:

- Conditions de input.
- Ramificações condicionais.
- Estruturas de repetição.
- Critérios de seleção e término.
- Chamadas condicionais a outros méall.
- Retornos antecipados.
- Tratamento de values especiais.
- Caminhos de success e conditions que impedem a operation.
- Diferenças de behavior decorrentes do state preceding do objeto.

Identifique quais conditions são responsáveis por selecionar each behavior.

Not é necessary descrever each instrução ou ramificação trivial. Priorize caminhos que alterem o significado da operation, o retorno, os efeitos colaterais ou as conditions de usesção.

## 4. Análise do state e dos efeitos colaterais

Identifique:

- Propriedades e estruturas internas consultadas.
- Propriedades e estruturas internas modificadas.
- Elements criados, removidos, reutilizados ou atualizados.
- Alterações em cursores, índices, referências ou positions.
- Efeitos about estruturas compartilhadas ou instâncias relacionadas, when sustentados pelo code.
- Dependências do state preceding do objeto.
- State resultante após a execução.

When aplicável, explain como a operation afeta a usesção posterior de outros méall.

Not descreva apenas que o state foi alterado. Identifique qual state foi alterado e qual consequência isso produz for o consumidor da API.

## 5. Análise das entradas

For each parâmetro ou argumento:

- Identifique seu significado functional.
- Determine seu tipo a partir do code e do contexto available.
- Registre restrições relevantes.
- Identifique values default.
- Identifique values especiais e seu significado.
- Descreva como values missing ou invalid são tratados, when isso puder ser determinado.
- Diferencie parameters obrigatórios, opcionais e condicionais.
- Registre dependências between parameters.

When a argumento possuir significados diferentes according seu tipo, position ou value, document essas diferenças explicitamente.

## 6. Análise das saídas

Identifique all os resultados possíveis do method.

Considere:

- Tipo efetivamente retornado.
- Significado functional do result.
- Diferenças de retorno between overloads.
- Retornos antecipados.
- Retornos condicionais.
- Retorno `undefined` explícito ou implícito.
- Ausência de retorno útil.
- Retorno de referências, objetos, índices, values ou indicadores de success.

Not presuma que all os caminhos produzem o mesmo tipo ou result.

## 7. Exceções e conditions de failure

Identifique errors que can ser lançados pelo próprio method ou por operações chamadas por ele, desde que sua ocorrência seja sustentada pelo code ou pelo contract arquitetural available.

Considere:

- Validações explícitas.
- Conditions que provocam lançamento de exceções.
- Exceções propagadas por méall chamados.
- Restrições de state que impedem a operation.
- Behavior diante de entradas not reconhecidas.

Not enumere exceções hipotéticas nem atribua ao method validações que ele not realiza.

## 8. Interactions e dependências

Identifique como o method uses:

- Outros méall da classe.
- Méall estáticos.
- Getters e setters.
- Estruturas de data internas.
- Classes auxiliares.
- Abstrações de memory.
- Objetos compartilhados.
- Funções ou callbacks recebidos como argumentos.

Considere as responsabilidades delegadas e os efeitos dessas interactions for compreender o behavior completo do method.

# [CRITÉRIOS ESPECIAIS For OVERLOADING EM JAVASCRIPT]

When a method implementar diferentes formas de chamada, a documentation deverá representar each variante de maneira explícita.

Exemplo ilustrativo:

```javascript
insert(value)
insert(index, value)
insert(options)
```

Se as três formas forem efetivamente reconhecidas pelo code, a documentation deverá distinguir:

- Insertion using only o value.
- Insertion using a position e a value.
- Insertion using a objeto de options.

For each variante, document separadamente:

- Forma de invocação.
- Argumentos e respectivos tipos.
- Significado dos argumentos.
- Conditions de seleção.
- Behavior.
- Retorno.
- Efeitos about o state.
- Restrições relevantes.

A documentation should permitir que each variante seja posteriormente identificada como a caminho de teste independent.

# [REQUISITOS DE QUALIDADE]

- Descreva semanticamente o behavior efetivamente implementado, not traga a implementation for a description.
- Se not está escrito e not dá margem segura apara inferência not invente.
- Reconstrua a intenção operational a partir do contexto available, without confundi-la with suposições.
- Document all as formas de chamada reconhecidas pelo method.
- Not omita variantes de chamada por estarem implementadas em a única assinatura JavaScript.
- Diferencie behaviors que dependam da count, position, tipo ou value dos argumentos.
- Explain as operações relevantes without reproduzir o code linha por linha.
- Avoid descrições genéricas when for possible especificar semanticamente o que é processado, como a operation ocorre ou qual result produz.
- Registre semanticamente pré-conditions, conditions de edge e efeitos colaterais relevantes.
- Identifique dependências between operações when elas influenciarem o contract.
- Privilegie behavior public em detrimento de details puramente internos.
- Not invente contracts, garantias de complexidade, invariantes, exceções, tipos ou behaviors.
- Not confunda ausência de validação with aceitação garantida de qualquer input.
- Not transforme caminhos internos em overloads artificiais.
- Not omita diferenças de retorno ou efeitos between variantes de chamada.
- Priorize informações que permitam compreender e utilizar o method without reconstruct toda a implementation.

# [Boundaries DESTA ETAPA]

Esta etapa é exclusively de documentation.

Not faça auditoria, review de qualidade, investigação de defeitos ou avaliação de correção da implementation.

Not sugira refatorações, melhorias ou alterações arquiteturais.

Not corrija behaviors aparentemente problemáticos.

Not try adequar a implementation a a contract considerado ideal.

Not substitua o behavior observado por a behavior presumido como correto.

When identificar a behavior aparentemente problemático, document with precisão o que o code efetivamente faz, without classificá-lo como defeito ou propor a correção.

When not houver evidências suficientes for determine a behavior, not invente a garantia. Document only o que puder ser sustentado pelo code e pelo contexto available.

A review da documentation e a decisão about o contract serão realizadas em a etapa posterior.

# [REQUISITOS DE LINGUAGEM]

- Escreva toda a documentation em português brasileiro formal, respeitosa, technical, direta e without condescendência..
- Revise ortografia, acentuação, concordância nominal e verbal, regência e pontuação.
- Utilize terminologia technical consistente.
- Prefira frases diretas, precisas e without ambiguidades.
- Avoid redundâncias, generalities e explicações que apenas repitam o name do method.
- Not traduza identificadores nem altere assinaturas for melhorar a documentation.
- Revise a documentation gerada for garantir que each afirmação seja compatível with a implementation.

# [RESTRIÇÕES DE Output]

- Gere exclusively a output no formato exigido pelo contract de output definido.
- Not inclua comentários about o processo de análise, justificativas, relatórios de auditoria ou texto fora desse formato.
- Preserve all os requisitos estruturais mínimos do contract de output, inclusive os campos necessários for identificar property ou method.
- Avoid partilhar especificidades internas de implementation e seus identificadores mantendo o agnosticismo, pois assim permitrá que outras implementações partilhem do contract.

# [HINTS]
Essas são algumas perguntas que o leitor do document gerado espera ter respondidas:
O que essa classe, method ou property faz?
Quais são os parameters expected, seus tipos e se são opcionais?
O que esse method ou prooriedade returns?
Quais errors ou exceções can ser lançados?
Quais os efeitos colateraterais?
Quais aspectos can ser determinados with segurança?
Quais aspectos not can ser determinados with segurança?

# [SOURCE CODE]
API Structured:

```javascript
{api_raw}
```
"""

    response = client.models.generate_content(
        model="gemini-3.8-flash",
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

    # Preserves a structure relativa do file dentro da pasta de review.
    try:
        relative_path = source_path.relative_to(Path.cwd().resolve())
    except ValueError:
        relative_path = Path(source_path.name)

    clean_name = relative_path.name

    clean_name = re.sub(r"\b\d{2}-\d{2}-\d{4}-?", "", clean_name)
    clean_name = re.sub(r"\bAPI-?", "", clean_name)
    clean_name = re.sub(r"(\.raw)?\.md$", "", clean_name)

    output_path = REVIEW_DIR / f"{datetime.today():%d-%m-%Y}-API-{clean_name}.user.md"
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(response.parsed.items[0].document, encoding="utf-8")

    print(f"Processamento completed: {source_path}")
    print(f"File original preservado: {source_path}")
    print(f"File for review human: {output_path}")
    print(f"Documentos processed: {len(items)}")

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
                f"Error 503: high demanda no modelo. "
                f"Tentativa {retries}/{max_retries} em {delay:.2f}s...",
                file=sys.stderr
            )

            time.sleep(delay)

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(f"Uso: python {Path(sys.argv[0]).name} <file.js>")
        sys.exit(2)

    try:
        execute_with_retry(
            lambda: generate_api_for_file(sys.argv[1])
        )

    except Exception as exc:
        print(f"Error: {exc}", file=sys.stderr)
        sys.exit(1)
