# Elora-System — instruções para o Claude

## Conselho de LLMs (llm-council) nas decisões

O repositório inclui o [LLM Council](https://github.com/karpathy/llm-council) em `tools/llm-council/`.
Ele envia a mesma pergunta a vários modelos (GPT, Gemini, Claude, Grok via OpenRouter), faz cada um
avaliar anonimamente as respostas dos outros e um modelo "presidente" sintetiza a resposta final.

**Regra:** antes de fechar uma decisão importante — arquitetura, escolha de tecnologia, ADR, modelo
de dados, regra de negócio/legal, preço, estratégia de produto — consulte o conselho e leve o
resultado em conta na recomendação (diga onde concordou ou discordou dele e por quê).

```bash
cd tools/llm-council
uv run python -m backend.cli "Contexto + pergunta + opções em análise"
uv run python -m backend.cli --full "..."   # inclui respostas individuais e rankings
```

- Precisa de `OPENROUTER_API_KEY` (variável de ambiente ou `tools/llm-council/.env`). Se não houver
  chave ou a OpenRouter estiver inacessível, siga sem o conselho e avise o usuário.
- Não envie dados pessoais de clientes, credenciais ou segredos ao conselho; resuma o contexto.
- Decisões triviais (renomear variável, corrigir typo, formatação) não precisam do conselho.
