# Prompt: Operação Troca de Imobiliária (Portabilidade Elora) no App Elora e no CRM

Cole este texto inteiro no assistente de desenvolvimento (Claude Code ou outro) aberto no repositório da Elora.

---

## Contexto

Você está trabalhando no **Elora Partner OS** (CRM da equipe e dos corretores) e no **App Elora** (proprietário, locatário, comprador e corretor), da Elora Inteligência Imobiliária, no Vale do Paraíba (SP).

Stack: TypeScript, React e Tailwind no front-end; Java no back-end; PostgreSQL; Clean Architecture (domínio, casos de uso, adaptadores, infraestrutura). Siga os padrões, nomes, componentes, cores e a identidade visual que já existem no repositório. Leia a estrutura do projeto antes de criar qualquer arquivo. Não remova nem renomeie nada que já existe.

Módulos do sistema que esta funcionalidade usa: Atendimentos (quadro de leads), Rodízio e funil, Sala de guerra (concorrentes e "Dores dos clientes"), Marketing, Imóveis (recebimento/aceite e programa de manutenção), Locação (contratos), Financeiro (repasses), Elora Casa+, Elora AI, sino de avisos, botão de WhatsApp e Programa Associados (regra de indicação de até 25% da participação do corretor).

## Objetivo

Criar a **Portabilidade Elora**: o fluxo completo para captar proprietários insatisfeitos com a imobiliária atual e trazer a administração do imóvel alugado para a Elora em até 7 dias, sem mexer no contrato de locação do inquilino.

A captação é pela **dor do cliente**: o sistema registra as reclamações públicas do mercado (Reclame Aqui, Google e outras) sem dados pessoais, transforma cada dor em campanha e conteúdo, e quem tem aquela dor chega pelo App, pelo site ou pelo WhatsApp.

## O que construir

### 1. Origem de lead "Troca de imobiliária"

- Nova origem de lead `troca_imobiliaria` (lead da imobiliária, entra no rodízio).
- Campos novos no lead (bloco `portabilidade`):
  - `imobiliariaAtual` (texto, opcional)
  - `cidade`, `bairro`, `tipoImovel`
  - `valorAluguel` (número)
  - `diaPagamentoInquilino` e `diaRepasseRecebido` (números de 1 a 31)
  - `fimContratoAdministracao` (data, opcional) e `avisoPrevioDias` (padrão 30)
  - `multaSaida` (número, opcional)
  - `dores` (lista; valores na seção 2)
  - `quandoQuerTrocar` (agora, 30 dias, 60 dias, só pesquisando)
  - `canal` (Google Ads, Meta, site, App, artigo, grupo de bairro, indicação de corretor, outro)
  - `corretorIndicador` (opcional; aplica a regra de indicação do Programa Associados)
- O lead fica **pronto para o corretor** quando tem: nome, WhatsApp, bairro, valor do aluguel, pelo menos uma dor e quando quer trocar. Pronto, segue para o rodízio na hora (mesma lógica do lead pronto que já existe).
- Prioridade automática: **Alta** quando `quandoQuerTrocar = agora` ou a dor é "repasse atrasado".
- Cartão no quadro de Atendimentos com a etiqueta "Portabilidade", o valor do aluguel e a dor principal.

### 2. Catálogo de dores

Lista configurável pelos gestores, usada no formulário, na Sala de guerra, nos anúncios e nos relatórios:

| Chave | Rótulo | Público |
|---|---|---|
| repasse_atrasado | Repasse atrasado ou sem explicação | proprietário |
| multa_unilateral | Multa só para o inquilino, nunca para a imobiliária | proprietário |
| manutencao | Manutenção sem solução | ambos |
| sem_retorno | Não respondem mensagens | ambos |
| cobranca_indevida | Cobrança indevida | ambos |
| caucao_saida | Caução e entrega das chaves | inquilino |
| sem_consulta_dono | Imobiliária não consulta o proprietário | ambos |
| anuncio_errado | Anúncio diferente do imóvel | inquilino |
| taxa_alta | Taxa de administração alta | proprietário |

Cada dor tem também o campo `respostaElora` (texto da solução da Elora, usado na página da oferta e pela Elora AI).

### 3. Radar de dores (Sala de guerra)

- Na aba "Dores dos clientes", registrar cada reclamação do mercado com: texto resumido, **sem nome, e-mail, telefone ou foto do autor**, fonte (Reclame Aqui, Google, outra), link, cidade, data, estrelas (quando houver), concorrente (uso interno) e chave da dor.
- A tarefa diária automática que já monitora os concorrentes passa a buscar também reclamações novas de imobiliárias de São José dos Campos, Jacareí, Taubaté, Caçapava e Pindamonhangaba e gravar aqui.
- Painel "Dores da semana": quantidade por dor, variação contra a semana anterior e a dor que mais cresceu.
- Botão **"Gerar campanha desta dor"**: a Elora AI escreve 3 anúncios (Google e Meta), 1 post e 1 ideia de artigo, e grava como ideias no Calendário do Marketing. Regra do texto: falar da dor e da solução; não citar nome de concorrente.
- O nome do concorrente fica só nas telas internas da Diretoria; nunca vai para peças, App ou site.

### 4. Raio-X da administração (Elora AI)

- Entrada: o proprietário envia foto ou PDF do extrato ou demonstrativo da imobiliária atual (App, site ou equipe no CRM).
- A Elora AI lê o documento e devolve, em tela e em PDF com a identidade da Elora:
  - taxa de administração efetiva cobrada (%);
  - prazo real entre o pagamento do inquilino e o repasse, mês a mês, quando o extrato permitir;
  - gastos lançados e se havia orçamento ou aprovação;
  - quanto o proprietário receberia com a Elora (taxa configurada, prazo garantido de repasse) e a diferença por ano;
  - o que fazer para trocar (aviso prévio e multa do contrato atual, se ele informar).
- A pessoa confere os números antes de salvar (mesmo padrão do "colar conversa do WhatsApp").
- O Raio-X fica anexado ao lead, preenche os campos do bloco `portabilidade` e muda a etapa do lead para "Raio-X entregue".
- Se a leitura falhar, o pedido fica como "Raio-X pendente" para a equipe preencher à mão.
- Configuração: o arquivo é usado só para o Raio-X e pode ser apagado pelo proprietário no App.

### 5. Funil da portabilidade

Etapas próprias (editáveis pelos gestores, como o funil atual):

1. Lead recebido
2. Primeiro contato (meta: até 15 minutos)
3. Raio-X entregue
4. Visita de recebimento agendada
5. Proposta enviada
6. Contrato de administração assinado
7. Notificação à imobiliária atual enviada
8. Inquilino avisado (nova forma de pagamento pelo App)
9. Recebimento do imóvel (aceite Elora) concluído
10. Primeiro repasse feito: portabilidade concluída

- Relógio do prazo da troca: começa na assinatura (etapa 6) e tem meta de **7 dias** até a etapa 9 (configurável). Atraso vira ticket do departamento Comercial no sino.
- Trilha de andamento (pontos verde/dourado/vermelho, padrão do sistema) no Atendimento e no App do proprietário.
- Motivos de perda específicos: ficou na imobiliária atual, multa de saída alta, contrato longo, preço, sem resposta, outro.

### 6. Documentos gerados

Modelos em Word/PDF, preenchidos com os dados do lead e do imóvel:

- **Contrato de administração Elora** com a cláusula de **repasse garantido**: prazo de X dias úteis após a compensação do pagamento do inquilino e multa de Y% mais juros de Z% ao dia a favor do proprietário em caso de atraso da Elora (X, Y e Z configuráveis em Financeiro).
- **Notificação de revogação da administração** para a imobiliária atual, assinada pelo proprietário, com a data de saída calculada pelo aviso prévio informado.
- **Comunicado ao inquilino**: a locação continua igual, muda apenas quem administra e onde pagar (App Elora, PIX ou cartão), a partir de qual vencimento.

Assinatura digital: usar a integração já existente; se não houver, gerar o arquivo e registrar a assinatura à mão.

### 7. Garantia de repasse no Financeiro

- Para contratos com origem "portabilidade" (e para todos, se o gestor ligar a opção), o sistema calcula o prazo de repasse a partir da data de compensação.
- Repasse atrasado: aviso no sino do Financeiro, cálculo automático da multa a favor do proprietário e lançamento no demonstrativo do mês ("Multa de atraso de repasse paga pela Elora").
- Painel público opcional: prazo médio de repasse dos últimos 90 dias, para mostrar no site e no App.

### 8. Oferta configurável

Em "Configurar Portabilidade" (só gestores):

- prazo garantido de repasse (padrão: 3 dias úteis);
- multa e juros a favor do proprietário;
- taxa de administração zerada no 1º mês (liga/desliga) e abatimento da multa de saída da imobiliária anterior (liga/desliga, com teto em R$);
- meta de dias para concluir a troca (padrão: 7);
- textos da página da oferta.

### 9. App Elora

**Proprietário (e visitante sem cadastro):**
- Card no Início: "Sua imobiliária atual te dá dor de cabeça? Traga seu imóvel para a Elora em até 7 dias."
- Tela **Portabilidade Elora**: benefícios (troca em até 7 dias, inquilino sem atrito, repasse garantido com multa a seu favor, recebimento do imóvel com programa de manutenção, App com extrato em tempo real), as dores com a resposta da Elora e o prazo médio de repasse da Elora.
- Formulário curto (campos da seção 1) com a lista de dores em caixas de marcar.
- Botão **"Fazer meu Raio-X grátis"**: enviar foto ou PDF do extrato.
- Depois de enviado: trilha da portabilidade e "um corretor fala com você em breve".
- Português, inglês e espanhol (incluir os textos novos no dicionário do App).

**Locatário:**
- Card "Seu proprietário sofre com a imobiliária atual? Indique a Elora": o locatário informa nome e WhatsApp do proprietário, com a confirmação de que o proprietário aceitou ser contatado. Gera lead com o canal "indicação de locatário".
- Card "Procurando outro imóvel?": leva à busca de imóveis da Elora (lead de locação).

**Corretor:**
- "Indicar portabilidade": cadastro rápido do proprietário com a regra de indicação do Programa Associados.
- Meus leads com filtro "Portabilidade".

### 10. Site público

- Página `/portabilidade` com o mesmo conteúdo e formulário do App e o Raio-X.
- Um parâmetro de campanha (UTM) grava o `canal` do lead automaticamente.
- Espaço para os artigos: "Minha imobiliária atrasou o repasse: o que fazer", "Como trocar de imobiliária sem perder o inquilino", "Inquilino: a imobiliária não resolve o reparo. E agora?". Cada artigo termina com o Raio-X e o botão de WhatsApp.

### 11. WhatsApp e sequência

- Mensagem pronta do primeiro contato (botão verde no cartão do lead):
  "Oi, {nome}, aqui é {corretor} da Elora. Vi que o seu imóvel no {bairro} está com {dor}. Isso tem solução rápida. Posso te fazer 3 perguntas? 1) Qual o valor do aluguel? 2) Em que dia o inquilino paga e em que dia o dinheiro chega pra você? 3) Até quando vai o contrato com a imobiliária atual?"
- Sequência nova "Portabilidade" (dias 0, 1, 3, 7, 14) em Sequências, editável pelos gestores: perguntas, envio do Raio-X, convite para a visita de recebimento, lembrete do prazo de aviso prévio, último contato.

### 12. Elora AI

- Conhece a oferta da Portabilidade (lê a configuração da seção 8 e o catálogo de dores).
- No Atendimento do lead: botão "Próximo passo da portabilidade" (o que falta, mensagem sugerida, risco de perda).
- Para o corretor: "Como explicar a troca ao proprietário" e "Respostas para objeções" (multa de saída, medo de incomodar o inquilino, contrato longo, preço).

### 13. Painel de resultados (Marketing e Comercial)

- Leads de portabilidade por canal e por dor, custo por lead (verba informada no Marketing), taxa de conversão por etapa, tempo até o primeiro contato, tempo da assinatura até a troca concluída, portabilidades concluídas no mês, receita recorrente nova (soma das taxas de administração dos contratos vindos da portabilidade) e motivos de perda.
- Metas editáveis (padrão: 15 portabilidades em 90 dias).

### 14. Permissões

- Sala de guerra e nome dos concorrentes: só Diretoria (dono).
- Configurar Portabilidade e garantia de repasse: gestores.
- Leads de portabilidade: Comercial e o corretor que recebeu o lead.
- Seguir o controle de acesso por pasta que já existe.

## Modelo de dados (PostgreSQL)

Criar migrações para:

- `lead_portabilidade` (1:1 com `leads`): campos da seção 1, `raio_x_id`, `etapa`, `assinado_em`, `concluido_em`, `motivo_perda`.
- `dores_catalogo`: `chave`, `rotulo`, `publico`, `resposta_elora`, `ativo`.
- `dores_mercado`: `id`, `texto`, `fonte`, `link`, `cidade`, `data`, `estrelas`, `concorrente_id`, `dor_chave`, `criado_por` (usuário ou tarefa automática). Sem colunas de dados pessoais do autor.
- `raio_x`: `id`, `lead_id`, `arquivo_ref`, `taxa_efetiva`, `prazos_repasse` (JSON), `gastos` (JSON), `ganho_anual_estimado`, `status` (pendente, entregue, falhou), `conferido_por`, `criado_em`.
- `config_portabilidade`: campos da seção 8.
- `repasse_multas`: `contrato_id`, `competencia`, `dias_atraso`, `valor_multa`, `valor_juros`, `pago_em`.

Índices por `etapa`, `dor_chave`, `canal` e datas. Auditoria (quem alterou e quando) em todas as tabelas novas, no padrão do projeto.

## Critérios de aceite

1. Um proprietário preenche o formulário no App sem login, marca "repasse atrasado" e "agora": o lead nasce com origem "Troca de imobiliária", prioridade Alta, pronto, e vai a um corretor do rodízio.
2. O proprietário envia a foto de um extrato: o Raio-X aparece no lead com taxa efetiva, prazos e ganho anual; a equipe confere e o lead passa para "Raio-X entregue".
3. O corretor clica no WhatsApp do cartão: a mensagem sai com nome, bairro e dor, e o contato fica no histórico.
4. Ao marcar "Contrato assinado", o relógio de 7 dias começa; passando do prazo, abre ticket do Comercial.
5. Os três documentos (contrato com repasse garantido, notificação de revogação e comunicado ao inquilino) saem preenchidos.
6. Um repasse feito fora do prazo gera a multa a favor do proprietário no demonstrativo.
7. Na Sala de guerra, uma dor registrada gera, pelo botão, 3 anúncios e 1 post no Calendário, sem nome de concorrente.
8. Nenhuma tela do App, do site ou do portal do corretor mostra nome de concorrente ou dados de autores de reclamações.
9. Textos novos do App aparecem em português, inglês e espanhol.
10. Testes: unitários do domínio (prazo de repasse, multa, lead pronto, prioridade), integração dos casos de uso e testes das telas (computador e celular). Nenhum teste existente pode quebrar.

## Forma de trabalho

1. Leia o repositório e me mostre um plano curto: arquivos a criar e alterar, migrações e ordem de entrega.
2. Entregue em fases, cada uma funcionando e testada:
   - Fase 1: origem do lead, catálogo de dores, formulário no App e no site, rodízio, WhatsApp e funil.
   - Fase 2: Raio-X com a Elora AI, documentos e relógio de 7 dias.
   - Fase 3: garantia de repasse no Financeiro, radar de dores e geração de campanhas, painel de resultados.
3. Ao fim de cada fase: o que foi feito, como testar e o que ficou pendente.