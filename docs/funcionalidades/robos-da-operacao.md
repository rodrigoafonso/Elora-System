# Robôs da operação (versão 75) e análise do Twenty CRM

## O que entrou

Os robôs ficam em Configurações → Robôs, logo abaixo das regras dos leads. Cada robô segue o modelo gatilho → condição → ações e vale para todos os departamentos.

| Gatilho | Departamento | Número do gatilho |
| --- | --- | --- |
| Aluguel em atraso | Financeiro | dias de atraso |
| Repasse ao proprietário passou do prazo | Financeiro | dias depois do prazo |
| Contrato perto do fim | Locação | dias antes do fim |
| Seguro-fiança perto de vencer | Locação | dias antes |
| Solicitação aberta sem solução | Pós-venda | dias aberta |
| Imóvel muito tempo em oferta | Imóveis | dias em oferta |
| Achado dos portais com nota alta | Imóveis | nota mínima |
| Empresa nova nas parcerias de relocação | Comercial | não se aplica |

Ações possíveis:

- criar tarefa na agenda;
- preparar mensagem ao inquilino ou ao proprietário, que sempre vai para a Central de aprovações e, depois de aprovada, é enviada pelo WhatsApp e marcada como enviada;
- avisar no chat do departamento;
- abrir ticket com gravidade e prazo.

Regras de funcionamento:

- O robô roda ao abrir o sistema e a cada 5 minutos.
- Cada caso dispara uma vez só, com chave fixa: rodar de novo não duplica nada.
- Todo robô nasce pausado.
- A tela mostra quantos casos existem hoje e quais são.
- O que cada robô fez fica registrado em Atividade.

O sistema traz 9 receitas prontas: lembrete cordial com 3 dias de atraso, ticket urgente com 10 dias, repasse atrasado, renovação 60 dias antes do fim, seguro-fiança 30 dias antes, solicitação parada há 2 dias, imóvel há 45 dias em oferta, achado com nota a partir de 75 e empresa nova na relocação.

Teste: `docs/testes/robos.cjs` (17 verificações).

## Twenty CRM (github.com/twentyhq/twenty): avaliação

- **Licença:** AGPLv3, com arquivos Enterprise sob licença comercial. Copiar código para o Elora obrigaria a abrir o código do Elora. Existe uma exceção: um app que só conversa com o Twenty pela API pode ser fechado.
- **Aproveitado, só como ideia:** o motor de workflows (gatilho por evento, horário, manual ou webhook; ações como criar/alterar registro, se/então, esperar, e-mail, HTTP, IA e formulário).
- **Para o backend Java, depois:**
  - objetos e campos personalizados sem código (metadados);
  - visões salvas por pessoa (tabela ou quadro, com filtros e ordenação);
  - linha do tempo única por registro;
  - webhooks e API pública;
  - sincronização de e-mail e agenda.
- **Não recomendado:** trocar o backend do Elora pelo Twenty. Ele é um CRM genérico. As regras de locação, repasse, Programa Associados e leis brasileiras teriam de ser refeitas como app, e a operação ficaria presa ao ciclo de versões dele.
