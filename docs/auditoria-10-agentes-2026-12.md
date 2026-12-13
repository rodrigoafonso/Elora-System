# Auditoria do Elora Partner OS com 10 agentes (dez/2026)

Dez agentes, cada um no papel de um profissional de uma imobiliária RE/MAX, testaram a versão 96 com os dados de exemplo, no computador e no celular. Os testes técnicos foram repetidos com 20 e com 40 vezes mais dados. A versão 97 corrige os erros e simplifica sem tirar nenhuma função.

## Notas
| Área | Nota | Veredito |
|---|---|---|
| Jurídico e LGPD | 6,5 | A Lei do Inquilinato está bem coberta. Os riscos estão em LGPD, acesso e documentos de intermediação |
| Corretor top producer | 6 | O App Elora quase resolve, mas abria no perfil errado e o Início era longo demais |
| Gerente de locação | 5 | O fluxo principal funciona. Ainda exige planilha em 5 pontos: importação, CPF, índices, multa e rescisão |
| Financeiro | 5 | As contas batem. O fechamento não era confiável (repasses escondidos, comissão "paga" sem pagamento) |
| Captação | 5 | De 70 a 80 cliques do contato ao anúncio, e nada chega aos portais |
| Marketing | 5 | Não sabe quanto cada canal custa nem quanto vira contrato |
| Tecnologia | 5 | Zero erros em 70 telas, mas perdia dados sem avisar no modo navegador com 400 contratos |
| Dono | 4 | O dinheiro não aparecia no Meu dia e os números divergiam entre telas |
| Atendimento (SDR) | 4 | Lead podia ficar parado sem aparecer no Radar |
| Facilidade de uso | 4 | 46 abas, jargão e uma busca que não entendia "boleto" |

## Erro mais grave (achado por 8 dos 10)
Registros sem o campo `id` (contratos, pessoas e prospects dos dados de exemplo, e também qualquer backup importado assim) quebravam:
- os botões Abrir contrato e Registrar recebimento;
- os portais do proprietário e do inquilino;
- a escolha do proprietário no cadastro do imóvel;
- os botões da prospecção;
- e deixavam "Imóvel, (undefined)" em várias telas.

**Corrigido na v97:** a chave do registro passa a valer como id.

## O que a v97 corrigiu
- **Dinheiro:**
  - O atraso agora soma todos os meses: R$ 327,2 mil, e não R$ 154,5 mil.
  - Meu dia ganhou a faixa "Dinheiro hoje", com atraso, repasses vencidos e contratos vencendo em 60 dias.
  - O Financeiro avisa repasses e atrasos de outras competências.
- **Comissão:**
  - Só fica "paga" quando o gestor registra o pagamento no Extrato do corretor.
  - Antes, bastava o mês virar.
- **Gravação:** se o navegador recusar gravar, aparece uma faixa vermelha fixa. Antes perdia o dado calado.
- **Radar:**
  - Mostra lead sem corretor.
  - Mostra lead em "Novo" parado depois do contato.
  - O aceite usa o prazo configurado (15 min), não mais 1 h fixa.
- **Jogue aqui sem IA:**
  - Lê o nome ("aqui é o…"), o bairro, o que o cliente procura e o dia da semana ("sábado").
  - Lê manutenção ("chuveiro queimou").
  - Liga a visita ao lead.
  - Não diz mais "na fila do rodízio" quando o rodízio está manual.
- **App Elora:** abre no perfil do corretor.
- **Início do corretor:** agenda de hoje e "Precisa de você" ficam no topo.
- **Carteira do corretor:** mostra o atraso mais antigo, não só o do mês.
- **Impostos (RTC):**
  - Proprietário PJ (Ltda., Participações) entra como contribuinte.
  - Imóvel não residencial é contado pelo tipo do contrato.
- **Prospecção:**
  - Cancelar o cadastro não marca mais o prospect como captado.
  - Ao salvar, o proprietário da prospecção entra junto, sem redigitar.
- **LGPD:**
  - "Excluir dados pessoais" também limpa a conversa do Atendimento Elora AI.
  - Exclusividade sem prazo gera alerta jurídico (Lei 6.530/78, art. 20, III; CC, art. 726). É um aviso, não bloqueio.
- **Menores:**
  - Coleção `empresas` duplicada.
  - "opção(ões)" vira "uma opção" ou "N opções".
  - Os grupos CRM e Aluguéis ganharam ícones.
  - "Elora Casa+" mantém o nome (decisão do Rodrigo, v98).

## Simplificado sem perder nada
- **Nomes:**
  - "Imóveis para locação" → Aluguéis
  - "Para locação" → Imóveis para alugar
  - "Recebimento e manutenção" → Vistoria e manutenção
  - "Captação" → Prospecção
  - "Funil" → Funil de clientes
  - "Comercial" (Análises) → Desempenho comercial
  - "Robôs" → Automações
  - "Fontes de captação" → Origens de leads
  - "Tickets e Kanban" → Tarefas internas
  - "Reforma tributária" → Impostos

  As pastas de acesso continuam as mesmas.
- **"Mais" na barra de abas:** Portabilidade, Análise de investimento, Testar antes de gastar, Parcerias de relocação, Mapa da empresa, Sala Elora, Boa Ideia, Resultados e OKRs, Sala de guerra, Terminal e Laboratório saem da frente. Continuam a um clique.
- **Meu dia:**
  - Virou a primeira aba.
  - Ganhou botões grandes: Novo cliente, Marcar visita, Dar baixa em aluguel, Abrir chamado e Colar recado.
  - "Testar antes de gastar" ficou só em Marketing.
- **Ctrl K:** entende palavras do dia a dia (boleto, aluguel, inquilino, contrato, reajuste, visita, chamado, chuveiro, vistoria, repasse, DIMOB, anúncio, captar, comissão).
- **Celular:** botões e abas com 44 px de altura.

## Pendências, em ordem de valor
1. **Login de verdade e portal por link individual.** Hoje o "Ver como" abre qualquer portal (LGPD, art. 46). É o maior risco jurídico.
2. **Importar contratos (CSV) e cadastro completo das partes.** CPF/CNPJ, RG, endereço, dados bancários e fiador. Isso destrava minutas, DIMOB e a migração de 400 contratos.
3. **Recebimento completo:**
   - multa e juros pela cláusula, pagamento parcial e encargos (condomínio e IPTU);
   - IRRF de locatário PJ;
   - baixa em lote por extrato OFX/PIX;
   - régua de cobrança D+1/5/15/30 com acordo.
4. **Tabela mensal de índices** (IGP-M, IPCA, IVAR) e "Reajustar todos do mês".
5. **Assistente de saída e renovação:** multa proporcional, pro rata, caução, termo de chaves e aditivo de prazo.
6. **Feed XML para ZAP, VivaReal e OLX**, com status de publicação único e mínimo de 8 fotos.
7. **Lista única de canais** (portais separados), custo fixo na fonte e receita projetada de locação.
8. **ACM rápida no prospect e autorização de exclusividade gerada** para assinatura.
9. **Desempenho:** paginação (50 por vez), render parcial, recebimentos numa coleção separada, restauração de backup em lote e histórico arquivado em vez de cortado.
10. **Contrato:** campos de multa moratória e juros, "Outro valor" como lista fechada (art. 22), encarregado e retenção de dados (LGPD, arts. 15, 16 e 41).
11. **Fila única do atendente** com relógio em minutos. O gestor sempre pode distribuir (o treinamento vira aviso). A visita move o funil.
12. **Perfil "Secretária"** (Hoje, Clientes, Imóveis, Aluguéis) e trilha "primeiro dia".

## Divergência registrada
O Jurídico pede que login, exclusividade com prazo e o não pagamento de participação a corretor sem CRECI virem regra. Não são burocracia, são lei e COFECI. Mantida a decisão de não travar: viram aviso com registro de quem decidiu.
