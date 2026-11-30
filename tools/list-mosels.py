
from google import genai
import os

# Ensure-se de que a key de API está set
client = genai.Client(api_key=os.environ.get("LLM_API_KEY"))
for model in client.models.list():
    print(f"Name: {model.name}")
    print(f"  - Name de display: {model.display_name}")
    print(f"  - Description: {model.description}")
    print(f"  - Limit de tokens de entrada: {getattr(model, 'input_token_limit', 'N/A')}")
    print(f"  - Limit de tokens de output: {getattr(model, 'output_token_limit', 'N/A')}")
    print("-" * 40)