---
name: conselho
description: Consulta o LLM Council (vários modelos via OpenRouter que respondem, se avaliam e sintetizam) sobre uma decisão ou pergunta. Use quando o usuário pedir /conselho, "pergunte ao conselho", ou antes de decisões importantes de arquitetura, produto, negócio ou regras legais da Elora.
---

1. Monte uma pergunta autocontida: contexto relevante (sem dados pessoais nem segredos), a decisão
   a tomar e as opções consideradas.
2. Rode a partir da raiz do repositório:
   `cd tools/llm-council && uv sync -q && uv run python -m backend.cli --full "<pergunta>"`
3. Se faltar `OPENROUTER_API_KEY`, avise o usuário que o conselho precisa dessa chave (OpenRouter)
   e responda sem ele.
4. Apresente: a resposta final do presidente, o ranking agregado, pontos de divergência entre os
   modelos e a sua própria recomendação (dizendo onde concorda ou discorda do conselho).
