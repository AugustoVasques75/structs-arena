
from datetime import datetime
import os
import json
import random
import sys
import textwrap
from pathlib import Path
import time

from google import genai
from google.genai import types
from pydantic import BaseModel, Field


REVIEW_DIR = Path("revisao_documentacao")


class DocstringItem(BaseModel):
    document: str = Field(description="Integra do modulo contendo as suítes de testes unitários")


class DocumentationResponse(BaseModel):
    items: list[DocstringItem] = Field(description="Módulo de testes")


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
    md_document = original.decode("utf-8")

    balloc_docs_url = (
        "https://raw.githubusercontent.com/AugustoVasques75/balloc/"
        "refs/heads/main/docs/API%20%E2%80%94%20balloc.pt.md"
    )

    prompt = f"""
# [BACKGROUND]

Serão produzidos de testes unitários contra a API Javascript.

A API a ser testada tem dependência externa no módulo Balloc.
Balloc é um alocador de memória em Javascript baseado em bump allocation cujo a documentação caso seja necessária pode ser encontrada em `{balloc_docs_url}`.

Inicie o módulo de testes com a importação de  `import Balloc from "balloc";` 
Prossiga com a importação das classe documentadas `import {{ [AQUI_VÃO_OS_IDENTIFICADORES_DE_CLASSE] }} from "../src/index";`.



# [CONTEXTO]
Crie um módulo de testes unitários Jest contra a API JavaScript fornecida.

Serão testes cegos e portanto nenhum código fonte será apresentado ao modelo.

O objetivo é testar a relisiencia do contrato documentado na API desde os casos triviais até os casos limite.


# [METODOLOGIA]


O modelo analisa toda a API e traçará um plano de testes separados por níveis

Cada nivel será consolidado numa suite de testes.

Todas as classes especificadas na API assim como os seus métodos, propriedades e construtores publicos serão testados.

As suites assim como os testes terão nomes claros de bem descritivos daqui que se propõe.

Não seja leniente ou compassivo com a documentação, se encontrar alguma inconsiustência a explore.

Teste os caminhos relevantes percorridos pelos métodos.

Considere que as implementações possam apresentar vulnerabilidade em:

- Condições de entrada.
- Ramificações condicionais.
- Estruturas de repetição.
- Critérios de seleção e término.
- Chamadas condicionais a outros métodos.
- Retornos antecipados.
- Tratamento de valores especiais.
- Caminhos de sucesso e condições que impedem a operação.
- Diferenças de comportamento decorrentes do estado anterior do objeto.


Explore:

- Propriedades e estruturas internas consultadas.
- Propriedades e estruturas internas modificadas.
- Elementos criados, removidos, reutilizados ou atualizados.
- Alterações em cursores, índices, referências ou posições.
- Efeitos sobre estruturas compartilhadas ou instâncias relacionadas, quando sustentados pelo código.
- Dependências do estado anterior do objeto.
- Estado resultante após a execução.

Quando aplicável, explique como a operação afeta a utilização posterior de outros métodos.


Fique atento a:

- Tipo efetivamente retornado.
- Significado funcional do resultado.
- Diferenças de retorno entre overloads.
- Retornos antecipados.
- Retornos condicionais.
- Retorno `undefined` explícito ou implícito.
- Ausência de retorno útil.
- Retorno de referências, objetos, índices, valores ou indicadores de sucesso.

Não presuma que todos os caminhos produzem o mesmo tipo ou resultado.

Explore erros que podem ser lançados pelo próprio método ou por operações chamadas por ele, desde que sua ocorrência seja sustentada pelo contrato arquitetural disponível.

Considere:

- Validações explícitas.
- Condições que provocam lançamento de exceções.
- Exceções propagadas por métodos chamados.
- Restrições de estado que impedem a operação.
- Comportamento diante de entradas não reconhecidas.


Explore como o método utiliza:

- Outros métodos da classe.
- Métodos estáticos.
- Getters e setters.
- Estruturas de dados internas.
- Classes auxiliares.
- Abstrações de memória.
- Objetos compartilhados.
- Funções ou callbacks recebidos como argumentos.

Considere as responsabilidades delegadas e os efeitos dessas interações para compreender o comportamento completo do método.

# [REQUISITOS DE QUALIDADE]

- Teste o comportamento efetivamente documentado. O contrato é a fonte da verdade.
- Não omita variantes de chamada por estarem implementadas em uma única assinatura JavaScript.
- Diferencie comportamentos que dependam da quantidade, posição, tipo ou valor dos argumentos.
- Explore pré-condições, condições de contorno e efeitos colaterais relevantes.
- Explore dependências entre operações quando elas influenciarem o contrato.
- Explore comportamento público independente de  detalhes puramente internos.
- Não invente contratos, garantias de complexidade, invariantes, exceções, tipos ou comportamentos.

# [LIMITES DESTA ETAPA]

Esta etapa é exclusivamente de testes.

Não faça auditoria, revisão de qualidade, investigação de defeitos ou avaliação de correção do contrato.

Não sugira refatorações, melhorias ou alterações arquiteturais.

Não corrija comportamentos aparentemente problemáticos.

Não tente adequar o contrato a um caso de uso considerado ideal.

Não substitua o comportamento observado por um comportamento presumido como correto.

Quando identificar um comportamento aparentemente problemático, explore-o.
Quando não houver evidências suficientes para determinar um comportamento, não invente uma garantia. Explore-o.

A revisão da implementação e a decisão sobre o contrato e o código serão realizadas em uma etapa posterior.

# [REQUISITOS DE LINGUAGEM]

- Escreva toda a documentação em português brasileiro técnico.
- Revise ortografia, acentuação, concordância nominal e verbal, regência e pontuação.
- Utilize terminologia técnica consistente.
- Prefira frases diretas, precisas e sem ambiguidades.
- Preserve identificadores, nomes de parâmetros, tipos e termos técnicos do código.
- Evite redundâncias, generalidades e explicações que apenas repitam o nome do método.
- Não traduza identificadores do código nem altere assinaturas para melhorar a documentação.
- Revise os testes unitários gerados para garantir que cada csaso seja compatível com o contrato.

# [RESTRIÇÕES DE SAÍDA]

- Não inclua comentários sobre o processo de análise, justificativas, relatórios de auditoria ou texto fora desse formato.
- Não altere o contrato.

# [HINTS]
Essas são algumas perguntas que a suite de testes devem responder:
O que exatamente esta unidade de código deve fazer?
O código produz o resultado correto no happy path?
Como o código se comporta diante de entradas inválidas ou cenários de exceção?


# [DOCUMENTAÇÃO]
API a ser testada:

```markdown
{md_document}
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

    # Preserva a estrutura relativa do arquivo dentro da pasta de revisão.
    try:
        relative_path = source_path.relative_to(Path.cwd().resolve())
    except ValueError:
        relative_path = Path(source_path.name)

    output_path = REVIEW_DIR / f"{datetime.today():%d-%m-%Y}-{relative_path.name}.test.js"
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(response.parsed.items[0].document, encoding="utf-8")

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
            lambda: generate_api_for_file(sys.argv[1])
        )

    except Exception as exc:
        print(f"Erro: {exc}", file=sys.stderr)
        sys.exit(1)
