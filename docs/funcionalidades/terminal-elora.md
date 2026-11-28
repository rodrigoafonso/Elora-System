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
