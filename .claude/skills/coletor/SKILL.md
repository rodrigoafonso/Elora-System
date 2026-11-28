---
name: coletor
description: Primeira etapa do lead-finder. Lê o site do usuário, propõe hashtags, palavras-chave e perfis de referência, escolhe atores da Apify, mostra o custo, pede ok e coleta posts, comentários e perfis públicos do Instagram e do TikTok em leads/bruto.json.
---

# Coletor

## 1. Entender o negócio
Leia o site (WebFetch na página inicial e, se existirem, "sobre", "serviços" ou "produtos"). Escreva para o
usuário, em exatamente 3 linhas:
- o que ele vende;
- para quem (perfil do cliente);
- o problema que resolve.

## 2. Propor as buscas (e esperar aprovação)
Monte e mostre numa tabela:
- 8 a 15 **hashtags** em português usadas pelo cliente (não pela concorrência);
- 5 a 10 **palavras-chave** de busca;
- 3 a 8 **perfis de referência** do nicho (contas onde esse cliente comenta).
Peça para o usuário aprovar, cortar ou acrescentar. **Não siga sem a resposta.**

## 3. Escolher os atores da Apify e mostrar o custo
Para cada rede, procure na Apify Store os atores de posts, comentários e perfis:
```
python3 .claude/skills/coletor/scripts/apify.py loja "instagram hashtag"
python3 .claude/skills/coletor/scripts/apify.py loja "instagram comments"
python3 .claude/skills/coletor/scripts/apify.py loja "instagram profile"
python3 .claude/skills/coletor/scripts/apify.py loja "tiktok scraper"
python3 .claude/skills/coletor/scripts/apify.py loja "tiktok comments"
python3 .claude/skills/coletor/scripts/apify.py loja "tiktok profile"
```
O script lista nome, autor, se é da própria Apify, usuários nos últimos 30 dias e o modelo de preço.
Prefira o ator **oficial (autor apify)** e, se não houver, o **mais usado**. Para o preço exato:
```
python3 .claude/skills/coletor/scripts/apify.py preco <autor~ator>
```
Mostre ao usuário: ator escolhido por tarefa, o preço por 1.000 resultados (ou por evento), quantos
resultados vai pedir e o custo estimado total. **PARE e peça ok.**

## 4. Rodar (só depois do ok)
Para cada busca aprovada, rode com limite de resultados (comece com 10 perfis no teste; no máximo 300):
```
python3 .claude/skills/coletor/scripts/apify.py rodar <autor~ator> entrada.json --max 50 --saida leads/apify/<nome>.json --confirmado
```
`entrada.json` é o input do ator (veja o "input schema" na página do ator). Sem `--confirmado` o script
não roda.

## 5. Juntar em leads/bruto.json
```
python3 .claude/skills/coletor/scripts/normalizar.py leads/apify/*.json --max-perfis 300 --saida leads/bruto.json
```
O script junta Instagram e TikTok num formato único (perfil, rede, link, nome, bio, link na bio, se é
verificado, seguidores, posts e comentários com o link de cada um), remove duplicados e corta em 300.
Mostre: quantos perfis por rede, quantos posts e comentários, e 3 exemplos.

Regras: só conteúdo público; não use login de conta pessoal; não colete mensagens privadas; respeite o limite.
