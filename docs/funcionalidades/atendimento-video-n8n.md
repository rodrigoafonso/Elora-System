# Atendimento Elora AI, vídeo do imóvel e motor 24 h (versão 89)

Entraram só as ideias que passaram na nota de corte (60) no painel de 50 clientes treinados como reais, e só com a segmentação que fez a nota passar: vídeo vertical (69 no público certo) e Elora AI no WhatsApp (65). Ficaram de fora: condomínio vigiado (59), painel do anúncio (52), clube de vantagens (49) e rede de imobiliárias (42). Do infográfico "Claude + n8n + Twenty", entrou o n8n como motor 24 h; o Twenty não (a Elora já tem o CRM).

## Atendimento Elora AI (CRM → Atendimento Elora AI)
- Roteiro: 1ª mensagem diz quem fala, o corretor (nome, CRECI, WhatsApp), que CORRETOR chama ele e que nunca se pede CPF nem dinheiro antes da visita → alugar, comprar ou investir e cidade → valor total por mês (com condomínio e IPTU), prazo, pet e escada → só as opções que cabem; se nada cabe, diz a verdade e liga o aviso de imóvel novo → garantia em uma frase (sem fiador, autônomo com extrato, restrição no nome na visita) → o cliente diz dia e período, o sistema acha 2 horários livres do corretor → visita na Agenda e lead no funil.
- Investidor vai direto ao corretor. CORRETOR cria tarefa com prazo de 15 min. Áudio recebe o roteiro de resposta em áudio. SAIR encerra. "Pesquisando, sem pressa" liga o aviso mensal.
- Nota de 0 a 100 por conversa (quente a partir de 70) e "Faça agora" com os quentes.
- Acompanhamento: uma mensagem só, 2 dias depois da última fala do cliente, e para.
- Sem a API oficial do WhatsApp, o roteiro roda na tela: a equipe testa e o corretor copia cada resposta. Coleção nova `atend`.

## Vídeo do imóvel (cadastro do imóvel → Roteiro do vídeo; Marketing → Faça agora)
- Roteiro de 40 s em 5 cenas, com público (cidade e renda mínima de 3× o total), selos (pet, térreo, sem fiador, aceita autônomo), preço total na 1ª tela, metragem por cômodo, distâncias, data, corretor e "confira o CRECI".
- Segurança: imóvel vago sem número da casa; ocupado sem interior; alto padrão (venda a partir de R$ 1,5 mi ou aluguel a partir de R$ 8 mil) sem número, planta e quadro de luz na versão pública. Versão leve: foto + áudio de 20 s.
- Fluxo: roteiro → link do vídeo gravado → proprietário aprova (WhatsApp) → Reels vai para a Central de aprovações. Campo `video` no imóvel.

## Motor 24 h (Integrações)
Os 4 fluxos do n8n, na ordem: captura de leads, agendamento de visita, acompanhamento, atendimento no WhatsApp (depende do CNPJ). Mesmas regras do sistema.

Teste: `docs/testes/atend.cjs` (23 verificações). Observação: `aprov.cjs` tem 1 falha ("aprovações reaparecem depois de recarregar") que já acontecia na versão 88.
