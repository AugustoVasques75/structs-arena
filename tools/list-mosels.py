
from google import genai
import os

# Certifique-se de que a chave de API está definida
client = genai.Client(api_key=os.environ.get("LLM_API_KEY"))
for model in client.models.list():
    print(f"Nome: {model.name}")
    print(f"  - Nome de exibição: {model.display_name}")
    print(f"  - Descrição: {model.description}")
    print(f"  - Limite de tokens de entrada: {getattr(model, 'input_token_limit', 'N/A')}")
    print(f"  - Limite de tokens de saída: {getattr(model, 'output_token_limit', 'N/A')}")
    print("-" * 40)