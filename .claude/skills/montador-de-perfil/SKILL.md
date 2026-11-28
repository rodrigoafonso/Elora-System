---
name: montador-de-perfil
description: Segunda etapa do lead-finder. Lê leads/bruto.json, descarta quem não tem cara de cliente e extrai DOR, SONHO e OBJEÇÃO como citações literais com o link do post. Salva leads/perfis.json.
---

# Montador de perfil

Leia `leads/bruto.json` em lotes de 25 perfis. Para cada perfil, leia a bio, as legendas dos posts e os
comentários (com o link de cada um).

## 1. Descartar
Marque `"descartado": true` e o motivo em uma frase quando o perfil for:
- concorrente (vende o mesmo que o usuário);
- marca grande, veículo de notícia, perfil institucional ou verificado com muitos seguidores sem cara de cliente;
- robô ou spam (só links, sorteios, "sigam", texto repetido);
- alguém que se declara menor de 18 anos;
- alguém que pede na bio para não receber propaganda ou contato comercial.

## 2. Extrair, só para quem sobrou
- **negocio**: em até 8 palavras, o que a pessoa faz ou de que é dona, só se a bio ou os posts disserem. Senão, "".
- **dor**: o problema que ela tem, ligado ao que o usuário vende.
- **sonho**: o que ela quer conseguir.
- **objecao**: o que a faz hesitar em comprar ou contratar.

Cada um dos três é um objeto `{"citacao": "...", "url": "..."}`:
- a citação é um **trecho copiado literalmente** (mesmas palavras, mesma grafia) do texto de um post ou
  comentário DESSE perfil, entre 4 e 40 palavras;
- `url` é o link do post ou comentário de onde veio;
- se não houver trecho que sirva, use `{"citacao": "", "url": ""}`. **Nunca invente, resuma nem corrija a frase.**

Formato de `leads/perfis.json`: a mesma lista de `bruto.json`, com os campos novos `descartado`, `motivo`,
`negocio`, `dor`, `sonho`, `objecao`.

## 3. Conferir (obrigatório)
```
python3 .claude/skills/montador-de-perfil/scripts/validar_citacoes.py leads/bruto.json leads/perfis.json
```
O script confere se cada citação existe exatamente no texto do link indicado. Citação que não confere é
apagada (fica vazia) e listada. Mostre ao usuário: quantos perfis, quantos descartados (por motivo), quantos
com pelo menos uma citação e 3 exemplos completos.
