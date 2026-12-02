# Prédio da empresa em 3D e mapa de unidades (versão 87)

Pedido do Rodrigo: o prédio do Mapa da empresa deveria ter o visual do vídeo de referência (gravação de tela de 28/11: fundo escuro, fios de luz, objeto 3D girando ao lado de painéis de dados), e o mapa de unidades estava desorganizado.

## O que mudou

- **Prédio em 3D**, em canvas, sem biblioteca externa:
  - torre de fios luminosos (montantes e lajes), anel de dados no chão com fios subindo;
  - antena e letreiro ELORA;
  - cada unidade é uma caixa na cor do setor, com o nome na fachada;
  - pessoas são pontos brancos, robôs são pontos na cor do setor e quem está ativo pulsa;
  - cada atividade nova sobe do anel até a unidade como um pacote de luz.
- **Interação:** gira sozinho (para quem não pediu movimento reduzido), arrastar gira, a roda aproxima, botões ⟲ ⟳ + − ⌂ e setas do teclado. Passar o mouse mostra o andar, a unidade e quem está nela. Clicar numa unidade acende a mesma unidade no mapa ao lado, e o contrário também vale.
- **Mapa de unidades organizado** ao lado do prédio, na mesma ordem: Cobertura (05) até o Térreo, cada andar com as suas unidades, as contagens de pessoas, robôs e ativos, e os membros. Clicar num membro abre o rastro dele.
- Saíram a faixa de mascotes e os 8 cartões soltos de departamento, que repetiam a mesma informação fora da ordem do prédio. O botão "Escolher meu mascote" foi para o cabeçalho do prédio.

Testes: `docs/testes/pr3d.cjs` (14 verificações) e `mapa.cjs` atualizado. Os testes antigos do escritório 2D (`escritorio.cjs`, `mascote.cjs`) ficam obsoletos: eles conferiam a posição dos bonecos no desenho chapado, que deixou de existir.

## Versão 88: fios de trabalho

Pedido: "toda vez que alguém estiver trabalhando, mostrar o fio de luz do que ela está fazendo, de onde para onde".

- **Ao vivo:** cada pessoa com o sistema aberto liga a sua unidade (o setor dela) à unidade da tela em que está trabalhando, enquanto estiver lá. Exemplo: Caio (Comercial) abre o Financeiro → fio do Comercial até Locação e financeiro, com o rótulo "CAIO → LOCAÇÃO E FINANCEIRO" e pulsos de luz andando da origem ao destino. Quem usa o App sai da Recepção.
- **Ações:** cada ação registrada por uma pessoa (pelo nome) ou por um robô acende um fio forte por 12 segundos, da unidade de quem fez até o setor da ação. As últimas 8 ficam como fio fraco.
- **Lista "Trabalhando agora"** acima do mapa de unidades: quem, de onde → para onde, o quê e quando. Clicar numa linha destaca só aquele fio no prédio.

Teste: `docs/testes/fios.cjs` (8 verificações).
