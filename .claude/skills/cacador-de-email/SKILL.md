---
name: cacador-de-email
description: Terceira etapa do lead-finder. Procura o e-mail de contato que cada lead publicou (bio, botão de contato, link na bio, site da empresa) e gera leads/lista.csv com a fonte de cada e-mail.
---

# Caçador de e-mail

Rode:
```
python3 .claude/skills/cacador-de-email/scripts/cacar_emails.py leads/perfis.json --saida leads/lista.csv
```
O script, para cada perfil não descartado:
1. procura e-mail escrito na **bio** e no **botão de contato** (e-mail comercial público que o ator da Apify trouxe);
2. abre o **link na bio** (inclusive páginas de links como Linktree) e procura e-mail escrito na página;
3. se o link levar ao **site da empresa**, abre a página inicial (rodapé incluído) e até 3 páginas de contato
   (`/contato`, `/fale-conosco`, `/contact`, ou links da página inicial que tenham "contato" no texto);
4. aceita só e-mail **escrito** na página (texto ou `mailto:`), também na forma "nome [arroba] empresa.com";
5. descarta e-mails de exemplo, de imagens (`@2x.png`), de plataformas (wix, sentry) e "no-reply";
6. respeita o `robots.txt` de cada site e espera 1 segundo entre páginas do mesmo site.

Nunca adivinhe formato de e-mail (nome@empresa.com.br), nunca use lista comprada nem dado de vazamento.
Sem e-mail encontrado, o lead fica com "sem contato".

Colunas de `leads/lista.csv`: nome do perfil, rede, link, negócio, dor, sonho, objeção, e-mail, fonte do e-mail.

Mostre ao usuário: quantos leads com e-mail, quantos "sem contato", e a tabela dos que têm e-mail
(perfil, e-mail, fonte).
