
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
    document: str = Field(description="Integra do document Rationale no formato markdown.")


class DocumentationResponse(BaseModel):
    items: list[DocstringItem] = Field(description="Documentation Rationale")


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


    prompt = f"""
Você é a Architect de Software Sênior e Especialista em Engineering de Data e Systems de High Performance. 
Sua task é prepare a Document de Rationale Technical formal, completo e tecnicamente rigorous for a module de software em JavaScript, with based exclusively na specification da API Structured fornecida abaixo.

## Guidelines de Authoring:
1. **Rigor Técnico e Profissional**: Adopt a approach analytical, objective e mature. Avoid generalities; explain o porquê das decisions arquiteturais e os trade-offs involved.
2. **Structure Required do Document**:
   - Resumo Executivo e Arquitetura de Alto Nível
   - Fundamentação e Decisions de Design (Trade-offs)
   - Compliant, Invariantes e Garantias Operacionais
   - Conclusion Technical
3. **Fidelity à Specification**: Utilize estritamente os details, names de méall, classes, parameters, complexities e behaviors described na API de input. Not invente behaviors que not estejam explicitamente documented.

---

### Specification da API do Module (Input):
{api_raw}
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

    output_path = REVIEW_DIR / f"{datetime.today():%d-%m-%Y}-{clean_name}.rationale.md"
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
