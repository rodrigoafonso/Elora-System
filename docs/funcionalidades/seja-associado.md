# Seja Associado Elora (v105, 21/12/2026)

Origem: análise da página de recrutamento de corretores do QuintoAndar. Copiado o formato (cadastro em 3 passos,
contrato digital, prioridade de quem trouxe, nome e CRECI no anúncio); não copiado o conteúdo nem os números de vitrine.

## Página pública (`frontend/public/legacy/seja-associado-elora.html`)
- Simulador: recorrência (RLD = taxa de administração − 25% de custos; 40%, ou 45% com gestão mensal), 1º aluguel (40% lead Elora / 45% lead próprio) e venda (40% só captação ou condução, 50% as duas, sobre a comissão líquida).
- Tabela aberta com os mesmos números do `PROG_PADRAO` do Partner OS. Se a regra mudar, atualizar o objeto `R` da página.
- Cadastro monta a mensagem e abre o WhatsApp da Elora (`ZAP`, vazio até ter o número); a página não guarda dados.

## Partner OS
- Coleção `candidatos` e painel na tela Rede: novo → CRECI conferido → contrato assinado → treinamento → ativo (cria o corretor). Recusa com confirmação. Sem CRECI: entra em formação, sem trava, com a participação retida pela regra existente (`apto`).
- Regra de saída (`saidaMeses`, padrão 12): em bons termos, a recorrência segue 12 meses; com aliciamento, para no mês da saída. Depois disso, a parte volta para a Elora (`saidaCorta` em `linhas` e `recorrenciaC`). Quem saiu não entra no rodízio.
- Link da página salvo em `config.recrutaLink`.

Testes: `docs/testes/v105-candidatos.cjs` (18 ok); regressão v97, ent, atend, operacao, lgpd, oportunidades, backend-v102, sala, sala-voz sem falhas.
