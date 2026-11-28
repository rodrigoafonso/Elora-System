# Laboratório de negócios (versão 74)

Análises → Laboratório de negócios. Só o dono acessa.

Serve para testar uma ideia, um serviço novo ou um preço antes de gastar. O método foi adaptado do [founder-skill](https://github.com/Jakeschincariol/founder-skill) (licença MIT, Jake Schincariol).

| Aba | O que faz |
| --- | --- |
| Viabilidade | Conta do CFO: sobra por unidade, ponto de equilíbrio, margem na meta, ano 1 mês a mês, caixa necessário, mês em que o investimento volta e o quadro "E se" (preço −10%, volume −20%, custo variável +15%). Vem preenchida com os dados do sistema: aluguel médio × taxa de administração, participação do corretor, despesas e campanhas. Os números conferem com o `unit_economics.py` original. |
| Conselho | Três lentes avaliam a ideia, cada uma numa chamada separada à IA: Oferta ($100M Offers), Monopólio (De Zero a Um) e Produto (biografia de Steve Jobs). Cada lente dá nota, pontos fortes, riscos fatais, voto (aprova, aprova se ou passa), condições e a pergunta-chave. As lentes nunca falam como os autores. |
| Painel de clientes | De 20 a 40 pessoas simuladas, com perfil, renda, hábito e dúvida sorteados com semente fixa. São três públicos: proprietários, inquilinos e compradores. Cada pessoa é uma chamada à IA; o sistema nunca responde por ela. O resultado mostra a taxa de compra por perfil e por hábito, os motivos de quem passa e o que faria mudar de ideia. |
| Preço | Van Westendorp (PMC, OPP, IPP e PME) com as respostas do painel ou com respostas reais coladas. Os resultados conferem com o `van_westendorp.py`. |
| Veredito e plano | Lucrativo, Ainda não ou Incompleto, calculado por quatro verificações: cada unidade deixa dinheiro, o ano 1 dá lucro, o equilíbrio cabe na capacidade e pelo menos 25% do painel compraria. Gera o plano em .md. |

Os dados ficam em `config.laboratorio`. Teste: `docs/testes/laboratorio.cjs` (28 verificações).

## Versão 76: todo anúncio passa pelo painel

O painel de clientes do founder-skill agora testa cada anúncio, com 20 clientes simulados e cada pessoa numa chamada separada à IA.

- **Anúncio de imóvel:** há um botão "Testar com 20 clientes" no cadastro. Além disso, o teste roda sozinho sempre que o texto do anúncio é salvo novo ou alterado; salvar sem mudar o texto não testa de novo. O público é escolhido pela finalidade: compradores para venda, inquilinos para locação. O último resultado fica no imóvel (`anuncioTeste`).
- **Publicação do Marketing:** há um botão no editor, e todo pedido de aprovação dispara o teste. O resultado aparece na Central de aprovações, ao lado do texto. O público sai do campo Público do post: proprietários, inquilinos, compradores ou RHs de empresas (público novo).
- **Resultado mostrado:** quantos comprariam, os principais motivos de quem passa e o que faria mudar de ideia. É simulação: trate como teto.

Teste: `docs/testes/anuncioteste.cjs` (11 verificações).

## Versão 79: tela "Testar antes de gastar"

Fica em Marketing → Testar antes de gastar. Há atalhos no Meu dia e no Laboratório, e a tela está aberta aos gestores.

- **O que testar:** anúncio, roteiro de WhatsApp, oferta ou ideia nova.
- **Para quem:** inquilinos, compradores, proprietários ou RHs de empresas.
- **Como:** cola o texto e escolhe um dos três botões: Testar com 100 clientes, Teste rápido (20) ou Ouvir o conselho.
- **Resultado:** comprariam, talvez ("dá para virar") e não comprariam, a faixa de preço aceita (Van Westendorp), quem compra por perfil, por que os outros não compram e o que vira o talvez em compra. O conselho de três lentes aparece na mesma tela.
- **O painel do motor agora tem três respostas:** compra, talvez ou não (campo `decisao`). O tipo de texto muda o enquadramento: no roteiro de WhatsApp, "comprar" é responder e marcar visita.
- **Histórico:** os últimos 10 testes ficam em `config.testes`.

Teste: `docs/testes/testar.cjs` (12 verificações).
