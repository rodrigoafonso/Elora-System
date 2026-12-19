# Prospecção como inteligência de oportunidades (v104)

Aprovado com as ressalvas: evolução da Prospecção (sem app novo); pontuação travada contra dado pessoal; mapa só por bairro até existir chave de geocodificação; "imóvel não anunciado" = o que a equipe encontra por meio legítimo (placa, indicação, carteira), nada raspado.

- **Ficha da oportunidade**: tipo, área, quartos, preço pedido, cada um com situação (confirmado, declarado, estimado, não verificado); fonte e data do preço; origem do contato confirmada (quem e quando) antes do contato; histórico de etapas.
- **Comparáveis com método**: imóveis da Elora (contratos e vendas = fechado; ofertas = anunciado) + referências externas anotadas à mão com link e data. Fechado e anunciado nunca se misturam. m² só com amostra suficiente (3 fechados / 2 anunciados). Avisos de amostra pequena, antiga (>12 meses) ou heterogênea. Nunca "abaixo do mercado": "pode merecer análise".
- **Relatório de preço para a visita** (texto): sem endereço exato, com limitações, referências, método e perguntas para confirmar.
- **Prioridade 0-100 transparente** (pesos em `DB.config.opPesos`): clientes procurando algo parecido, dados completos, preço recente, 3+ comparáveis fechados, área e preço confirmados, próximo passo viável e autorizado. Só lê campos do imóvel/negócio — observações e qualquer outro campo não entram.
- **Etapas com trilha**: toda mudança grava quem, quando, de/para e motivo (formulário exige motivo; ações da tela gravam "registrado pela ação na tela").
- **Visões**: por prioridade e por bairro.
- Teste: docs/testes/oportunidades.cjs (19 verificações).
