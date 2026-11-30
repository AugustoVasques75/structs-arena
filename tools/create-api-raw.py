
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
    document: str = Field(description="Integra do document no formato markdown documentando a API.")


class DocumentationResponse(BaseModel):
    items: list[DocstringItem] = Field(description="Documentation da API")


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
    js_code = original.decode("utf-8")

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
# [PAPEL E Goal]

Atue como Architect de Software Sênior, specialized em JavaScript, engineering de data e systems de high performance.

Document fully a API structured do code-source provided, using os JSDocs como source authoritative dos contracts e a implementation como evidence for reconstruct o behavior operational.

Documentation arquitetural de reference:
{balloc_docs_url}

Considere informações arquiteturais only when efetivamente disponíveis. Not presuma que URLs foram consultadas. Na ausência de contexto arquitetural, utilize exclusively as evidências do code e dos JSDocs.

Contexto de dependências:
{dependencies}

# [REGRAS Fundamental]

1. Produza documentation em português brasileiro técnico, with terminologia consistente e precisão withoutântica.
2. Reconstrua o contract de each element before de documentá-lo, considerando responsabilidade, entradas, saídas, caminhos de execução, dependências, state e efeitos colaterais.
3. Os JSDocs prevalecem como source authoritative em case de inconsistência with a implementation. Registre divergências relevantes no apêndice, without ocultar o behavior efetivamente observado.
4. Not invente tipos, garantias, invariantes, exceções, restrições, complexities ou behaviors. When not houver evidence suficiente, registre a incerteza ou utilize `_`.
5. Diferencie fatos explícitos, inferências fundamentadas e aspectos indeterminados.
6. Document o behavior real, inclusive when aparentemente problemático. Not corrija, avalie ou sugira alterações na implementation.
7. Avoid descrições genéricas, telegráficas, redundantes ou que apenas reproduzam o name do element. Explain as relações between decisions internas, operações, alterações de state e resultados observable.
8. Preserve identificadores, assinaturas, tipos e names originais do code.

# [ANÁLISE DOS Contracts]

For each classe, constructor, method e property pública, identifique:

- Responsabilidade e natureza operational.
- Visibilidade e dependências internas.
- Parameters, tipos, obrigatoriedade, nulidade, mutabilidade, restrições e values default.
- All as formas de chamada efetivamente reconhecidas.
- Tipos e significados possíveis dos retornos.
- Pré-conditions, pós-conditions e conditions impeditivas.
- Caminhos relevantes de execução e critérios de seleção.
- Propriedades e estruturas internas consultadas ou modificadas.
- Transitions de state e efeitos colaterais.
- Invariantes efetivamente sustentados by implementation.
- Exceções próprias ou propagadas e behavior após falhas.
- Interactions with méall, propriedades, classes auxiliares, callbacks e estruturas compartilhadas.
- Complexidade temporal, espacial e amortizada, only when determinável.
- Consequences externamente observable e casos-limit.
- Rastreabilidade for implementation, requisitos, decisions e testes, when disponíveis.

## Overloading em JavaScript

Reconstrua a assinatura operational, not apenas a assinatura sintática.

Investigue diferenças de count, position, tipo e value dos argumentos; parameters opcionais, padrões, rest, desestruturação, objetos de configuration, values especiais e delegações condicionais.

Document separadamente each variante efetivamente reconhecida, especificando:
- Forma de invocação e argumentos.
- Condição que seleciona a variante.
- Interpretação dos argumentos.
- Behavior, retorno e efeitos about o state.
- Restrições e conditions de edge.

Diferencie overloads reais de parameters opcionais e caminhos internos. Not invente variantes teoricamente possíveis.

# [Structure DA Documentation]

Organize a output nesta order:

## 1. Classe primary

Descreva sua responsabilidade, finalidade e arquitetura. Inclua o texto default de dependências provided em `{dependencies}`.

## Árvore ontológica da API

Apresente a hierarquia de all as classes implementadas no code-source, including suas relações de herança e composição when demonstráveis.

### Constructor / Constructors

Utilize `Constructor` when not houver sobrecargas e `Constructors` when houver variantes efetivas.

### Méall públicos

Document all os méall públicos.

### Propriedades públicas

Document getters e setters públicos individualmente, when aplicável.

## 2. Classes acessórias

Document all as demais classes implementadas, including factories, facades e componentes auxiliares, using a mesma metodologia da classe primary.

## Apêndice

### A. Contracts relevantes for os testes

Identifique behaviors, variantes, conditions, transitions e casos-limit que possam originar testes independentes.

### B. Ambiguidades e inconsistências

Registre conflitos between JSDocs, implementation e contexto arquitetural, bem como aspectos whose significado not pôde ser determinado.

### C. Artefatos not documented

Identifique elements not documented e justifique sua exclusão ou impossibilidade de documentation.

# [FORMATO OBRIGATÓRIO DOS Elements]

Utilize o following modelo for each method e property. No campo should ser omitido. When not aplicável ou indeterminável, utilize `_`.

#### `[ASSINATURA ORIGINAL]`

- **Identifiesção**:
  - Categoria: [Mutação | Reads | Construção | Iteratesção | Transformação | Outro].
  - Visibilidade: [Public | Privado | Protegido | Interno | Outro].
  - Natureza: [Modificador | Consultivo | Constructor | Destruidor | Transformador | Predicado | Factory | Adaptador | Utilitário | Outro].
  - Dependências internas: [List | Nenhuma].

- **Operation**:
  [Description withoutântica detalhada.]

- **Parameters**:
  - `[Name]` (`[TIPO]`):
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

- **Pré-conditions**:
  1. [CONDIÇÃO | Nenhuma].

- **Pós-conditions**:
  1. [CONDIÇÃO | Nenhuma].

- **Efeitos Colaterais**:
  1. [MODIFICAÇÃO | No].

- **Behavior e Transitions de State**:
  1. [State Initial] → [Operation] → [State FINAL]: [Description].

- **Invariantes Preservados**:
  1. [INVARIANTE | No].

- **Conditions Impeditivas**:
  1. [CONDIÇÃO | Nenhuma].

- **Tratamento de Falhas**:
  - Mecanismo: [Exceção | Retorno Sentinela | Retorno Nulo | Retorno Booleano | Failure Silenciosa | Propagação | Outro].
  - Restoresção: [Description | Not Existe].
  - State após failure: [Preservado | Parcialmente Alterado | Indeterminado | Not Aplicável].

- **Interactions e Dependências**:
  1. [DEPENDÊNCIA]: [Description].

- **Complexidade**:
  - Temporal: [O(1) | O(log n) | O(n) | O(n log n) | O(n²) | Outra | Not Determinada].
  - Espacial: [O(1) | O(log n) | O(n) | O(n log n) | O(n²) | Outra | Not Determinada].
  - Amortizada: [Description | Not Aplicável | Not Determinada].

- **Observabilidade**:
  1. [EFEITO OBSERVÁVEL | No].

- **Casos-Limit**:
  1. [CENÁRIO]: [Behavior].

- **Rastreabilidade**:
  - Requisito: [Identifier | Not Existe].
  - Decisão arquitetural: [Identifier | Not Existe].
  - Implementation: [Reference].
  - Testes: [IDENTIFICADORES | Not Existem].

- **Code Source**:
  [Code original complete do method ou property.]

---

# [Boundaries DA ETAPA]

Esta etapa realiza exclusively documentation. Not execute auditorias, avaliações de qualidade, investigações de defeitos, refatorações ou propostas de melhoria.

Descreva fielmente o behavior observado. Not substitua a implementation por a contract idealizado. Registre incertezas e inconsistências no apêndice.

# [Output]

Gere exclusively a documentation no formato Markdown, encapsulada no contract JSON definido pelo schema de resposta.

Not inclua explicações about o processo, comentários externos ou conteúdo fora do contract.

Preserve fully a structure de classes, méall, propriedades e apêndices. Not omita elements públicos nem variantes de chamada.
"""

    response = client.models.generate_content(
        model="gemini-flash-latest",
        contents= [
            prompt,
            js_code
        ],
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

    output_path = REVIEW_DIR / f"{datetime.today():%d-%m-%Y}-API-{clean_name}.raw.md"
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
