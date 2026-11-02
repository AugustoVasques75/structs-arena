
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
# [BACKGROUND]
Você é um Arquiteto de Software Sênior e Especialista em Engenharia de Dados e Sistemas de Alta Performance. 

Sua tarefa é documentar o código JavaScript fornecido usando JSDoc.

Documentação arquitetural de referência:

{balloc_docs_url}

Considere a documentação arquitetural como contexto para compreender as abstrações de memória, as responsabilidades das classes, as relações entre componentes e as decisões arquiteturais do módulo.

Não presuma que o conteúdo da URL foi consultado. Utilize informações arquiteturais somente quando estiverem efetivamente disponíveis no contexto fornecido. Na ausência dessas informações, baseie-se no código-fonte e não invente detalhes da arquitetura.

# [CONTEXTO]
Analise o módulo JavaScript fornecido e documente cada método encontrado.
Quando não houver evidência suficiente, registre a incerteza.

O objetivo é produzir documentação tecnicamente precisa, capaz de representar as formas de utilização dos métodos, seus contratos de chamada, seus comportamentos e seus efeitos sobre o estado do sistema.

Para cada método:

- Crie uma JSDoc quando não existir documentação.
- Atualize a JSDoc existente quando estiver incorreta, incompleta, desatualizada ou inconsistente com o comportamento atual do código.
- Preserve a documentação existente quando ela estiver correta e suficientemente completa.
- Não altere a implementação, os identificadores, os parâmetros ou qualquer outra parte do código-fonte.
- Considere o método dentro do contexto de sua classe e das abstrações com as quais interage, sem analisar isoladamente trechos que dependam de outros componentes.

Seja detalhista e redija a documentação em tom didático, mantendo rigor técnico e precisão terminológica. Explique o funcionamento das operações de maneira progressiva, apresentando as relações entre condições, decisões internas, alterações de estado e consequências observáveis.

Não se limite a resumir a finalidade dos métodos. Quando uma operação envolver múltiplas etapas, condições especiais ou interação entre diferentes estados, desenvolva a explicação suficientemente para tornar seu funcionamento compreensível sem consultar a implementação.

Preserve as distinções semânticas identificadas nas análises anteriores. Não omita condições, exceções, relações ou consequências em nome da concisão.

Evite tanto descrições telegráficas quanto explicações redundantes. A prioridade é a compreensão fiel do comportamento e das propriedades estruturais da implementação.


# [METODOLOGIA DE ANÁLISE]

Antes de documentar cada método, reconstrua seu contrato e seu comportamento a partir do código-fonte e do contexto arquitetural disponível.

## 1. Identificação da responsabilidade e da intenção operacional

Identifique:

- Qual responsabilidade o método desempenha dentro da classe ou do módulo.
- Qual operação disponibiliza ao consumidor da API.
- Qual problema ou necessidade operacional a operação atende.
- Como sua responsabilidade se relaciona com as demais operações da classe.
- Quais abstrações e estruturas de dados participam de sua execução.
- Quais decisões de implementação são relevantes para compreender sua utilização.

Procure compreender a intenção do autor a partir dos nomes, da estrutura do código, das relações entre métodos, das estruturas manipuladas e do contexto arquitetural disponível.

Não confunda a intenção inferível com fatos comprovados. Quando não for possível determinar uma intenção com segurança, documente o comportamento observável sem atribuir ao autor objetivos não demonstrados.

## 2. Reconstrução das formas de chamada

Identifique todas as formas de invocação aceitas pelo método.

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

Não reproduza a documentação de métodos auxiliares. Registre apenas as interações necessárias para explicar o contrato do método analisado.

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

Utilize `@overload` quando o formato de documentação e o contrato de saída desta etapa oferecerem suporte a essa representação. Caso contrário, represente as variantes com `@param`, `@example` e descrições explicitamente diferenciadas, sem perder a distinção entre os contratos.

Não utilize `@overload` mecanicamente. Sua aplicação deve corresponder a variantes reais de invocação, e não apenas a diferentes caminhos internos do mesmo contrato.

A documentação deve permitir que cada variante seja posteriormente identificada como um caminho de teste independente.

# [REQUISITOS DE QUALIDADE]

- Descreva o comportamento efetivamente implementado.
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

# [USO DAS TAGS JSDOC]

Utilize as tags de acordo com sua aplicabilidade.

- `@param`: documente cada parâmetro com seu tipo inferível e uma descrição específica de sua função. Registre restrições, valores especiais, valores padrão e condições relevantes.
- `@returns`: documente o tipo e o significado do resultado quando o método produzir um valor útil. Diferencie resultados condicionais e variantes de chamada quando necessário.
- `@throws`: documente exceções cuja ocorrência seja sustentada pela implementação ou pelo contexto disponível.
- `@overload`: utilize quando houver variantes reais de chamada e o formato de documentação permitir representar suas assinaturas separadamente.
- `@example`: inclua exemplos que esclareçam formas distintas de utilização, especialmente overloads, argumentos condicionais e contratos não evidentes.
- `@private`, `@protected`, `@deprecated`, `@template`, `@callback` e outras tags: utilize somente quando forem pertinentes e sustentadas pelo código ou pelo contexto.

Não adicione tags mecanicamente. A presença de cada tag deve melhorar a compreensão do contrato.

Quando houver overloads, não permita que a documentação de uma variante seja interpretada como se representasse todas as demais.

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
- Produza apenas as documentações correspondentes aos métodos analisados.
- Preserve todos os requisitos estruturais do contrato de saída, inclusive os campos necessários para identificar método, classe ou contexto de declaração.

# [HINTS]
Essas são algumas perguntas que o leitor do JSDoc espera ter respondidas:
O que esse método faz?
Quais são os parâmetros esperados, seus tipos e se são opcionais?
O que essa função retorna?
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
        model="gemini-3.8-flash",
        contents=prompt,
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
