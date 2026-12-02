# Roteiro de captação (versão 85)

Origem: um reel de marketing imobiliário com um passo a passo de captação com IA (tipo de imóvel e região, cliente ideal, perguntas de filtro). Na Elora, o sistema já sabe o que falta captar (falta de estoque), então os passos que o reel deixa para o corretor ficam automáticos.

## O que entrou

- **Faça agora** no topo da Captação (dono, gestor e corretor): a faixa com mais clientes esperando vira uma ação só, "Capte apartamento para alugar até R$ X em Bairro", com o botão "Abrir o roteiro".
- **Roteiro em 4 passos** para cada falta de estoque ("Como captar"):
  1. quem procurar (proprietário ideal);
  2. onde encontrar (só canais lícitos e públicos);
  3. mensagem pronta, com o número de clientes esperando, e botão de copiar;
  4. perguntas de filtro.
  Funciona sem IA (roteiro padrão). Com a Elora AI disponível, o botão "Deixar a Elora AI afinar o roteiro" gera uma versão própria, guardada em `config.cpRoteiros` até a faixa mudar.
- **Perguntas de filtro no imóvel mapeado** (6: decisor, prazo de 60 dias, preço de mercado, documentos, exclusividade, pronto para visita). O sistema classifica: 5 ou 6 = "Quente: capte agora"; 3 ou 4 = "Morno: marque a visita"; até 2 = "Frio: segue na cadência". A etiqueta aparece na lista e na fila.

Teste: `docs/testes/roteiro.cjs` (13 verificações).
