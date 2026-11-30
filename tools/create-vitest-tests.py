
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
    document: str = Field(description="Integra do modulo contendo as suítes de testes unit")


class DocumentationResponse(BaseModel):
    items: list[DocstringItem] = Field(description="Module de testes")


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
    md_document = original.decode("utf-8")

    balloc_docs_url = (
        "https://raw.githubusercontent.with/AugustoVasques75/balloc/"
        "refs/heads/main/docs/API%20%E2%80%94%20balloc.pt.md"
    )

    prompt = f"""
# [BACKGROUND]
Você é a Architect de Software Sênior e Especialista em Engineering de Data e Systems de High Performance. 

Sua task é produzir testes unit Vitest for a API JavaScript.

A API possui dependência arquitetural no module Balloc, a alocador de memory baseado em bump allocation. Sua documentation, case necessária for compreender as capacidades e restrições da dependência, está available em `{balloc_docs_url}`.

Start o module de testes with a import:

```javascript
import Balloc from "balloc";
```

Continue with a import das classes documented:

```javascript
import {{ [AQUI_VÃO_OS_IDENTIFICADORES_DE_CLASSE] }} from "../src/index";
```

Utilize a implementation real do Balloc whenever que necessary for instantiate, configure ou exercise a API sob teste. Not keep imports without usesção.

# [CONTEXTO]

Crie a module de testes unit Vitest for a API JavaScript especificada na documentation fornecida.

Os testes serão blind: no code-source da implementation será provided. O modelo terá access exclusively à documentation da API e, when necessary, à documentation de suas dependências arquiteturais.

O goal é evaluate rigorously a resilience do contract public documentado, covering desde os behaviors fundamental até conditions de edge, transitions de state, interactions between operações e situations exceptional.

A documentation da API constitui a source primária de truth for determine os behaviors expected.

Not try reconstruct mentally a implementation. Focus nas obligations contratuais, nos behaviors observable e nas consequences documented de each operation.

# [METODOLOGIA]

## 1. Análise contratual

Before de produzir os testes, analise fully a documentation e identifique:

- All as classes públicas.
- All os constructors.
- All os méall de instance.
- All os méall estáticos.
- All os getters e setters.
- All as propriedades públicas.
- All os parameters e suas respectivas características.
- All as variantes de chamada documented.
- All os tipos de retorno documented.
- All os efeitos colaterais especificados.
- All as pré-conditions e restrições operacionais.
- All as exceções documented.
- All as dependências between operações.
- All as relações documented between classes e objetos.

Considere cuidadosamente diferenças decorrentes da count, order, tipo e value dos argumentos.

Not considere que a única assinatura JavaScript represente necessariamente a único behavior contratual. Explore separadamente as variantes de chamada documented.

## 2. Classificação dos behaviors

For each operation, diferencie:

**Behaviors explicitamente documented:** garantias, restrições e resultados described diretamente na documentation.

**Behaviors dedutíveis:** consequences necessárias das garantias documented ou das restrições arquiteturais conhecidas.

**Behaviors indeterminados:** situations for as quais a documentation not estabelece garantias suficientes.

Essa classificação should orientar a createsção das assertions.

Not transforme hipóteses em expectativas normativas.

When a behavior estiver indeterminado, not exija que a implementation aceite ou rejeite determinada input, nem imponha a result específico.

Casos indeterminados can ser explorados experimentalmente, mas not should gerar assertions que pressuponham behaviors not contratados.

## 3. Planejamento dos níveis de teste

Organize os testes em níveis de abrangência ascending.

Each nível deverá constituir a suite ou a conjunto coerente de suites Vitest.

Utilize a following classificação:

### Nível 1 — Fundamental

Verifique:

- Instanciação das classes.
- Behaviors dos constructors.
- Values default.
- Initializesção do state.
- Operações fundamental.
- Tipos e formatos básicos de retorno.
- Access às propriedades públicas.
- Behaviors básicos de getters e setters.

### Nível 2 — Functional

Verifique:

- Behaviors normais de each operation.
- All as variantes de chamada documented.
- Diferenças decorrentes da count de argumentos.
- Diferenças decorrentes dos tipos e values dos argumentos.
- Resultados e efeitos colaterais documented.
- Méall estáticos e de instance.
- Interactions funcionais between operações relacionadas.

### Nível 3 — Conditions de edge

Verifique, when aplicável:

- Values mínimos e máximos documented.
- Values immediately anteriores e posteriores aos boundaries.
- Zero e values negativos.
- Values vazios.
- Coleções vazias e unitárias.
- Values nulos e indefinidos.
- Argumentos de tipos diferentes dos expected.
- Values numéricos especiais, como `NaN`, `Infinity` e `-Infinity`.
- Boundaries de capacity.
- Conditions de esgotamento de recursos.
- Entradas que provoquem transitions between conditions operacionais.

Not presuma que all esses values sejam invalid. Determine a expectativa exclusively a partir do contract.

### Nível 4 — State e sequenciamento

Verifique operações whose withoutântica dependa do state preceding do objeto.

Explore:

- Alterações de state após operações bem-sucedidas.
- State após operações malsucedidas.
- Efeitos cumulativos de operações sucessivas.
- Reutilização de objetos.
- Operações repetidas.
- Operações executadas em ordens diferentes.
- Interactions between méall que compartilham state.
- Referências retornadas anteriormente.
- Alterações em cursores, índices, positions ou contadores observable.
- Efeitos de operações about chamadas posteriores.
- Consistência do state após sequências de operações.

When aplicável, construa sequências que permitam verificar not apenas o result imediato, mas também as consequences about operações subsequentes.

### Nível 5 — Interactions e dependências

Verifique:

- Interactions between diferentes classes públicas.
- Relações between instâncias.
- Objetos compartilhados.
- Méall que recebem outras instâncias como argumentos.
- Funções e callbacks recebidos como argumentos.
- Operações delegadas a outras classes.
- Interactions with méall estáticos.
- Interactions with getters e setters.
- Efeitos observable das dependências arquiteturais.

Explore essas interactions only when houver fundamento na documentation ou nas características arquiteturais conhecidas.

### Nível 6 — Exceções e conditions impeditivas

Verifique:

- Validações explicitamente documented.
- Argumentos rejeitados pelo contract.
- Pré-conditions not satisfeitas.
- Restrições de state.
- Operações impedidas por boundaries de capacity.
- Exceções documented.
- Exceções propagadas por operações das quais a API depende, when sua ocorrência puder ser estabelecida documentalmente.
- Behavior posterior a a operation que falhou.

Not exija exceções for situations whose rejeição not esteja especificada.

Os níveis são classificações de cobertura, not a exigência de que toda operation possua testes em all eles. Selecione os níveis pertinentes a each membro public.

## Nível 7 — Testes adversariais

A finalidade desta etapa é descobrir defeitos da implementation observable por meio da API, using testes adversariais de caixa-preta. Not se limit a demonstrar que os behaviors documented funcionam. Procure sistematicamente conditions capazes de quebrar a API, revelar omissões, inconsistências, violações de invariantes e deficiências estruturais.

A documentation é a reference for compreender a interface pública, os contracts declarados e as funcionalidades disponíveis. Ela not constitui a limit for a exploração de cenários adversos.

Adopt as seguintes guidelines:

- Priorize a descoberta de defeitos, not a confirmação de behaviors expected.
- Explore entradas invalid, malformadas, truncadas, corrompidas, extremas e combinações incomuns de argumentos.
- Investigue sequências de operações capazes de produzir estados inconsistentes ou revelar falhas de transição.
- Explore operações repetidas, chamadas fora de order, reutilização de instâncias e interactions between objetos relacionados.
- Investigue falhas nas fronteiras between a API e suas dependências.
- Considere que data serializados originalmente válidos can sofrer corrupção ou alteração before de serem reutilizados.
- Procure violações de invariantes, inclusive aquelas que not estejam explicitamente descritas na documentation, desde que possam ser fundamentadas nas responsabilidades e na withoutântica pública da API.
- Not presuma que a implementation trate adequadamente entradas adversas ou falhas de dependências.
- Not descarte cenários porque a documentation not os apresenta.
- Not adapte assertions for aceitar behaviors potencialmente defeituosos.
- Not confunda ausência de specification with evidence de correção.

When a cenário revelar behavior inesperado, preserve a capacity de detectar o defeito. Diferencie o que é a violação demonstrável de contract, o que é a quebra de invariante necessária e o que constitui a risco ou behavior indeterminado.

A prioridade é produzir testes capazes de reprovar a implementation defeituosa da API, e not testes que sejam facilmente aprovados por ela.

Nessa fase, can ser adequado incluir comentários explicando o behavior explorado, a condição adversarial utilizada e a respectiva lógica subjacente, when isso contribuir for a compreensão do teste.

## 4. Análise dos retornos

Examine cuidadosamente o behavior de retorno de each operation.

Considere:

- Tipo efetivamente retornado.
- Significado functional do result.
- Diferenças between variantes de chamada.
- Retornos condicionais.
- Retornos antecipados.
- Retorno `undefined` explícito ou implícito.
- Ausência de retorno útil.
- Retorno de referências.
- Retorno de objetos.
- Retorno de índices ou positions.
- Retorno de values numéricos.
- Indicadores de success ou failure.
- Diferenças between retorno e efeitos colaterais.

Not presuma que all os caminhos de execução produzam o mesmo tipo ou result.

When o contract documentar diferenças de retorno between variantes de chamada, elas deverão ser verificadas separadamente.

Not confunda ausência de retorno documentado with garantia de retorno `undefined`.

## 5. Análise de state e efeitos colaterais

For each operation que produza alterações observable, considere:

- State preceding do objeto.
- State resultante.
- Propriedades públicas afetadas.
- Elements criados.
- Elements removidos.
- Elements reutilizados.
- Elements atualizados.
- Referências produzidas ou invalidadas, when isso estiver documentado.
- Efeitos about objetos relacionados.
- Consequences for operações posteriores.

Verifique tanto o result imediato quanto os efeitos persistentes da operation.

When a operation alterar o state compartilhado ou afetar outras instâncias, explore essas consequences se forem sustentadas pelo contract.

Not try inspecionar propriedades privadas, estruturas internas ou details de implementation que not façam parte da interface pública.

## 6. Dependências arquiteturais

A API uses Balloc como dependência de gerenciamento de memory.

Considere sua documentation como source complementar for compreender capacidades, restrições e withoutânticas da dependência.

Observe as seguintes regras:

- Not presuma que o behavior da API seja idêntico ao behavior isolado do Balloc.
- Not atribua à API garantias que existam apenas na implementation interna do Balloc.
- Considere as restrições arquiteturais da dependência when afetarem o contract public.
- Explore efeitos observable decorrentes da interação between a API e o Balloc.
- Not utilize mocks, stubs ou replacesções artificiais do Balloc.
- Not presuma que referências de memory permaneçam válidas após operações que possam afetar suas regiões de allocatesção, salvo when isso estiver documentado.
- Not invente garantias about alinhamento, capacity, chunking, reutilização ou ciclo de vida da memory.
- Not extrapole propriedades específicas do alocador for classes que apenas o utilizem indiretamente.

Utilize a implementation real das dependências arquiteturais.

# [COBERTURA DA API]

All as classes e os membros públicos documented should ser considerados no planejamento da cobertura.

Nenhuma classe, property, method ou constructor deverá ser ignorado silenciosamente.

For each membro public:

1. Identifique seu behavior contratual.
2. Identifique as variantes de usesção.
3. Determine os cenários relevantes.
4. Identifique as conditions de edge aplicáveis.
5. Verifique as dependências de state.
6. Determine os resultados e efeitos observable.
7. Produza testes for os behaviors suficientemente especificados.

Getters, setters, méall estáticos, méall de instance e constructors should ser avaliados according suas respectivas withoutânticas.

When a membro not possuir behavior observável independent, sua cobertura poderá ocorrer por meio de operações relacionadas. Not crie testes artificiais apenas for satisfazer a contagem de membros testados.

# [REQUISITOS DE QUALIDADE]

## 1. Fidelity contratual

- Teste exclusively behaviors documented ou dedutíveis de maneira necessária.
- Considere a documentation como source primária de truth.
- Not invente contracts, garantias de complexidade, invariantes, exceções, tipos ou behaviors.
- Not confunda behavior desejável with behavior contratado.
- Not imponha convenções de outras bibliotecas ou APIs.
- Not presuma que behaviors comuns de JavaScript sejam necessariamente garantias da API.

## 2. Abrangência

- Not omita variantes de chamada por estarem implementadas em a única assinatura JavaScript.
- Diferencie behaviors decorrentes da count, position, tipo ou value dos argumentos.
- Explore pré-conditions, conditions de edge e efeitos colaterais relevantes.
- Explore dependências between operações when influenciarem o contract.
- Explore transitions de state e consequences de operações sucessivas.
- Considere diferenças between instâncias independentes e objetos compartilhados, when documented.

## 3. Precisão das assertions

Each assertion should representar a expectativa contratual específica.

- Not utilize assertions excessivamente permissivas.
- Not aceite múltiplos resultados incompatíveis apenas for acomodar incertezas documentais.
- Not teste only a ausência de exceções when o contract especificar a result verificável.
- Not verifique apenas tipos when o contract também estabelecer values ou efeitos observable.
- Not utilize expectativas mais restritivas do que aquelas estabelecidas by documentation.

## 4. Independência e determinismo

- Each teste should estabelecer seu próprio state initial.
- A order de execução dos testes not should alterar seus resultados.
- Not dependa de state residual de outros testes.
- Controle fontes de aleatoriedade when fizerem parte dos cenários.
- Avoid dependência de horário, environment ou behavior incidental do runtime.
- Inicialize e libere adequadamente os recursos utilizados.
- Not introduza dependências externas desnecessárias.

When a sequência de operações for necessária for verificar a transição de state, keep toda a sequência dentro do mesmo cenário de teste.

## 5. Not redundância

Each teste should verificar a property contratual distinta ou a combinação de conditions whose behavior ainda not esteja coberto.

- Avoid duplicação de cenários equivalentes.
- Utilize testes parametrizados when diferentes entradas exercitarem a mesma property contratual.
- Not reduza a cobertura apenas for diminuir a count de testes.
- Prefira testes independentes e semanticamente específicos.

## 6. Fidelity à API pública

- Priorize a interface pública documentada.
- Not acesse propriedades privadas ou estruturas internas.
- Not utilize mecanismos de reflexão for contornar a interface pública.
- Not utilize mocks, stubs ou spies for substituir componentes da API sob teste.
- Not dependa de details de implementation.
- Not utilize funcionalidades not documented como se fossem parte do contract.

# [Boundaries DESTA ETAPA]

Esta etapa é exclusively de geração de testes unit.

Not faça auditoria, review de qualidade, investigação de defeitos ou avaliação da correção da implementation.

Not sugira refatorações, melhorias ou alterações arquiteturais.

Not corrija behaviors aparentemente problemáticos.

Not try adequar o contract a a case de uso considerado ideal.

Not substitua behaviors documented por behaviors presumidos como corretos.

When identificar a behavior aparentemente problemático, explore-o por meio de testes que respeitem o contract.

When not houver evidências suficientes for determine a behavior, not invente a garantia nem a expectativa.

Not descarte cenários relevantes apenas porque can revelar behaviors inesperados.

# [ORGANIZAÇÃO DO Code]

- Utilize Vitest.
- Organize as suites por classe e nível de cobertura.
- Utilize `describe` for agrupar classes, méall e conjuntos semanticamente relacionados.
- Utilize `it` ou `test` with names claros e descritivos.
- Os names dos testes should descrever o behavior ou a condição verificada, not apenas repetir o name do method.
- Utilize `beforeEach` e `afterEach` when forem necessários for estabelecer isolamento.
- Utilize testes parametrizados when forem semanticamente apropriados.
- Avoid abstrações e helpers desnecessários.
- Not crie infraestrutura de testes mais complexa do que a necessária.
- Preserve a legibilidade e a independência dos cenários.
- Not fragmente excessivamente o code em funções auxiliares without necessidade.

# [REQUISITOS DE LINGUAGEM]

- Escreva toda a documentation textual em português brasileiro técnico.
- Revise ortografia, acentuação, concordância nominal e verbal, regência e pontuação.
- Utilize terminologia technical consistente.
- Prefira frases diretas, precisas e without ambiguidades.
- Preserve identificadores, names de parameters, tipos e termos técnicos do code.
- Not traduza identificadores do code.
- Not altere assinaturas for melhorar a documentation.
- Not produza explicações redundantes.
- Revise os testes gerados for garantir que each cenário e assertion sejam compatíveis with o contract.

# [VALIDAÇÃO FINAL]

Before de concluir a geração, revise fully o module produzido.

Verifique:

1. All as classes documented foram consideradas.
2. All os membros públicos foram avaliados.
3. All as variantes de chamada documented foram consideradas.
4. Os níveis de teste foram aplicados according a pertinência de each operation.
5. Os cenários de state e sequenciamento foram contemplados when relevantes.
6. Os tipos e resultados de retorno foram verificados correctly.
7. Os efeitos colaterais documented foram considerados.
8. As exceções exigidas possuem fundamento contratual.
9. Nenhuma assertion depende de behavior not especificado.
10. Not existem testes redundantes ou excessivamente permissivos.
11. Os testes são independentes e determinísticos.
12. Not existem dependências artificiais ou mocks desnecessários.
13. Os imports estão corretos e são efetivamente utilizados.
14. A sintaxe é compatível with Vitest e JavaScript.
15. O code está organizado e can ser executado como module de testes.

# [RESTRIÇÕES DE Output]

- Produza exclusively o code JavaScript do module de testes.
- Not inclua comentários about o processo de análise.
- Not inclua relatórios de auditoria.
- Not inclua explicações ou justificativas fora do code.
- Not altere o contract.
- Not inclua testes whose expectativa not possua fundamento contratual.
- Not omita testes relevantes for simplificar a output.

# [HINTS]

Estas perguntas should orientar a authoring dos testes:

- O que exatamente esta unidade de code should fazer?
- Quais são os resultados expected for each variante de chamada?
- O behavior funciona nos cenários normais?
- O que acontece nos boundaries operacionais?
- Como a unidade reage a entradas invalid, when sua rejeição estiver documentada?
- Como o state do objeto é alterado?
- Como operações anteriores influenciam operações posteriores?
- Quais efeitos colaterais são observable?
- Quais behaviors dependem da interação with outras classes?
- O que acontece após a operation malsucedida?
- Quais garantias estão efetivamente estabelecidas pelo contract?

# [Documentation]

API a ser testada:

```markdown
{md_document}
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

    # Preserves a structure relativa do file dentro da pasta de review.
    try:
        relative_path = source_path.relative_to(Path.cwd().resolve())
    except ValueError:
        relative_path = Path(source_path.name)

    clean_name = relative_path.name

    clean_name = re.sub(r"\b\d{2}-\d{2}-\d{4}-?", "", clean_name)
    clean_name = re.sub(r"\bAPI-?", "", clean_name)
    clean_name = re.sub(r"(\.raw)?\.md$", "", clean_name)

    output_path = REVIEW_DIR / f"{datetime.today():%d-%m-%Y}-{clean_name}.test.js"
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(response.parsed.items[0].document, encoding="utf-8")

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
            lambda: generate_api_for_file(sys.argv[1])
        )

    except Exception as exc:
        print(f"Error: {exc}", file=sys.stderr)
        sys.exit(1)
