# Portabilidade Elora: Fase 1 no protótipo (versão 83)

O prompt completo está em `portabilidade-prompt-original.md`. Antes de construir, quatro pontos foram ajustados:

1. **Promessa.** "Traga seu imóvel em até 7 dias" passou a ser "a Elora resolve toda a troca em 7 dias e assume a administração no fim do aviso prévio do contrato atual" (CDC, art. 37). O relógio de 7 dias mede o trabalho da Elora, da assinatura ao aceite.
2. **Garantia de repasse com multa.** Fica desligada por padrão (prazo de 5 dias úteis). Só deve ser ligada com conta bancária e conciliação funcionando.
3. **Raio-X do extrato.** Ficou para a Fase 2, com consentimento, uso só para o Raio-X e apagamento automático.
4. **Abatimento da multa de saída.** Desligado por padrão, com teto em R$.

## O que entrou

- **Coleção `portab`** (no Java, vira a tabela `lead_portabilidade`), com os campos da seção 1 do prompt e origem `troca_imobiliaria`.
  - **Pronta para o corretor** quando tem nome, WhatsApp, bairro, aluguel, pelo menos uma dor e quando quer trocar. Pronta, vai na hora ao corretor apto com menos portabilidades abertas.
  - **Prioridade alta** quando o proprietário quer trocar agora ou marcou repasse atrasado.
- **Catálogo de dores** com a resposta da Elora, editável pelos gestores (`config.ptDores`).
- **Clientes → Portabilidade:**
  - indicadores e quadro com as 10 etapas;
  - cartão com a etiqueta, o aluguel e a dor principal;
  - ficha com trilha, relógio da troca, mensagens dos dias 0, 1, 3, 7 e 14 com botão de WhatsApp e registro de envio, histórico, avançar e devolver, e perda com motivo.
- **Relógio:** o contrato assinado e mais de N dias sem aceite abrem ticket no Comercial.
- **Documentos** (Word, pela tela de documentos): contrato de administração (com a cláusula de garantia só se ela estiver ligada), notificação de revogação (Código Civil, arts. 682, 686 e 668, com o aviso prévio) e comunicado ao inquilino.
- **Configurar Portabilidade** (gestores): meta de dias, aviso prévio padrão, 1º mês sem taxa, abatimento com teto, garantia de repasse e prazo.
- **App Elora:**
  - card no Início do proprietário e também para quem ainda não tem cadastro;
  - tela da oferta com formulário e aceite LGPD;
  - card do locatário "Indique a Elora", com a confirmação obrigatória de que o proprietário aceitou ser contatado;
  - textos novos em português, inglês e espanhol.
- **Portal do corretor:** "Indicar portabilidade" (Programa Associados) e a lista das portabilidades dele.
- **Botão "Testar a oferta com 100 proprietários"**, que leva ao Testar antes de gastar.

O nome do concorrente fica só nas telas internas.

## Próximas fases

- **Fase 2:** Raio-X com a Elora AI (leitura de foto ou PDF do extrato, conferência, apagamento).
- **Fase 3:** garantia de repasse com multa no Financeiro (quando houver banco), página `/portabilidade` no site com UTM e painel de resultados por canal e por dor.
- **Repositório Java:** migrações do prompt (`lead_portabilidade`, `dores_catalogo`, `dores_mercado`, `raio_x`, `config_portabilidade`, `repasse_multas`).

Teste: `docs/testes/portab.cjs` (20 verificações).

## Versão 91: o proprietário preenche pelo WhatsApp
- Painel "WhatsApp do proprietário" no alto de Clientes → Portabilidade: botão (link wa.me para o WhatsApp da Elora) com a mensagem já montada em campos (nome, cidade e bairro, aluguel, quando quer trocar, o que está ruim, imobiliária atual opcional). Copiar o link, baixar o QR Code e copiar o código do botão para o site. Sem o WhatsApp da Elora cadastrado, o painel pede o número (gestores).
- "Colar mensagem recebida": o sistema lê a mensagem (com os rótulos do botão ou texto solto), mostra a prévia do que entendeu e cria a portabilidade com o canal "Botão de WhatsApp". Pronta, vai na hora ao corretor do rodízio, com a prioridade de sempre.
- Ficha incompleta: "Pedir os dados pelo WhatsApp" manda os campos ao próprio dono, já com o que se sabe.
- O nome da imobiliária atual continua só nas telas internas.
Teste: `docs/testes/ptzap.cjs` (10 verificações).

## Versão 92: o botão de WhatsApp no App Elora
- Proprietário: na tela da Portabilidade, "Mais rápido: pelo WhatsApp" fica acima do formulário (o formulário continua como alternativa); no cartão do Início, botão "Pelo WhatsApp".
- Inquilino: "Mande você mesmo, pelo WhatsApp" abre os contatos dele com a mensagem pronta e o botão da Elora dentro; o proprietário preenche se quiser. A indicação feita pela Elora (com o aceite do proprietário) continua. No cartão do Início, "Mandar ao meu proprietário".
- Corretor: em Clientes (App) e no portal (Meus leads), "Mandar o botão a um proprietário", com nome e CRECI na mensagem.
- Sem o WhatsApp da Elora cadastrado, nada disso aparece e o App mostra só o formulário. Textos em inglês e espanhol.
Teste: `docs/testes/ptzapp.cjs` (10 verificações).
