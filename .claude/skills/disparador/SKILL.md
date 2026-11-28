---
name: disparador
description: Quarta etapa do lead-finder. Escreve uma mensagem curta para cada lead com e-mail começando pela frase exata da dor, mostra todas para aprovação e só envia pelo Gmail quando o usuário disser "pode enviar", no máximo 20 por dia, registrando em leads/enviados.csv.
---

# Disparador

## 1. Escrever
Para cada lead de `leads/perfis.json` com e-mail (não "sem contato") e com DOR preenchida, que não esteja em
`leads/enviados.csv` nem em `leads/sair.csv`, escreva em `leads/mensagens.json`:
`[{"perfil", "rede", "email", "assunto", "mensagem", "dor"}]`

Regras da mensagem (português, curta: no máximo 90 palavras):
- **começa com a frase exata da dor**, entre aspas, como a pessoa escreveu;
- uma frase ligando essa dor ao que o usuário vende (sem exagero e sem promessa);
- termina o corpo com **uma pergunta**;
- sem link, sem preço, sem "vi seu perfil", sem emoji em excesso;
- última linha, sempre: `Se não quiser receber mais, é só responder SAIR.`
- assunto curto (até 7 palavras), sem caixa alta e sem "urgente".
Lead sem DOR não recebe mensagem (diga quantos ficaram de fora por isso).

## 2. Conferir e mostrar TODAS
```
python3 .claude/skills/disparador/scripts/validar_mensagens.py leads/mensagens.json leads/perfis.json
```
Corrija o que o validador apontar. Depois mostre TODAS as mensagens ao usuário (para, assunto, texto) e
pergunte o que aprovar, editar ou cortar. Aplique as mudanças em `leads/mensagens.json` e valide de novo.

## 3. Antes de enviar: conectar o Gmail
Explique as duas formas e deixe o usuário escolher:
- **Senha de app do Google (envio automático por este script):** a conta precisa da verificação em duas
  etapas ativa. Em myaccount.google.com, procure "Senhas de app", crie uma para "lead-finder" e coloque no
  `.env`: `GMAIL_USER=seuemail@gmail.com` e `GMAIL_APP_PASSWORD=` (os 16 caracteres, sem espaços).
  A senha nunca vai para o GitHub.
- **Conector do Gmail no Claude:** cria as mensagens como **rascunhos** na sua caixa; você abre e envia.
  Mais seguro, porém manual.

## 4. Enviar (só depois de "pode enviar")
Primeiro simule:
```
python3 .claude/skills/disparador/scripts/enviar.py leads/mensagens.json --simular
```
Quando o usuário disser **"pode enviar"**:
```
python3 .claude/skills/disparador/scripts/enviar.py leads/mensagens.json --pode-enviar
```
O script envia no máximo **20 por dia** (conta o que já está em `leads/enviados.csv` com a data de hoje),
espera entre 3 e 7 minutos entre uma mensagem e outra, nunca envia duas vezes para o mesmo e-mail ou perfil,
pula quem está em `leads/sair.csv` e registra cada envio em `leads/enviados.csv` (data e hora, perfil, rede,
e-mail, assunto). Pode ser interrompido com Ctrl+C a qualquer momento.

## 5. Quem responder SAIR
Acrescente o e-mail em `leads/sair.csv` (uma linha por e-mail). Ele nunca mais recebe.
