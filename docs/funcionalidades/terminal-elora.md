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

## Versão 81: operação ao vivo (prompt "empresa coordenada por IA")

Funciona com os dados reais da base. Quando há registros de exemplo, o Terminal mostra "DEMONSTRAÇÃO".

- **Fluxo da empresa.** São 7 etapas: Novo contato → Atendimento → Qualificação → Visita → Proposta → Fechado → Acompanhamento. Cada etapa mostra quantidade, parados, última atividade e próximo passo, e as conexões têm movimento. Ao clicar numa etapa, abre a lista com histórico curto e os botões "Avançar →" e "← Devolver". Esses botões só mexem no funil interno e ficam registrados; nada é enviado ao cliente. "Acompanhamento" abre o Elora Casa+.
- **Agentes.** Todos os robôs aparecem com estado (trabalhando, aguardando dados, precisa de aprovação, pausado ou concluído), tarefa atual e última atualização. Há filtro por estado, e o clique abre o detalhe do robô.
- **Pausar ou retomar robôs** (`config.pausaGeral`). A pausa trava as automações dos leads, os robôs da operação, o casamenteiro e o Plano B, e fica registrada no log.
- **Aguardando sua aprovação.** As 4 primeiras pendências aparecem com prévia, e "Editar e decidir" abre a Central (texto editável, aprovar ou recusar, com histórico de quem decidiu).
- **Conexões.** Mostra o que está conectado e o que não está; sem conexão, nada é enviado.

O percurso do prompt foi testado em `docs/testes/operacao.cjs` (16 verificações): abrir o painel, selecionar um novo contato, avançar e devolver no fluxo, abrir a resposta sugerida, editar e aprovar sem enviar, e conferir o histórico e o estado.
