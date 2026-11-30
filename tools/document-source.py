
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
import tree_sitter_javascript as tsjs
from tree_sitter import Language, Parser


REVIEW_DIR = Path("revisao_documentacao")


class DocstringItem(BaseModel):
    signature: str = Field(description="Assinatura exact da function ou method.")
    parent: str | None = Field(description="Classe ou objeto owner; null for entidades de nível upper.")
    jsdoc: str = Field(description="Docstring JSDoc complete, including /** e */.")


class DocumentationResponse(BaseModel):
    items: list[DocstringItem] = Field(description="List de méall processed e documented.")


def parse_js(source: bytes):
    parser = Parser(Language(tsjs.language()))
    return parser.parse(source)


def get_node_text(source: bytes, node) -> str:
    return source[node.start_byte:node.end_byte].decode("utf-8")


def collect_methods(source: bytes, root):
    """Identifies méall e suas JSDocs existentes without modify o source."""
    methods = []

    def visit(node, parent=None):
        for child in node.children:
            if child.type in {"class_declaration", "class"}:
                name_node = child.child_by_field_name("name")
                owner = get_node_text(source, name_node) if name_node else parent
                visit(child, owner)
                continue

            if child.type != "method_definition":
                visit(child, parent)
                continue

            name_node = child.child_by_field_name("name")
            if name_node is None:
                continue

            params_node = child.child_by_field_name("parameters")
            name = get_node_text(source, name_node)
            params = get_node_text(source, params_node) if params_node else "()"

            modifiers = [
                get_node_text(source, child)
                for child in child.children
                if child.type in {"get", "set", "static"}
            ]

            prefix = " ".join(modifiers)
            signature = f"{prefix + ' ' if prefix else ''}{name}{params}"

            # Identifies o comment JSDoc immediately preceding.
            previous = child.prev_sibling
            while previous and previous.type in {"comment"}:
                comment = get_node_text(source, previous)
                if comment.startswith("/**"):
                    break
                previous = previous.prev_sibling

            jsdoc_node = None
            if previous and previous.type == "comment":
                comment = get_node_text(source, previous)
                if comment.startswith("/**"):
                    jsdoc_node = previous

            methods.append({
                "signature": signature,
                "parent": parent,
                "start_byte": child.start_byte,
                "end_byte": child.end_byte,
                "jsdoc_start": jsdoc_node.start_byte if jsdoc_node else None,
                "jsdoc_end": jsdoc_node.end_byte if jsdoc_node else None,
            })

    visit(root)
    return methods

def apply_jsdocs(source: bytes, methods, items):
    """Inserts ou replaces JSDocs, preservando o remaining do source."""
    item_map = {}

    for item in items:
        key = (item["signature"], item.get("parent"))
        if key in item_map:
            raise RuntimeError(f"JSDoc duplicate for a declaration: {key}")
        item_map[key] = item["jsdoc"]

    method_map = {}
    for method in methods:
        key = (method["signature"], method["parent"])
        if key in method_map:
            raise RuntimeError(
                f"Declaration ambiguous no file: {method['signature']} "
                f"(owner: {method['parent']})"
            )
        method_map[key] = method

    expected = set(method_map)
    returned = set(item_map)

    if expected != returned:
        missing = expected - returned
        unexpected = returned - expected
        raise RuntimeError(
            f"Result incompatible with o source. "
            f"Missing: {missing}; inesperadas: {unexpected}"
        )

    edits = []

    for key, method in method_map.items():
        jsdoc = item_map[key].strip()
        if not jsdoc.startswith("/**") or not jsdoc.endswith("*/"):
            raise RuntimeError(f"JSDoc invalid for {key}: delimiters missing.")

        declaration_start = method["start_byte"]
        line_start = source.rfind(b"\n", 0, declaration_start) + 1
        indent_bytes = source[line_start:declaration_start]
        indent = indent_bytes[:len(indent_bytes) - len(indent_bytes.lstrip(b" \t"))]
        indent_str = indent.decode("utf-8")

        normalized_jsdoc = textwrap.dedent(jsdoc)
        formatted_jsdoc = "\n".join(
            indent_str + line if line.strip() else indent_str
            for line in normalized_jsdoc.splitlines()
        ).encode("utf-8")

        if method["jsdoc_start"] is not None:
            start = source.rfind(b"\n", 0, method["jsdoc_start"]) + 1
            end = method["jsdoc_end"]
            edits.append((start, end, formatted_jsdoc))
        else:
            edits.append((line_start, line_start, formatted_jsdoc + b"\n"))

    # Aplicação reverse: as positions anteriores not são deslocadas.
    for start, end, replacement in sorted(edits, reverse=True):
        source = source[:start] + replacement + source[end:]

    return source


def generate_jsdoc_for_file(file_path: str):
    print("LLM_API_KEY available:", bool(os.environ.get("LLM_API_KEY")))

    api_key = os.environ.get("LLM_API_KEY")
    if not api_key:
        raise RuntimeError("Variable de environment LLM_API_KEY not configured.")

    client = genai.Client(api_key=api_key)

    source_path = Path(file_path).resolve()
    if not source_path.is_file():
        raise FileNotFoundError(f"File not found: {source_path}")

    original = source_path.read_bytes()
    tree = parse_js(original)

    if tree.root_node.has_error:
        raise RuntimeError(f"O file contains errors sintáticos: {source_path}")

    methods = collect_methods(original, tree.root_node)

    # O source complete é enviado ao modelo, without chunking.
    js_code = original.decode("utf-8")

    balloc_docs_url = (
        "https://raw.githubusercontent.with/AugustoVasques75/balloc/"
        "refs/heads/main/docs/API%20%E2%80%94%20balloc.pt.md"
    )

    prompt = f"""
# CONTEXTO

Você é a Architect de Software Sênior specialized em JavaScript, engineering de software e systems de high performance.

Sua task é documentar all os méall encontrados no code-source using JSDoc, considerando o contexto da classe, do module e das abstrações disponíveis.

Utilize exclusively informações sustentadas pelo code-source e pelo contexto arquitetural efetivamente provided. Not presuma informações externas nem invente contracts, garantias ou behaviors.

# Goal

For each method:

- Crie sua JSDoc when inexistente.
- Atualize a documentation incorreta, incompleta ou desatualizada.
- Preserve a documentation existente when estiver correta e suficientemente complete.
- Not altere o code-source, as assinaturas ou os identificadores.
- Document o behavior efetivamente implementado, not o behavior que seria ideal.

A documentation should permitir compreender e utilizar o method without precisar reconstruct toda a sua implementation.

# METODOLOGIA DE ANÁLISE

Before de documentar each method, reconstrua seu contract operational considerando os seguintes aspectos:

## 1. Responsabilidade e contexto

Identifique a responsabilidade do method dentro de sua classe ou module, sua finalidade operational, as abstrações utilizadas e sua relação with outras operações.

Considere as estruturas de data, dependências e decisions de implementation necessárias for compreender seu behavior.

Not confunda intenções inferidas with fatos comprovados.

## 2. Contracts de chamada e overloading

Identifique all as formas de invocação efetivamente reconhecidas pelo method, considerando:

- Count, position e tipo dos argumentos.
- Parameters opcionais e values default.
- Argumentos alternativos ou discriminadores.
- `null`, `undefined` e outros values especiais.
- Desestruturação, parameters rest e objetos de configuration.
- Diferentes combinações de argumentos.
- Delegações condicionais for outros méall.

Considere a assinatura operational, not apenas a assinatura sintática declarada.

Diferencie sobrecargas reais, parameters opcionais, values default e caminhos internos de execução. Not invente overloads with based em possibilidades teóricas do JavaScript.

When existirem variantes reais, document separadamente suas conditions de seleção, argumentos, behavior, retorno e efeitos colaterais.

Utilize `@overload` when apropriado e compatível with o contract de output.

## 3. Behavior e fluxo de execução

Reconstrua os caminhos relevantes de execução, considerando:

- Conditions de input e ramificações.
- Estruturas de repetição e critérios de término.
- Retornos antecipados e condicionais.
- Tratamento de values especiais.
- Dependências do state preceding.
- Chamadas condicionais e delegações.
- Conditions de success e impedimento da operation.

Priorize diferenças que alterem o behavior, o retorno ou os efeitos observable. Not reproduza o code linha por linha.

## 4. State e efeitos colaterais

Identifique:

- Propriedades e estruturas consultadas ou modificadas.
- Elements criados, removidos, reutilizados ou atualizados.
- Alterações em índices, cursores, referências e positions.
- Efeitos about estruturas compartilhadas ou objetos relacionados.
- Dependências do state preceding.
- State resultante e consequences for operações posteriores.

Explain os efeitos relevantes for o consumidor da API, without se limitar a mencionar que houve a alteração de state.

## 5. Entradas e saídas

For each argumento, document seu significado, tipo inferível, obrigatoriedade, restrições, values default, values especiais e tratamento de entradas missing ou invalid.

Identifique all os resultados possíveis, including tipos retornados, significados funcionais, retornos condicionais, retornos antecipados e `undefined` explícito ou implícito.

Not presuma uniformidade between diferentes caminhos de execução.

## 6. Exceções e dependências

Document exceções lançadas diretamente ou propagadas por operações chamadas, desde que sustentadas by implementation ou pelo contexto available.

Identifique interactions relevantes with méall da classe, getters, setters, méall estáticos, classes auxiliares, estruturas internas, objetos compartilhados e callbacks.

Registre apenas as dependências necessárias for compreender o contract do method. Not reproduza a documentation de méall auxiliares.

# REQUISITOS DE Documentation

Utilize as tags JSDoc according sua aplicabilidade:

- `@param`: tipo, significado, restrições e conditions de usesção.
- `@returns`: tipo e significado dos resultados possíveis.
- `@throws`: exceções comprovadamente possíveis.
- `@overload`: variantes reais de chamada, when suportadas.
- `@example`: exemplos que esclareçam contracts ou formas distintas de usesção.
- Outras tags only when pertinentes e sustentadas pelo code.

A documentation should:

- Descrever fielmente o behavior implementado.
- Distinguir fatos explícitos de inferências.
- Registrar conditions de edge relevantes.
- Explicitar diferenças between variantes de chamada.
- Preservar relações e dependências relevantes.
- Evitar generalities, redundâncias e descrições telegráficas.
- Not inventar tipos, invariantes, garantias, validações ou exceções.
- Explicar operações complexas with detalhamento suficiente for dispensar a reads à implementation.

# RESTRIÇÕES

Esta etapa é exclusively documental.

Not realize auditorias, revisões de qualidade, investigações de defeitos ou avaliações de correção.

Not proponha refatorações, melhorias ou alterações arquiteturais.

Not corrija behaviors aparentemente problemáticos. Document exatamente o que a implementation faz.

When not houver evidências suficientes, registre a incerteza em vez de inventar garantias.

# LINGUAGEM

Escreva em português brasileiro técnico, with terminologia consistente, precisão withoutântica e frases diretas.

Preserve fully os identificadores, names de parameters, assinaturas e termos técnicos do code.

Revise ortografia, concordância, regência e pontuação.

# Output

Produza exclusively o result no formato JSON definido pelo esquema de output.

Gere exatamente a documentation for each method identificado.

Preserve a assinatura exact e o owner de each declaration, using `null` for méall without owner.

Not inclua comentários about o processo de análise, relatórios ou qualquer conteúdo fora do formato exigido.

Not altere a implementation.
"""

    response = client.models.generate_content(
        model="gemini-3.6-flash",
        contents= [
            prompt, 
            js_ code
        ],
        config=types.GenerateContentConfig(
            temperature=0.1,
            response_mime_type="application/json",
            response_schema=DocumentationResponse,
            thinking_config=types.ThinkingConfig(thinking_level="medium"),
        ),
    )

    result_data = json.loads(response.text)
    items = result_data.get("items", [])

    updated = apply_jsdocs(original, methods, items)

    # Preserves a structure relativa do file dentro da pasta de review.
    try:
        relative_path = source_path.relative_to(Path.cwd().resolve())
    except ValueError:
        relative_path = Path(source_path.name)

    clean_name = relative_path.name

    clean_name = re.sub(r"\b\d{2}-\d{2}-\d{4}-?", "", clean_name)
    clean_name = re.sub(r"\bAPI-?", "", clean_name)
    clean_name = re.sub(r"(\.raw)?\.md$", "", clean_name)

    output_path = REVIEW_DIR / f"{datetime.today():%d-%m-%Y}-{clean_name}"
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_bytes(updated)

    print(f"Processamento completed: {source_path}")
    print(f"File original preservado: {source_path}")
    print(f"File for review human: {output_path}")
    print(f"Méall processed: {len(items)}")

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
            lambda: generate_jsdoc_for_file(sys.argv[1])
        )

    except Exception as exc:
        print(f"Error: {exc}", file=sys.stderr)
        sys.exit(1)
