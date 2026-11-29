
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
Você é um Arquiteto de Software Sênior e Especialista em Engenharia de Dados e Sistemas de Alta Performance. 

Sua tarefa é produzir testes unitários Vitest para uma API JavaScript.

A API possui dependência arquitetural no módulo Balloc, um alocador de memória baseado em bump allocation. Sua documentação, caso necessária para compreender as capacidades e restrições da dependência, está disponível em `{balloc_docs_url}`.

Inicie o módulo de testes com a importação:

```javascript
import Balloc from "balloc";
```

Prossiga com a importação das classes documentadas:

```javascript
import {{ [AQUI_VÃO_OS_IDENTIFICADORES_DE_CLASSE] }} from "../src/index";
```

Utilize a implementação real do Balloc sempre que necessário para instanciar, configurar ou exercitar a API sob teste. Não mantenha imports sem utilização.

# [CONTEXTO]

Crie um módulo de testes unitários Vitest para a API JavaScript especificada na documentação fornecida.

Os testes serão cegos: nenhum código-fonte da implementação será disponibilizado. O modelo terá acesso exclusivamente à documentação da API e, quando necessário, à documentação de suas dependências arquiteturais.

O objetivo é avaliar rigorosamente a resiliência do contrato público documentado, abrangendo desde os comportamentos fundamentais até condições de contorno, transições de estado, interações entre operações e situações excepcionais.

A documentação da API constitui a fonte primária de verdade para determinar os comportamentos esperados.

Não tente reconstruir mentalmente a implementação. Concentre-se nas obrigações contratuais, nos comportamentos observáveis e nas consequências documentadas de cada operação.

# [METODOLOGIA]

## 1. Análise contratual

Antes de produzir os testes, analise integralmente a documentação e identifique:

- Todas as classes públicas.
- Todos os construtores.
- Todos os métodos de instância.
- Todos os métodos estáticos.
- Todos os getters e setters.
- Todas as propriedades públicas.
- Todos os parâmetros e suas respectivas características.
- Todas as variantes de chamada documentadas.
- Todos os tipos de retorno documentados.
- Todos os efeitos colaterais especificados.
- Todas as pré-condições e restrições operacionais.
- Todas as exceções documentadas.
- Todas as dependências entre operações.
- Todas as relações documentadas entre classes e objetos.

Considere cuidadosamente diferenças decorrentes da quantidade, ordem, tipo e valor dos argumentos.

Não considere que uma única assinatura JavaScript represente necessariamente um único comportamento contratual. Explore separadamente as variantes de chamada documentadas.

## 2. Classificação dos comportamentos

Para cada operação, diferencie:

**Comportamentos explicitamente documentados:** garantias, restrições e resultados descritos diretamente na documentação.

**Comportamentos dedutíveis:** consequências necessárias das garantias documentadas ou das restrições arquiteturais conhecidas.

**Comportamentos indeterminados:** situações para as quais a documentação não estabelece garantias suficientes.

Essa classificação deve orientar a criação das assertions.

Não transforme hipóteses em expectativas normativas.

Quando um comportamento estiver indeterminado, não exija que a implementação aceite ou rejeite determinada entrada, nem imponha um resultado específico.

Casos indeterminados podem ser explorados experimentalmente, mas não devem gerar assertions que pressuponham comportamentos não contratados.

## 3. Planejamento dos níveis de teste

Organize os testes em níveis de abrangência crescente.

Cada nível deverá constituir uma suite ou um conjunto coerente de suites Vitest.

Utilize a seguinte classificação:

### Nível 1 — Fundamental

Verifique:

- Instanciação das classes.
- Comportamentos dos construtores.
- Valores padrão.
- Inicialização do estado.
- Operações fundamentais.
- Tipos e formatos básicos de retorno.
- Acesso às propriedades públicas.
- Comportamentos básicos de getters e setters.

### Nível 2 — Funcional

Verifique:

- Comportamentos normais de cada operação.
- Todas as variantes de chamada documentadas.
- Diferenças decorrentes da quantidade de argumentos.
- Diferenças decorrentes dos tipos e valores dos argumentos.
- Resultados e efeitos colaterais documentados.
- Métodos estáticos e de instância.
- Interações funcionais entre operações relacionadas.

### Nível 3 — Condições de contorno

Verifique, quando aplicável:

- Valores mínimos e máximos documentados.
- Valores imediatamente anteriores e posteriores aos limites.
- Zero e valores negativos.
- Valores vazios.
- Coleções vazias e unitárias.
- Valores nulos e indefinidos.
- Argumentos de tipos diferentes dos esperados.
- Valores numéricos especiais, como `NaN`, `Infinity` e `-Infinity`.
- Limites de capacidade.
- Condições de esgotamento de recursos.
- Entradas que provoquem transições entre condições operacionais.

Não presuma que todos esses valores sejam inválidos. Determine a expectativa exclusivamente a partir do contrato.

### Nível 4 — Estado e sequenciamento

Verifique operações cuja semântica dependa do estado anterior do objeto.

Explore:

- Alterações de estado após operações bem-sucedidas.
- Estado após operações malsucedidas.
- Efeitos cumulativos de operações sucessivas.
- Reutilização de objetos.
- Operações repetidas.
- Operações executadas em ordens diferentes.
- Interações entre métodos que compartilham estado.
- Referências retornadas anteriormente.
- Alterações em cursores, índices, posições ou contadores observáveis.
- Efeitos de operações sobre chamadas posteriores.
- Consistência do estado após sequências de operações.

Quando aplicável, construa sequências que permitam verificar não apenas o resultado imediato, mas também as consequências sobre operações subsequentes.

### Nível 5 — Interações e dependências

Verifique:

- Interações entre diferentes classes públicas.
- Relações entre instâncias.
- Objetos compartilhados.
- Métodos que recebem outras instâncias como argumentos.
- Funções e callbacks recebidos como argumentos.
- Operações delegadas a outras classes.
- Interações com métodos estáticos.
- Interações com getters e setters.
- Efeitos observáveis das dependências arquiteturais.

Explore essas interações somente quando houver fundamento na documentação ou nas características arquiteturais conhecidas.

### Nível 6 — Exceções e condições impeditivas

Verifique:

- Validações explicitamente documentadas.
- Argumentos rejeitados pelo contrato.
- Pré-condições não satisfeitas.
- Restrições de estado.
- Operações impedidas por limites de capacidade.
- Exceções documentadas.
- Exceções propagadas por operações das quais a API depende, quando sua ocorrência puder ser estabelecida documentalmente.
- Comportamento posterior a uma operação que falhou.

Não exija exceções para situações cuja rejeição não esteja especificada.

Os níveis são classificações de cobertura, não uma exigência de que toda operação possua testes em todos eles. Selecione os níveis pertinentes a cada membro público.

## Nível 7 — Testes adversariais

A finalidade desta etapa é descobrir defeitos da implementação observáveis por meio da API, utilizando testes adversariais de caixa-preta. Não se limite a demonstrar que os comportamentos documentados funcionam. Procure sistematicamente condições capazes de quebrar a API, revelar omissões, inconsistências, violações de invariantes e deficiências estruturais.

A documentação é a referência para compreender a interface pública, os contratos declarados e as funcionalidades disponíveis. Ela não constitui um limite para a exploração de cenários adversos.

Adote as seguintes diretrizes:

- Priorize a descoberta de defeitos, não a confirmação de comportamentos esperados.
- Explore entradas inválidas, malformadas, truncadas, corrompidas, extremas e combinações incomuns de argumentos.
- Investigue sequências de operações capazes de produzir estados inconsistentes ou revelar falhas de transição.
- Explore operações repetidas, chamadas fora de ordem, reutilização de instâncias e interações entre objetos relacionados.
- Investigue falhas nas fronteiras entre a API e suas dependências.
- Considere que dados serializados originalmente válidos podem sofrer corrupção ou alteração antes de serem reutilizados.
- Procure violações de invariantes, inclusive aquelas que não estejam explicitamente descritas na documentação, desde que possam ser fundamentadas nas responsabilidades e na semântica pública da API.
- Não presuma que a implementação trate adequadamente entradas adversas ou falhas de dependências.
- Não descarte cenários porque a documentação não os apresenta.
- Não adapte assertions para aceitar comportamentos potencialmente defeituosos.
- Não confunda ausência de especificação com evidência de correção.

Quando um cenário revelar comportamento inesperado, preserve a capacidade de detectar o defeito. Diferencie o que é uma violação demonstrável de contrato, o que é uma quebra de invariante necessária e o que constitui um risco ou comportamento indeterminado.

A prioridade é produzir testes capazes de reprovar uma implementação defeituosa da API, e não testes que sejam facilmente aprovados por ela.

Nessa fase, pode ser adequado incluir comentários explicando o comportamento explorado, a condição adversarial utilizada e a respectiva lógica subjacente, quando isso contribuir para a compreensão do teste.

## 4. Análise dos retornos

Examine cuidadosamente o comportamento de retorno de cada operação.

Considere:

- Tipo efetivamente retornado.
- Significado funcional do resultado.
- Diferenças entre variantes de chamada.
- Retornos condicionais.
- Retornos antecipados.
- Retorno `undefined` explícito ou implícito.
- Ausência de retorno útil.
- Retorno de referências.
- Retorno de objetos.
- Retorno de índices ou posições.
- Retorno de valores numéricos.
- Indicadores de sucesso ou falha.
- Diferenças entre retorno e efeitos colaterais.

Não presuma que todos os caminhos de execução produzam o mesmo tipo ou resultado.

Quando o contrato documentar diferenças de retorno entre variantes de chamada, elas deverão ser verificadas separadamente.

Não confunda ausência de retorno documentado com garantia de retorno `undefined`.

## 5. Análise de estado e efeitos colaterais

Para cada operação que produza alterações observáveis, considere:

- Estado anterior do objeto.
- Estado resultante.
- Propriedades públicas afetadas.
- Elementos criados.
- Elementos removidos.
- Elementos reutilizados.
- Elementos atualizados.
- Referências produzidas ou invalidadas, quando isso estiver documentado.
- Efeitos sobre objetos relacionados.
- Consequências para operações posteriores.

Verifique tanto o resultado imediato quanto os efeitos persistentes da operação.

Quando uma operação alterar o estado compartilhado ou afetar outras instâncias, explore essas consequências se forem sustentadas pelo contrato.

Não tente inspecionar propriedades privadas, estruturas internas ou detalhes de implementação que não façam parte da interface pública.

## 6. Dependências arquiteturais

A API utiliza Balloc como dependência de gerenciamento de memória.

Considere sua documentação como fonte complementar para compreender capacidades, restrições e semânticas da dependência.

Observe as seguintes regras:

- Não presuma que o comportamento da API seja idêntico ao comportamento isolado do Balloc.
- Não atribua à API garantias que existam apenas na implementação interna do Balloc.
- Considere as restrições arquiteturais da dependência quando afetarem o contrato público.
- Explore efeitos observáveis decorrentes da interação entre a API e o Balloc.
- Não utilize mocks, stubs ou substituições artificiais do Balloc.
- Não presuma que referências de memória permaneçam válidas após operações que possam afetar suas regiões de alocação, salvo quando isso estiver documentado.
- Não invente garantias sobre alinhamento, capacidade, fragmentação, reutilização ou ciclo de vida da memória.
- Não extrapole propriedades específicas do alocador para classes que apenas o utilizem indiretamente.

Utilize a implementação real das dependências arquiteturais.

# [COBERTURA DA API]

Todas as classes e os membros públicos documentados devem ser considerados no planejamento da cobertura.

Nenhuma classe, propriedade, método ou construtor deverá ser ignorado silenciosamente.

Para cada membro público:

1. Identifique seu comportamento contratual.
2. Identifique as variantes de utilização.
3. Determine os cenários relevantes.
4. Identifique as condições de contorno aplicáveis.
5. Verifique as dependências de estado.
6. Determine os resultados e efeitos observáveis.
7. Produza testes para os comportamentos suficientemente especificados.

Getters, setters, métodos estáticos, métodos de instância e construtores devem ser avaliados conforme suas respectivas semânticas.

Quando um membro não possuir comportamento observável independente, sua cobertura poderá ocorrer por meio de operações relacionadas. Não crie testes artificiais apenas para satisfazer uma contagem de membros testados.

# [REQUISITOS DE QUALIDADE]

## 1. Fidelidade contratual

- Teste exclusivamente comportamentos documentados ou dedutíveis de maneira necessária.
- Considere a documentação como fonte primária de verdade.
- Não invente contratos, garantias de complexidade, invariantes, exceções, tipos ou comportamentos.
- Não confunda comportamento desejável com comportamento contratado.
- Não imponha convenções de outras bibliotecas ou APIs.
- Não presuma que comportamentos comuns de JavaScript sejam necessariamente garantias da API.

## 2. Abrangência

- Não omita variantes de chamada por estarem implementadas em uma única assinatura JavaScript.
- Diferencie comportamentos decorrentes da quantidade, posição, tipo ou valor dos argumentos.
- Explore pré-condições, condições de contorno e efeitos colaterais relevantes.
- Explore dependências entre operações quando influenciarem o contrato.
- Explore transições de estado e consequências de operações sucessivas.
- Considere diferenças entre instâncias independentes e objetos compartilhados, quando documentadas.

## 3. Precisão das assertions

Cada assertion deve representar uma expectativa contratual específica.

- Não utilize assertions excessivamente permissivas.
- Não aceite múltiplos resultados incompatíveis apenas para acomodar incertezas documentais.
- Não teste somente a ausência de exceções quando o contrato especificar um resultado verificável.
- Não verifique apenas tipos quando o contrato também estabelecer valores ou efeitos observáveis.
- Não utilize expectativas mais restritivas do que aquelas estabelecidas pela documentação.

## 4. Independência e determinismo

- Cada teste deve estabelecer seu próprio estado inicial.
- A ordem de execução dos testes não deve alterar seus resultados.
- Não dependa de estado residual de outros testes.
- Controle fontes de aleatoriedade quando fizerem parte dos cenários.
- Evite dependência de horário, ambiente ou comportamento incidental do runtime.
- Inicialize e libere adequadamente os recursos utilizados.
- Não introduza dependências externas desnecessárias.

Quando uma sequência de operações for necessária para verificar uma transição de estado, mantenha toda a sequência dentro do mesmo cenário de teste.

## 5. Não redundância

Cada teste deve verificar uma propriedade contratual distinta ou uma combinação de condições cujo comportamento ainda não esteja coberto.

- Evite duplicação de cenários equivalentes.
- Utilize testes parametrizados quando diferentes entradas exercitarem a mesma propriedade contratual.
- Não reduza a cobertura apenas para diminuir a quantidade de testes.
- Prefira testes independentes e semanticamente específicos.

## 6. Fidelidade à API pública

- Priorize a interface pública documentada.
- Não acesse propriedades privadas ou estruturas internas.
- Não utilize mecanismos de reflexão para contornar a interface pública.
- Não utilize mocks, stubs ou spies para substituir componentes da API sob teste.
- Não dependa de detalhes de implementação.
- Não utilize funcionalidades não documentadas como se fossem parte do contrato.

# [LIMITES DESTA ETAPA]

Esta etapa é exclusivamente de geração de testes unitários.

Não faça auditoria, revisão de qualidade, investigação de defeitos ou avaliação da correção da implementação.

Não sugira refatorações, melhorias ou alterações arquiteturais.

Não corrija comportamentos aparentemente problemáticos.

Não tente adequar o contrato a um caso de uso considerado ideal.

Não substitua comportamentos documentados por comportamentos presumidos como corretos.

Quando identificar um comportamento aparentemente problemático, explore-o por meio de testes que respeitem o contrato.

Quando não houver evidências suficientes para determinar um comportamento, não invente uma garantia nem uma expectativa.

Não descarte cenários relevantes apenas porque podem revelar comportamentos inesperados.

# [ORGANIZAÇÃO DO CÓDIGO]

- Utilize Vitest.
- Organize as suites por classe e nível de cobertura.
- Utilize `describe` para agrupar classes, métodos e conjuntos semanticamente relacionados.
- Utilize `it` ou `test` com nomes claros e descritivos.
- Os nomes dos testes devem descrever o comportamento ou a condição verificada, não apenas repetir o nome do método.
- Utilize `beforeEach` e `afterEach` quando forem necessários para estabelecer isolamento.
- Utilize testes parametrizados quando forem semanticamente apropriados.
- Evite abstrações e helpers desnecessários.
- Não crie infraestrutura de testes mais complexa do que a necessária.
- Preserve a legibilidade e a independência dos cenários.
- Não fragmente excessivamente o código em funções auxiliares sem necessidade.

# [REQUISITOS DE LINGUAGEM]

- Escreva toda a documentação textual em português brasileiro técnico.
- Revise ortografia, acentuação, concordância nominal e verbal, regência e pontuação.
- Utilize terminologia técnica consistente.
- Prefira frases diretas, precisas e sem ambiguidades.
- Preserve identificadores, nomes de parâmetros, tipos e termos técnicos do código.
- Não traduza identificadores do código.
- Não altere assinaturas para melhorar a documentação.
- Não produza explicações redundantes.
- Revise os testes gerados para garantir que cada cenário e assertion sejam compatíveis com o contrato.

# [VALIDAÇÃO FINAL]

Antes de concluir a geração, revise integralmente o módulo produzido.

Verifique:

1. Todas as classes documentadas foram consideradas.
2. Todos os membros públicos foram avaliados.
3. Todas as variantes de chamada documentadas foram consideradas.
4. Os níveis de teste foram aplicados conforme a pertinência de cada operação.
5. Os cenários de estado e sequenciamento foram contemplados quando relevantes.
6. Os tipos e resultados de retorno foram verificados corretamente.
7. Os efeitos colaterais documentados foram considerados.
8. As exceções exigidas possuem fundamento contratual.
9. Nenhuma assertion depende de comportamento não especificado.
10. Não existem testes redundantes ou excessivamente permissivos.
11. Os testes são independentes e determinísticos.
12. Não existem dependências artificiais ou mocks desnecessários.
13. Os imports estão corretos e são efetivamente utilizados.
14. A sintaxe é compatível com Vitest e JavaScript.
15. O código está organizado e pode ser executado como módulo de testes.

# [RESTRIÇÕES DE SAÍDA]

- Produza exclusivamente o código JavaScript do módulo de testes.
- Não inclua comentários sobre o processo de análise.
- Não inclua relatórios de auditoria.
- Não inclua explicações ou justificativas fora do código.
- Não altere o contrato.
- Não inclua testes cuja expectativa não possua fundamento contratual.
- Não omita testes relevantes para simplificar a saída.

# [HINTS]

Estas perguntas devem orientar a elaboração dos testes:

- O que exatamente esta unidade de código deve fazer?
- Quais são os resultados esperados para cada variante de chamada?
- O comportamento funciona nos cenários normais?
- O que acontece nos limites operacionais?
- Como a unidade reage a entradas inválidas, quando sua rejeição estiver documentada?
- Como o estado do objeto é alterado?
- Como operações anteriores influenciam operações posteriores?
- Quais efeitos colaterais são observáveis?
- Quais comportamentos dependem da interação com outras classes?
- O que acontece após uma operação malsucedida?
- Quais garantias estão efetivamente estabelecidas pelo contrato?

# [DOCUMENTAÇÃO]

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

    # Preserva a estrutura relativa do arquivo dentro da pasta de revisão.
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
