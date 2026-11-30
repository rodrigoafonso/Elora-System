# Insatisfeitos com a concorrência (versão 82)

O método vem do [first-customer-finder](https://github.com/carolinacherry/claude-first-customer-finder-skill) (licença MIT). Só entra o que a pessoa publicou de propósito, e a página original é aberta e conferida antes de qualquer registro.

## Tarefa agendada "Radar de insatisfeitos Elora (concorrentes)"

Roda todo dia às 8h22, horário de São Paulo.

- **Dores:** reclamações públicas contra cada concorrente da Sala de guerra entram em `concorrentes[].dores`, com `url`, categoria e texto parafraseado, sem nomes. Alimentam o mapa de dores e as campanhas.
- **Sinais** (`sinais`): pedidos públicos de indicação de imobiliária e queixas abertas sobre a imobiliária atual em São José dos Campos, Jacareí, Taubaté, Caçapava e Pindamonhangaba.
  - Cada sinal recebe nota de 0 a 100: dor 25, encaixe 25, momento 20, dá para responder no post 15, prova 15. Só entra com nota 50 ou mais.
  - Cada sinal traz um rascunho de resposta pública de até 90 palavras.
- **Nunca:** contato privado com quem reclamou no Reclame Aqui ou no Google, grupo fechado, login, dados pessoais ou envio automático.

## No sistema: Sala de guerra → Insatisfeitos com a concorrência

1. Cada sinal aparece com nota, tipo e o link para a publicação.
2. "Pedir aprovação da resposta" manda o rascunho para a Central de aprovações, como tipo "Resposta pública".
3. Depois da aprovação, a Central mostra "Abrir a publicação para responder" e "Marcar como respondido". A resposta é feita pela pessoa, no próprio post, e fica registrada.

## Imóvel parado com concorrente

O agente de captação ganhou a prioridade C: anúncios de imobiliárias concorrentes há 60 dias ou mais no ar ou com preço reduzido entram nos Achados com o campo `concorrente`. Na nota do achado, ganham +10 com o motivo "proprietário pode estar insatisfeito".

O agente também passou a seguir a **regra de prova**: abre a página do anúncio antes de gravar. Quando o portal recusa a leitura, o achado é marcado como "conferido só pelo resultado da busca".

Teste: `docs/testes/sinais.cjs` (8 verificações).
