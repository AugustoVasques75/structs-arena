import os
import json
import sys
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

# Definição do esquema estruturado de saída.
class DocstringItem(BaseModel):
    signature: str = Field(description="Assinatura exata da função ou método.")
    parent: str | None = Field(description="Classe ou objeto proprietário; null para entidades de nível superior.")
    jsdoc: str = Field(description="Docstring JSDoc completa, incluindo /** e */.")

class DocumentationResponse(BaseModel):
    items: list[DocstringItem] = Field(description="Lista de métodos processados e documentados.")

def generate_jsdoc_for_file(file_path: str):
    print("LLM_API_KEY disponível:", bool(os.environ.get("LLM_API_KEY")))
    
    api_key = os.environ.get("LLM_API_KEY")
    if not api_key:
        raise RuntimeError("Variável de ambiente LLM_API_KEY não configurada.")

    client = genai.Client(api_key=api_key)

    if not os.path.exists(file_path):
        print(f"Arquivo não encontrado: {file_path}")
        return

    with open(file_path, "r", encoding="utf-8") as f:
        js_code = f.read()

    balloc_docs_url = (
        "https://raw.githubusercontent.com/AugustoVasques75/balloc/"
        "refs/heads/main/docs/API%20%E2%80%94%20balloc.pt.md"
    )

    prompt = f"""
    [BACKGROUND]
    Documente o código JavaScript fornecido usando JSDoc.

    Documentação arquitetural de referência:
    {balloc_docs_url}
    
    Considere essa documentação como contexto para compreender as abstrações
    de memória e as decisões arquiteturais do módulo.

    Não presuma que o conteúdo da URL foi consultado. Use apenas informações
    que estejam disponíveis no contexto fornecido e no código-fonte.

    [CONTEXT]
    Analise o seguinte módulo em JavaScript. Para cada  método encontrado aqules que não possua uma JSDoc adequada crie uma documentação JSDoc, e para aqueles métodos cujo a JSDoc possuam inconsistências atualize a JSDoc, em abos os casos a JSDoc deve ser clara e concisa seguindo as boas práticas da linguagem (incluindo @param, @returns, @throws,... quando aplicável).

    Requisitos de linguagem:
    - Escreva toda a documentação em português brasileiro técnico.
    - Revise ortografia, acentuação, concordância nominal e verbal, regência e pontuação.
    - Use terminologia técnica consistente.
    - Prefira frases diretas, claras e concisas.
    - Evite redundâncias e explicações que apenas repitam o nome do método.
    - Preserve identificadores, nomes de parâmetros, tipos e termos técnicos do código.
    - Faça uma revisão linguística antes de retornar o resultado.

    Código-fonte:
    ```javascript
    {js_code}
    ```
    """

    response = client.models.generate_content(
        model="gemini-3.8-flash",
        contents=prompt,
        config=types.GenerateContentConfig(
            temperature=0.1,  # Baixa temperatura para respostas determinísticas
            response_mime_type="application/json",
            response_schema=DocumentationResponse,
            thinking_config=types.ThinkingConfig(thinking_level="low"),
        ),
    )

    # O resultado já virá estritamente formatado no JSON estruturado definido acima
    result_data = json.loads(response.text)
    print(f"Processamento concluído para: {file_path}\n")
    for item in result_data.get("items", []):
        print(f"--- Entidade: {item['signature']} ---")
        print(f"Proprietário: {item.get('parent')}")
        print(item["jsdoc"])
        print("\n" + "=" * 40 + "\n")

    # Aqui a lógica para substituir o código original pelas versões atualizadas retornadas pela IA.

if __name__ == "__main__":
    target_file = sys.argv[1];
    
    if not os.path.exists(target_file):
        exit(1)

    generate_jsdoc_for_file(target_file)