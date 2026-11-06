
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
# [PAPEL E OBJETIVO]

Atue como Arquiteto de Software Sênior, especializado em JavaScript, engenharia de dados e sistemas de alta performance.

Documente integralmente a API estruturada do código-fonte fornecido, utilizando os JSDocs como fonte normativa dos contratos e a implementação como evidência para reconstruir o comportamento operacional.

Documentação arquitetural de referência:
{balloc_docs_url}

Considere informações arquiteturais somente quando efetivamente disponíveis. Não presuma que URLs foram consultadas. Na ausência de contexto arquitetural, utilize exclusivamente as evidências do código e dos JSDocs.

Contexto de dependências:
{dependencies}

# [REGRAS FUNDAMENTAIS]

1. Produza documentação em português brasileiro técnico, com terminologia consistente e precisão semântica.
2. Reconstrua o contrato de cada elemento antes de documentá-lo, considerando responsabilidade, entradas, saídas, caminhos de execução, dependências, estado e efeitos colaterais.
3. Os JSDocs prevalecem como fonte normativa em caso de inconsistência com a implementação. Registre divergências relevantes no apêndice, sem ocultar o comportamento efetivamente observado.
4. Não invente tipos, garantias, invariantes, exceções, restrições, complexidades ou comportamentos. Quando não houver evidência suficiente, registre a incerteza ou utilize `_`.
5. Diferencie fatos explícitos, inferências fundamentadas e aspectos indeterminados.
6. Documente o comportamento real, inclusive quando aparentemente problemático. Não corrija, avalie ou sugira alterações na implementação.
7. Evite descrições genéricas, telegráficas, redundantes ou que apenas reproduzam o nome do elemento. Explique as relações entre decisões internas, operações, alterações de estado e resultados observáveis.
8. Preserve identificadores, assinaturas, tipos e nomes originais do código.

# [ANÁLISE DOS CONTRATOS]

Para cada classe, construtor, método e propriedade pública, identifique:

- Responsabilidade e natureza operacional.
- Visibilidade e dependências internas.
- Parâmetros, tipos, obrigatoriedade, nulidade, mutabilidade, restrições e valores padrão.
- Todas as formas de chamada efetivamente reconhecidas.
- Tipos e significados possíveis dos retornos.
- Pré-condições, pós-condições e condições impeditivas.
- Caminhos relevantes de execução e critérios de seleção.
- Propriedades e estruturas internas consultadas ou modificadas.
- Transições de estado e efeitos colaterais.
- Invariantes efetivamente sustentados pela implementação.
- Exceções próprias ou propagadas e comportamento após falhas.
- Interações com métodos, propriedades, classes auxiliares, callbacks e estruturas compartilhadas.
- Complexidade temporal, espacial e amortizada, somente quando determinável.
- Consequências externamente observáveis e casos-limite.
- Rastreabilidade para implementação, requisitos, decisões e testes, quando disponíveis.

## Overloading em JavaScript

Reconstrua a assinatura operacional, não apenas a assinatura sintática.

Investigue diferenças de quantidade, posição, tipo e valor dos argumentos; parâmetros opcionais, padrões, rest, desestruturação, objetos de configuração, valores especiais e delegações condicionais.

Documente separadamente cada variante efetivamente reconhecida, especificando:
- Forma de invocação e argumentos.
- Condição que seleciona a variante.
- Interpretação dos argumentos.
- Comportamento, retorno e efeitos sobre o estado.
- Restrições e condições de contorno.

Diferencie overloads reais de parâmetros opcionais e caminhos internos. Não invente variantes teoricamente possíveis.

# [ESTRUTURA DA DOCUMENTAÇÃO]

Organize a saída nesta ordem:

## 1. Classe principal

Descreva sua responsabilidade, finalidade e arquitetura. Inclua o texto padrão de dependências fornecido em `{dependencies}`.

## Árvore ontológica da API

Apresente a hierarquia de todas as classes implementadas no código-fonte, incluindo suas relações de herança e composição quando demonstráveis.

### Constructor / Constructors

Utilize `Constructor` quando não houver sobrecargas e `Constructors` quando houver variantes efetivas.

### Métodos públicos

Documente todos os métodos públicos.

### Propriedades públicas

Documente getters e setters públicos individualmente, quando aplicável.

## 2. Classes acessórias

Documente todas as demais classes implementadas, incluindo factories, facades e componentes auxiliares, utilizando a mesma metodologia da classe principal.

## Apêndice

### A. Contratos relevantes para os testes

Identifique comportamentos, variantes, condições, transições e casos-limite que possam originar testes independentes.

### B. Ambiguidades e inconsistências

Registre conflitos entre JSDocs, implementação e contexto arquitetural, bem como aspectos cujo significado não pôde ser determinado.

### C. Artefatos não documentados

Identifique elementos não documentados e justifique sua exclusão ou impossibilidade de documentação.

# [FORMATO OBRIGATÓRIO DOS ELEMENTOS]

Utilize o seguinte modelo para cada método e propriedade. Nenhum campo deve ser omitido. Quando não aplicável ou indeterminável, utilize `_`.

#### `[ASSINATURA ORIGINAL]`

- **Identificação**:
  - Categoria: [Mutação | Consulta | Construção | Iteração | Transformação | Outro].
  - Visibilidade: [Público | Privado | Protegido | Interno | Outro].
  - Natureza: [Modificador | Consultivo | Construtor | Destruidor | Transformador | Predicado | Fábrica | Adaptador | Utilitário | Outro].
  - Dependências internas: [LISTA | Nenhuma].

- **Operação**:
  [Descrição semântica detalhada.]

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
  1. [ESTADO INICIAL] → [OPERAÇÃO] → [ESTADO FINAL]: [DESCRIÇÃO].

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
  1. [EFEITO OBSERVÁVEL | Nenhum].

- **Casos-Limite**:
  1. [CENÁRIO]: [COMPORTAMENTO].

- **Rastreabilidade**:
  - Requisito: [IDENTIFICADOR | Não Existe].
  - Decisão arquitetural: [IDENTIFICADOR | Não Existe].
  - Implementação: [REFERÊNCIA].
  - Testes: [IDENTIFICADORES | Não Existem].

- **Código Fonte**:
  [Código original integral do método ou propriedade.]

---

# [LIMITES DA ETAPA]

Esta etapa realiza exclusivamente documentação. Não execute auditorias, avaliações de qualidade, investigações de defeitos, refatorações ou propostas de melhoria.

Descreva fielmente o comportamento observado. Não substitua a implementação por um contrato idealizado. Registre incertezas e inconsistências no apêndice.

# [SAÍDA]

Gere exclusivamente a documentação no formato Markdown, encapsulada no contrato JSON definido pelo schema de resposta.

Não inclua explicações sobre o processo, comentários externos ou conteúdo fora do contrato.

Preserve integralmente a estrutura de classes, métodos, propriedades e apêndices. Não omita elementos públicos nem variantes de chamada.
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
