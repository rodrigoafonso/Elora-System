"""Configuration for the LLM Council."""

import os
from dotenv import load_dotenv

load_dotenv()

# OpenRouter API key
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")

# Council members - list of OpenRouter model identifiers
# Pode ser sobrescrito com COUNCIL_MODELS="modelo1,modelo2,..." no .env
_DEFAULT_COUNCIL = [
    "openai/gpt-5.6-terra",
    "google/gemini-4-argon",
    "anthropic/claude-sonnet-5.5",
    "x-ai/grok-4.7",
]
COUNCIL_MODELS = [
    m.strip() for m in os.getenv("COUNCIL_MODELS", ",".join(_DEFAULT_COUNCIL)).split(",") if m.strip()
]

# Chairman model - synthesizes final response
CHAIRMAN_MODEL = os.getenv("CHAIRMAN_MODEL", "anthropic/claude-opus-5.5")

# OpenRouter API endpoint
OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions"

# Data directory for conversation storage
DATA_DIR = "data/conversations"
