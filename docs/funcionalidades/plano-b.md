# Plano B: não deu aqui, vai dar ali (versão 77)

Regra do Rodrigo: nenhuma venda se perde por dinheiro. Quando o imóvel que o cliente quer não cabe na renda, na entrada ou no financiamento, o cliente recebe outros imóveis da plataforma que cabem.

- **Detecção:** o imóvel de interesse do lead não cabe segundo `cabeNoBolso`, que olha orçamento, renda e capacidade de compra com entrada e financiamento.
- **Opções:** só entram imóveis disponíveis que cabem, do mesmo uso (residencial ou comercial), com casa e apartamento valendo como alternativa, ordenados por semelhança e com o bairro do imóvel desejado como referência. Na compra que não cabe em nenhum imóvel, o sistema oferece aluguel que cabe na renda enquanto o cliente organiza a entrada e o crédito.
- **Mensagem:** persuasiva e cuidadosa, sem expor a renda do cliente. Propõe visita e, na compra, oferece ver FGTS ou subsídio com o correspondente. Vai sempre para a Central de aprovações (`AP-PB-…`) e não se repete para a mesma combinação.
- **Quando roda:** ao salvar o lead, ao abrir o sistema e a cada 5 minutos. Há também o botão "Preparar o Plano B" na qualificação do lead e no painel.
- **Trava de perda:** um lead só pode ser marcado como perdido por "preço" ou "crédito" depois de receber pelo menos 2 alternativas (ou um Plano B enviado). Sem isso, o sistema prepara o Plano B e mantém o lead aberto.
- **Resgate:** quando entra um imóvel que cabe e que o cliente perdido por preço ou crédito ainda não viu, o sistema prepara a mensagem "Voltou a caber".
- **Painel:** em Clientes → Melhores opções, a seção "Plano B" mostra cada cliente fora do bolso, o que cabe, quantas alternativas já foram enviadas e a situação da mensagem.

Teste: `docs/testes/planob.cjs` (11 verificações).

## Falta de estoque monitorada (versão 78)

- **Cálculo:** `lacunasEstoque()` parte da demanda por renda e lista cada faixa (negócio × tipologia × faixa de renda) em que há mais clientes do que imóveis em oferta que cabem. Para cada faixa guarda o teto de preço, os bairros mais pedidos e quantos faltam.
- **Monitoramento:** a lista é gravada em `config.lacunas` ao abrir o sistema e a cada 10 minutos, sempre que muda (no máximo uma vez a cada 30 minutos), com histórico diário do total que falta (60 dias).
- **Agente de captação** (tarefa agendada das 7h13): lê `config.lacunas` e busca primeiro nos portais os imóveis dessas faixas, até 4 por falta. Grava os achados com o campo `lacuna` e registra em `captacaoAgente.faltas` quantos encontrou por faixa.
- **Nota do achado:** um achado que cobre uma falta (mesmo negócio, mesma tipologia e preço até o teto + 5%) ganha +15 e o motivo "cobre falta de estoque".
- **Painel em Imóveis → Captação:** "Falta de estoque" com cada faixa, quantos faltam, quantos achados já cobrem e o botão "Mapear imóvel desta faixa".
- **Robô da operação** "Falta de estoque: captar na faixa": cria uma tarefa e um aviso no chat de Imóveis.

Teste: `docs/testes/lacunas.cjs` (8 verificações).
