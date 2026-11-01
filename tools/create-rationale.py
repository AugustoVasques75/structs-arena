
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
    document: str = Field(description="Integra do documento Rationale no formato markdown.")


class DocumentationResponse(BaseModel):
    items: list[DocstringItem] = Field(description="Documentação Rationale")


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
    api_raw = original.decode("utf-8")

    balloc_docs_url = (
        "https://raw.githubusercontent.com/AugustoVasques75/balloc/"
        "refs/heads/main/docs/API%20%E2%80%94%20balloc.pt.md"
    )


    prompt = f"""
Você é um Arquiteto de Software Sênior e Especialista em Engenharia de Dados e Sistemas de Alta Performance. 
Sua tarefa é elaborar um Documento de Defesa Técnica formal, completo e tecnicamente rigoroso para um módulo de software em JavaScript, com base exclusivamente na especificação da API Estruturada fornecida abaixo.

## Diretrizes de Elaboração:
1. **Rigor Técnico e Profissional**: Adote uma postura analítica, objetiva e madura. Evite generalidades; explique o porquê das decisões arquiteturais e os trade-offs envolvidos.
2. **Estrutura Obrigatória do Documento**:
   - Resumo Executivo e Arquitetura de Alto Nível
   - Fundamentação e Decisões de Design (Trade-offs)
   - Conformidade, Invariantes e Garantias Operacionais
   - Conclusão Técnica
3. **Fidelidade à Especificação**: Utilize estritamente os detalhes, nomes de métodos, classes, parâmetros, complexidades e comportamentos descritos na API de entrada. Não invente comportamentos que não estejam explicitamente documentados.

---

### Especificação da API do Módulo (Entrada):
{api_raw}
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

    output_path = REVIEW_DIR / f"{datetime.today():%d-%m-%Y}-{clean_name}.rationale.md"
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
