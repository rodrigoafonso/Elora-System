# Teste com 10 perfis

## Sem gastar nada (perfis fictícios)
```
bash .claude/skills/lead-finder/teste/rodar_teste.sh
```
Roda as quatro etapas com respostas da Apify simuladas (no formato dos atores de Instagram e TikTok) e sites
de teste servidos no próprio computador. Resultado esperado:
1. coletor: 10 perfis (7 Instagram, 3 TikTok);
2. montador: 4 descartados (concorrente, marca grande, menor de idade, robô), 6 com citação, e 1 citação
   não literal apagada pelo validador;
3. caçador: 4 com e-mail (bio, rodapé do site, página de contato, e-mail escrito como "[arroba]") e 2 "sem contato";
   e-mail de exemplo e nome de imagem são ignorados;
4. disparador: 4 mensagens dentro das regras e a simulação do envio.

## Primeira rodada de verdade
`/lead-finder https://seusite.com.br`, aprovando as buscas, e no passo da Apify pedir **10 perfis**
(`--max 10`). Conferir o resultado de cada etapa antes de subir para até 300.
