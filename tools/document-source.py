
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
    signature: str = Field(description="Assinatura exata da função ou método.")
    parent: str | None = Field(description="Classe ou objeto proprietário; null para entidades de nível superior.")
    jsdoc: str = Field(description="Docstring JSDoc completa, incluindo /** e */.")


class DocumentationResponse(BaseModel):
    items: list[DocstringItem] = Field(description="Lista de métodos processados e documentados.")


def parse_js(source: bytes):
    parser = Parser(Language(tsjs.language()))
    return parser.parse(source)


def get_node_text(source: bytes, node) -> str:
    return source[node.start_byte:node.end_byte].decode("utf-8")


def collect_methods(source: bytes, root):
    """Identifica métodos e suas JSDocs existentes sem modificar o fonte."""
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

            # Identifica o comentário JSDoc imediatamente anterior.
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
    """Insere ou substitui JSDocs, preservando o restante do fonte."""
    item_map = {}

    for item in items:
        key = (item["signature"], item.get("parent"))
        if key in item_map:
            raise RuntimeError(f"JSDoc duplicada para a declaração: {key}")
        item_map[key] = item["jsdoc"]

    method_map = {}
    for method in methods:
        key = (method["signature"], method["parent"])
        if key in method_map:
            raise RuntimeError(
                f"Declaração ambígua no arquivo: {method['signature']} "
                f"(proprietário: {method['parent']})"
            )
        method_map[key] = method

    expected = set(method_map)
    returned = set(item_map)

    if expected != returned:
        missing = expected - returned
        unexpected = returned - expected
        raise RuntimeError(
            f"Resultado incompatível com o fonte. "
            f"Ausentes: {missing}; inesperadas: {unexpected}"
        )

    edits = []

    for key, method in method_map.items():
        jsdoc = item_map[key].strip()
        if not jsdoc.startswith("/**") or not jsdoc.endswith("*/"):
            raise RuntimeError(f"JSDoc inválida para {key}: delimitadores ausentes.")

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

    # Aplicação inversa: as posições anteriores não são deslocadas.
    for start, end, replacement in sorted(edits, reverse=True):
        source = source[:start] + replacement + source[end:]

    return source


def generate_jsdoc_for_file(file_path: str):
    print("LLM_API_KEY disponível:", bool(os.environ.get("LLM_API_KEY")))

    api_key = os.environ.get("LLM_API_KEY")
    if not api_key:
        raise RuntimeError("Variável de ambiente LLM_API_KEY não configurada.")

    client = genai.Client(api_key=api_key)

    source_path = Path(file_path).resolve()
    if not source_path.is_file():
        raise FileNotFoundError(f"Arquivo não encontrado: {source_path}")

    original = source_path.read_bytes()
    tree = parse_js(original)

    if tree.root_node.has_error:
        raise RuntimeError(f"O arquivo contém erros sintáticos: {source_path}")

    methods = collect_methods(original, tree.root_node)

    # O fonte integral é enviado ao modelo, sem fragmentação.
    js_code = original.decode("utf-8")

    balloc_docs_url = (
        "https://raw.githubusercontent.com/AugustoVasques75/balloc/"
        "refs/heads/main/docs/API%20%E2%80%94%20balloc.pt.md"
    )

    prompt = f"""
# CONTEXTO

Você é um Arquiteto de Software Sênior especializado em JavaScript, engenharia de software e sistemas de alta performance.

Sua tarefa é documentar todos os métodos encontrados no código-fonte utilizando JSDoc, considerando o contexto da classe, do módulo e das abstrações disponíveis.

Utilize exclusivamente informações sustentadas pelo código-fonte e pelo contexto arquitetural efetivamente fornecido. Não presuma informações externas nem invente contratos, garantias ou comportamentos.

# OBJETIVO

Para cada método:

- Crie sua JSDoc quando inexistente.
- Atualize a documentação incorreta, incompleta ou desatualizada.
- Preserve a documentação existente quando estiver correta e suficientemente completa.
- Não altere o código-fonte, as assinaturas ou os identificadores.
- Documente o comportamento efetivamente implementado, não o comportamento que seria ideal.

A documentação deve permitir compreender e utilizar o método sem precisar reconstruir toda a sua implementação.

# METODOLOGIA DE ANÁLISE

Antes de documentar cada método, reconstrua seu contrato operacional considerando os seguintes aspectos:

## 1. Responsabilidade e contexto

Identifique a responsabilidade do método dentro de sua classe ou módulo, sua finalidade operacional, as abstrações utilizadas e sua relação com outras operações.

Considere as estruturas de dados, dependências e decisões de implementação necessárias para compreender seu comportamento.

Não confunda intenções inferidas com fatos comprovados.

## 2. Contratos de chamada e overloading

Identifique todas as formas de invocação efetivamente reconhecidas pelo método, considerando:

- Quantidade, posição e tipo dos argumentos.
- Parâmetros opcionais e valores padrão.
- Argumentos alternativos ou discriminadores.
- `null`, `undefined` e outros valores especiais.
- Desestruturação, parâmetros rest e objetos de configuração.
- Diferentes combinações de argumentos.
- Delegações condicionais para outros métodos.

Considere a assinatura operacional, não apenas a assinatura sintática declarada.

Diferencie sobrecargas reais, parâmetros opcionais, valores padrão e caminhos internos de execução. Não invente overloads com base em possibilidades teóricas do JavaScript.

Quando existirem variantes reais, documente separadamente suas condições de seleção, argumentos, comportamento, retorno e efeitos colaterais.

Utilize `@overload` quando apropriado e compatível com o contrato de saída.

## 3. Comportamento e fluxo de execução

Reconstrua os caminhos relevantes de execução, considerando:

- Condições de entrada e ramificações.
- Estruturas de repetição e critérios de término.
- Retornos antecipados e condicionais.
- Tratamento de valores especiais.
- Dependências do estado anterior.
- Chamadas condicionais e delegações.
- Condições de sucesso e impedimento da operação.

Priorize diferenças que alterem o comportamento, o retorno ou os efeitos observáveis. Não reproduza o código linha por linha.

## 4. Estado e efeitos colaterais

Identifique:

- Propriedades e estruturas consultadas ou modificadas.
- Elementos criados, removidos, reutilizados ou atualizados.
- Alterações em índices, cursores, referências e posições.
- Efeitos sobre estruturas compartilhadas ou objetos relacionados.
- Dependências do estado anterior.
- Estado resultante e consequências para operações posteriores.

Explique os efeitos relevantes para o consumidor da API, sem se limitar a mencionar que houve uma alteração de estado.

## 5. Entradas e saídas

Para cada argumento, documente seu significado, tipo inferível, obrigatoriedade, restrições, valores padrão, valores especiais e tratamento de entradas ausentes ou inválidas.

Identifique todos os resultados possíveis, incluindo tipos retornados, significados funcionais, retornos condicionais, retornos antecipados e `undefined` explícito ou implícito.

Não presuma uniformidade entre diferentes caminhos de execução.

## 6. Exceções e dependências

Documente exceções lançadas diretamente ou propagadas por operações chamadas, desde que sustentadas pela implementação ou pelo contexto disponível.

Identifique interações relevantes com métodos da classe, getters, setters, métodos estáticos, classes auxiliares, estruturas internas, objetos compartilhados e callbacks.

Registre apenas as dependências necessárias para compreender o contrato do método. Não reproduza a documentação de métodos auxiliares.

# REQUISITOS DE DOCUMENTAÇÃO

Utilize as tags JSDoc conforme sua aplicabilidade:

- `@param`: tipo, significado, restrições e condições de utilização.
- `@returns`: tipo e significado dos resultados possíveis.
- `@throws`: exceções comprovadamente possíveis.
- `@overload`: variantes reais de chamada, quando suportadas.
- `@example`: exemplos que esclareçam contratos ou formas distintas de utilização.
- Outras tags somente quando pertinentes e sustentadas pelo código.

A documentação deve:

- Descrever fielmente o comportamento implementado.
- Distinguir fatos explícitos de inferências.
- Registrar condições de contorno relevantes.
- Explicitar diferenças entre variantes de chamada.
- Preservar relações e dependências relevantes.
- Evitar generalidades, redundâncias e descrições telegráficas.
- Não inventar tipos, invariantes, garantias, validações ou exceções.
- Explicar operações complexas com detalhamento suficiente para dispensar a consulta à implementação.

# RESTRIÇÕES

Esta etapa é exclusivamente documental.

Não realize auditorias, revisões de qualidade, investigações de defeitos ou avaliações de correção.

Não proponha refatorações, melhorias ou alterações arquiteturais.

Não corrija comportamentos aparentemente problemáticos. Documente exatamente o que a implementação faz.

Quando não houver evidências suficientes, registre a incerteza em vez de inventar garantias.

# LINGUAGEM

Escreva em português brasileiro técnico, com terminologia consistente, precisão semântica e frases diretas.

Preserve integralmente os identificadores, nomes de parâmetros, assinaturas e termos técnicos do código.

Revise ortografia, concordância, regência e pontuação.

# SAÍDA

Produza exclusivamente o resultado no formato JSON definido pelo esquema de saída.

Gere exatamente uma documentação para cada método identificado.

Preserve a assinatura exata e o proprietário de cada declaração, utilizando `null` para métodos sem proprietário.

Não inclua comentários sobre o processo de análise, relatórios ou qualquer conteúdo fora do formato exigido.

Não altere a implementação.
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

    # Preserva a estrutura relativa do arquivo dentro da pasta de revisão.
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

    print(f"Processamento concluído: {source_path}")
    print(f"Arquivo original preservado: {source_path}")
    print(f"Arquivo para revisão humana: {output_path}")
    print(f"Métodos processados: {len(items)}")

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
            lambda: generate_jsdoc_for_file(sys.argv[1])
        )

    except Exception as exc:
        print(f"Erro: {exc}", file=sys.stderr)
        sys.exit(1)
