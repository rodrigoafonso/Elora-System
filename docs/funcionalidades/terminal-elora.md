# Terminal Elora (versão 72)

Aba em Análises, ao lado da Sala de guerra, visível só para o dono (`DONO_SO`). Tela no estilo mesa de operações,
sempre escura, atualizada a cada 15 s:

- Fita corrente de indicadores: carteira mensal, receita do mês (realizada / prevista), mês anterior, contratos, leads
  abertos, novos hoje, conversão 90 dias, inadimplência (quantidade e valor), vacância, mediana do 1º contato,
  aprovações, achados e parcerias.
- Receita do mês com saídas, resultado e curva de 12 meses (mesma conta do Fluxo de caixa).
- Rede Elora: esfera 3D girando com leads, imóveis, contratos, corretores, proprietários, inquilinos e achados, ligados
  pelas relações reais (lead → corretor, contrato → imóvel → proprietário, etc.).
- Livro de oferta por bairro (quantidade, aluguel e venda medianos, dias em oferta), funil com conversão entre etapas,
  fluxo de caixa 12 meses, painel de risco (atrasos, repasses vencidos, contratos vencendo, vacância, tickets, aprovações
  paradas), operações ao vivo (leads, aprovações, robôs, contratos, vendas, varreduras), onde captar (Mapa de
  oportunidades e achados por nota), mesa dos corretores, distribuição do tempo até o 1º contato e status dos agentes.

Testes: `docs/testes/terminal.cjs` (11 verificações, inclusive gestor sem acesso).

## Versão 80: Núcleo Elora · casca neural (3D)

A esfera antiga deu lugar a uma casca em forma de toro, no alto do Terminal e em largura cheia.

- **Fios:** cada registro da empresa é um fio (leads, imóveis, achados, contratos, aluguéis do mês, lançamentos, solicitações, Casa+, posts, campanhas, relocação, tickets, aprovações, tarefas, corretores e pessoas), até 1.800 registros. O fio passa pelo centro da casca.
- **Agrupamento:** os fios ficam por departamento (Comercial, Imóveis, Locação, Financeiro, Pós-venda, Marketing, Gestão e Pessoas), cada um num arco proporcional ao seu tamanho.
- **Conexões:** lead, imóvel, contrato, pessoa, corretor, chamado e aprovação se ligam por curvas que cruzam o centro. Registro com mais conexões vira um feixe de até 5 fios.
- **Ao vivo:** espícula para fora = mexeu nos últimos 7 dias; ponto branco correndo = mexeu hoje; fio vermelho = último evento, com a etiqueta.
- **Interação:** arrastar gira em 3D, a roda do mouse aproxima e passar o mouse mostra o registro. O painel "Departamentos · ao vivo" isola um departamento ao clicar.
- **Sem animação automática** para quem pediu movimento reduzido no aparelho.

Teste: `docs/testes/casca.cjs` (10 verificações).
