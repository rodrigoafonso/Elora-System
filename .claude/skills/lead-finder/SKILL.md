---
name: lead-finder
description: Encontra clientes em potencial a partir do site do usuário. Use quando ele digitar /lead-finder seguido do link do site. Coordena quatro etapas (coletor, montador-de-perfil, cacador-de-email, disparador) e para pedindo ok antes de gastar crédito da Apify ou enviar e-mail.
argument-hint: <link do seu site>
---

# Lead finder

Fale com o usuário sempre em português do Brasil, direto e sem enrolação.

O argumento é o link do site do usuário: `$ARGUMENTS`. Se vier vazio, peça o link e pare.

## Antes de começar

1. Confira se existe o arquivo `.env` na raiz do projeto com `APIFY_TOKEN`. Se não existir, mostre o
   `.claude/skills/lead-finder/.env.example`, explique onde pegar o token (Apify Console > Settings >
   API & Integrations) e pare.
2. Crie a pasta `leads/` se não existir. Ela está no `.gitignore`: os dados dos leads nunca vão para o GitHub.
3. Leia `leads/enviados.csv` e `leads/sair.csv` se existirem: essas pessoas nunca recebem mensagem de novo.

## As quatro etapas (nesta ordem)

Siga as instruções completas de cada uma na pasta dela. Ao terminar cada etapa, mostre o resultado ao
usuário (números e uma amostra) antes de seguir.

1. **coletor** (`.claude/skills/coletor/SKILL.md`): lê o site, propõe hashtags, palavras-chave e perfis de
   referência, escolhe os atores da Apify e mostra o custo. **PARE e peça ok** antes de rodar a Apify.
   Saída: `leads/bruto.json` (no máximo 300 perfis).
2. **montador-de-perfil** (`.claude/skills/montador-de-perfil/SKILL.md`): descarta quem não é cliente e
   extrai DOR, SONHO e OBJEÇÃO como citações literais com link. Saída: `leads/perfis.json`.
3. **cacador-de-email** (`.claude/skills/cacador-de-email/SKILL.md`): só e-mail publicado, com a fonte.
   Saída: `leads/lista.csv`.
4. **disparador** (`.claude/skills/disparador/SKILL.md`): escreve as mensagens, mostra TODAS, espera o
   usuário aprovar, editar ou cortar. **PARE e peça ok** e só envia quando ele disser "pode enviar".
   Saída: `leads/enviados.csv`.

## Regras que valem para todas as etapas

- Antes de qualquer coisa que gaste crédito (Apify) ou envie e-mail, pare e peça ok com o custo ou a lista.
- Só dados públicos. Nunca invente citação, e-mail, nome ou número.
- Descarte perfis que se declaram menores de 18 anos e perfis que pedem para não receber propaganda.
- Na primeira execução, rode com 10 perfis e mostre o resultado de cada etapa. Só aumente (até 300) depois
  que o usuário aprovar o teste.
- Se um script falhar, mostre o erro em uma linha e o que fazer; não tente contornar bloqueios de site.

## Primeira execução recomendada

```
/lead-finder https://seusite.com.br
```
O fluxo de teste com 10 perfis está em `.claude/skills/lead-finder/TESTE.md`.
