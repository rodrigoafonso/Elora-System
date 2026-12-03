# ADR 0006 — Conselho de IA na análise do Projeto Boa Ideia

**Status:** aceito · **Data:** 2026-12-03

**Contexto.** No protótipo, cada ideia do Projeto Boa Ideia era analisada por um único modelo, e só com a página aberta
pelo Claude. Dentro da plataforma (React + API) a análise ficava sempre pendente.

**Decisão.** A análise passa a ser feita pela API (`POST /api/v1/ideias/analise`, módulo `ideias`) no método do
[LLM Council](https://github.com/karpathy/llm-council):
1. cada membro do conselho (vários modelos, via OpenRouter) responde à mesma pergunta;
2. cada membro ordena as respostas dos outros sem saber a autoria ("Resposta A, B...");
3. um modelo presidente lê respostas e avaliações e escreve a análise final, no mesmo JSON do protótipo.

- A **validação do sistema** (regras fixas) é refeita no servidor e **manda**: com item essencial falhando ou ideia
  parecida, o encaminhamento nunca é "aprovar".
- A resposta é **conferida** antes de valer (recomendação entre três opções, textos limitados, prazo de 7 a 365 dias).
- Uma chamada por ideia (no envio ou pelo botão "Analisar"), nunca em laço nem por tempo.
- Sem chave, com a OpenRouter fora do ar ou com resposta fora do formato, a ideia segue só com a validação e a análise
  fica pendente. A chave fica só no servidor (`OPENROUTER_API_KEY`), nunca no navegador.
- Membros, presidente e limite de tempo: `CONSELHO_MEMBROS`, `CONSELHO_PRESIDENTE`, `CONSELHO_LIMITE_SEGUNDOS`.

**Consequências.** Análises mais robustas (um modelo corrige o outro), ao custo de ~9 a 10 chamadas por ideia e
de 1 a 2 minutos de espera; por isso o conselho fica restrito a decisões de gestor, não ao chat do dia a dia.
Enquanto a tela não é migrada, o protótipo chama a API pela ponte `?ponte.api` (só com `VITE_DATA_SOURCE=api`) e a ideia
continua gravada no armazenamento do protótipo.
