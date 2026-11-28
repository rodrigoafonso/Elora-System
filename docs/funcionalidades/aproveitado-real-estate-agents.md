# O que foi aproveitado de hoangtng/real-estate-agents (versão 73)

Repositório analisado: https://github.com/hoangtng/real-estate-agents (commit b35e143, 15/05/2026, licença MIT).
É um pacote de 12 personas e 12 roteiros (skills) para o Claude, voltado ao mercado americano (MLS, escrow, leis dos
EUA). Não tem código de aplicação. A maior parte já existia na Elora (avaliação de mercado, apresentação ao proprietário,
triagem de inquilino, conformidade, relocação). Foi adaptado ao Brasil:

| Ideia do repositório | Na Elora |
|---|---|
| Listing description writer (fórmula) | Prompt do "Escrever com a Elora AI" no anúncio: gancho, caráter, ambientes, números, bairro; sem "Bem-vindo"/"Este lindo" |
| Compliance audit / fair housing | `revisarAnuncio`: discriminação (Constituição art. 5º, Lei 7.716/89), promessas (CDC arts. 30, 37, 67), telefone/e-mail no texto (LGPD), superlativos, urgência artificial (CDC art. 39), autorização escrita (Lei 6.530/78 art. 20, III) e CRECI. Botão "Revisar o anúncio" no cadastro; posts que vão para a Central levam a revisão automática |
| Investment property underwriter | Imóveis > Análise de investimento: vacância e administração de no mínimo 8%, manutenção 1% (1,5% com 15+ anos), reserva, condomínio nos meses vagos, IPTU, ITBI e cartório, financiamento (Price), rendimento bruto e líquido, retorno sobre o dinheiro investido, cobertura da parcela, projeção de 5 anos e resumo para o cliente |
| Market report (absorption rate) | `absorcaoBairro`: meses de estoque por bairro (oferta ÷ negócios por mês nos últimos 6 meses) e condição do mercado, no Terminal e nas Páginas de bairro |
| Relocation welcome package | Parcerias de relocação > Kit de boas-vindas (Elora AI só com dados da carteira; não cita escolas nem distâncias inventadas) |

Não aproveitado: personas (a Elora já tem os robôs), CMA com comparáveis "de exemplo" (inventaria dados), SOW, oferta
e cronograma no padrão americano (a linha do tempo da venda no Brasil fica para uma próxima etapa).

Testes: `docs/testes/aproveita.cjs` (14 verificações, inclusive a conta do investimento conferida à mão).
