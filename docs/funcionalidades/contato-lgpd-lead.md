# Contato e privacidade do lead (v95)

Na ficha de atendimento de cada lead, seção "Contato e privacidade":
- Canal preferido (WhatsApp, ligação, e-mail), melhor horário e prazo para comprar ou alugar.
- Consentimento LGPD: data e como o cliente autorizou (formulário, conversa, pessoalmente, indicação autorizada, integração oficial). Sem consentimento, alerta vermelho na ficha e na fila de Sequências.
- "Retomar em 1, 3, 6 ou 12 meses": cria a tarefa na data e suspende sequência e gatilhos até lá.
- "Não quer mais contato": bloqueia sequência e gatilhos; pode ser desfeito se o cliente pedir contato de novo.
- Direitos do titular (LGPD, art. 18): corrigir dados (com validação), exportar tudo em JSON e excluir os dados pessoais (dois cliques; fica só registro anônimo com etapa e origem para estatística; tarefas pendentes encerradas).
- Sequências: botão "Enviar por e-mail" quando o cliente prefere e-mail.
- Rodízio e funil: botão "Usar o funil completo (8 etapas)": Novo contato, Qualificação, Imóveis enviados, Visita, Proposta, Negociação, Fechado e Perdido (etapas com leads são mantidas).

Teste: `docs/testes/lgpd.cjs` (13 verificações). Falha conhecida e anterior: `leads.cjs` (fila de mensagens automáticas vazia).
