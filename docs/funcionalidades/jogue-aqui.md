# Jogue aqui (central de entrada)

Primeira aba do grupo Hoje (v96). O operador cola texto, dita ou anexa até 4 prints/fotos; a Elora AI separa em ações e cada uma aparece pronta e editável no departamento certo. Nada grava sem confirmação.

| Ação | Onde grava |
|---|---|
| Novo lead | `leads` (canal "Jogue aqui", etapa novo, entra no rodízio). Telefone que já existe vira anotação. |
| Anotação no lead | histórico do lead |
| Tarefa | `tarefas` (agenda; corretor e lead ligados quando encontrados) |
| Manutenção | `chamados` (imóvel e contrato ativo; quem paga "a apurar") |
| Captação | `prospects` (fila de captação) |
| Ticket | `tickets` do departamento escolhido, com prazo pelo SLA |
| Mensagem ao cliente | `aprovacoes` (nunca é enviada sozinha) |

- Validação antes de gravar: obrigatórios, telefone, e-mail, data AAAA-MM-DD, hora, corretor, lead e imóvel existentes.
- Sem IA: leitura simples (telefone, e-mail, valor, data, hora, palavras de manutenção/visita).
- Histórico em `entradas`; fotos vão para o armazenamento da página quando disponível.
- Ditado compartilhado com a Sala Elora (`window.__ditDono` decide quem recebe o texto).
- Teste: docs/testes/ent.cjs (26 verificações).
