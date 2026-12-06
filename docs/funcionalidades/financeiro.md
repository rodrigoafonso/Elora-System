# Departamento Financeiro (React + API)

**Onde:** Operações → Financeiro (`/financeiro`). Primeira tela migrada com IA no centro.

## Abas
| Aba | O que faz |
|---|---|
| **Elora AI** (abre primeiro) | Fila do dia em ordem: cobranças vencidas (mensagem de WhatsApp no tom do atraso: amigável até 5 dias, firme até 30, formal depois), repasses atrasados ou a vencer em 3 dias, cobranças do mês que faltam gerar, participações retidas (CRECI), participações a pagar, contas a vencer e alerta de inadimplência acima de 5%. Cada item tem a ação a um clique. Determinística: mesma entrada, mesma lista. |
| Cobrança e repasses | Cobranças por competência (mês anterior, atual, próximo), gerar cobranças do mês a partir dos contratos ativos, registrar recebimento, cobrar pelo WhatsApp, registrar repasse e avisar o proprietário. |
| Comissões | Livro de participações com a conta completa; retidas mostram o motivo; marcar como paga. |
| Fluxo de caixa | Só o dinheiro da Elora (taxa, intermediação, participações, despesas), 2 meses realizados + 3 de previsão; contas do mês e nova despesa. |
| DIMOB | Por mês de pagamento, por locador/contrato, com planilha CSV. |
| Reforma tributária | CBS/IBS com as regras da calculadora oficial da Receita (ver `reforma-tributaria.md`). |

## Regras
- Repasse e participação só nascem do **recebimento** (banco: trigger `gerar_participacao`; `repasse_exige_recebimento`).
- Um recebimento por cobrança (`um_recebimento_por_cobranca`); recebimento e repasse imutáveis.
- Repasse = recebido − taxa de administração − intermediação (só na primeira cobrança do contrato, art. 22, VII).
- Prazo do repasse: dia combinado no contrato (no mês do recebimento ou no seguinte) ou 5 dias corridos.
- Recibo discriminado por item (art. 22, VI); taxa e intermediação nunca vão ao locatário.

## Código
- Front: `domain/financeiro` (regras, análises, Elora AI, tributos), `application/financeiro`, `infrastructure/financeiro` (memória + HTTP), `presentation/pages/financeiro`.
- Back: módulo `financeiro` (domain → application → infrastructure → api), `V10__financeiro.sql`, dados de exemplo `V1004`.
- API: `GET /api/v1/financeiro/cobrancas`, `POST /cobrancas/gerar`, `POST /cobrancas/{id}/recebimento`, `POST /cobrancas/{id}/repasse`,
  `GET /participacoes`, `POST /participacoes/{id}/pagamento`, `GET|POST /despesas`, `PUT /despesas/{id}`, `POST /despesas/{id}/pagamentos`.

## Testes
- Front: `domain/financeiro/__tests__` (12) e `pages/financeiro/__tests__` (4).
- Back: `RegrasFinanceirasTest` e `FinanceiroApiIT` (Testcontainers). Migrações V1–V10 e seeds dev aplicadas e consultas da API conferidas em PostgreSQL 16 local; o build Gradle completo roda no CI.

## Pendências
- WhatsApp oficial (hoje o botão abre o WhatsApp com a mensagem pronta; o envio automático entra pela fila de aprovações quando o número da Elora estiver ligado).
- Boleto/PIX bancário (integração com o banco quando houver conta PJ).
- Regime tributário da Elora fica no navegador até existir a tela de Configurações da empresa no React.
