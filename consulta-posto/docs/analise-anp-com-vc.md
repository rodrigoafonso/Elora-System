# Análise: app oficial “ANP com VC – Postos” × Raio-X do Posto

Fonte: vídeo “Tutorial do aplicativo ANP com VC - Postos” (canal oficial da ANP, YouTube `wJSkFRgWpIo`) e a
página oficial do app (gov.br/anp, publicada em 13/07/2026). O YouTube bloqueia a leitura automática do vídeo a
partir de servidores; o conteúdo foi conferido na página oficial que acompanha o vídeo e no portal do app
(anpcomvcpostos.anp.gov.br, feito em Oracle APEX). Verificado em 02/12/2026.

## O que o app oficial mostra (segundo a ANP)

| Recurso do app oficial | Raio-X do Posto | Situação |
|---|---|---|
| Postos próximos pela localização ou por cidade, em lista ou mapa | Perto de mim (GPS ou CEP), lista e mapa, busca por cidade | ✅ tem |
| Busca por CNPJ | Busca por CNPJ (parcial, com/sem pontuação) | ✅ tem |
| Fiscalizações dos últimos 5 anos sobre **qualidade** e **quantidade** (bombas) | Histórico completo desde 2019 + indicador colorido | ✅ tem |
| Resultados das amostras do **PMQC** | Seção “Qualidade do combustível” com cada amostra e ensaio reprovado | ✅ **novo** |
| Detalhes: produtos, CNPJ, endereço, autorização | CNPJ, endereço, autorização, bandeira; produtos aparecem nas amostras | ⚠️ parcial (o cadastro aberto não lista produtos) |
| **Origem do combustível** (quem forneceu) | Distribuidoras registradas na coleta mais recente do PMQC | ✅ **novo** (aproximação; o oficial usa outra base) |
| Nota de 0 a 5 com cores vermelho→verde | Indicador próprio: Alerta / Atenção / Aprovado / Sem fiscalização recente | ✅ equivalente (regra própria publicada) |
| Denúncia, inclusive preço abusivo | Link para o canal oficial + relatos moderados no app | ✅ tem |

## O que o Raio-X tem e o oficial não

- **Modo abastecer**: aviso automático ao parar no posto, com checklist.
- **Compartilhar** a ficha do posto e “Mandar para a família”.
- Explicação de cada cor e do motivo do alerta, com data.
- Relatos de usuários separados dos registros oficiais.
- Funciona sem instalar nada.

## Melhorias feitas a partir desta análise

1. Amostras do PMQC (últimos 5 anos) em cada posto, seguindo a regra oficial de conformidade
   (“Orientações para análise dos dados abertos do PMQC”, ANP/SBQ, out/2026: Aspecto isolado não reprova etanol/diesel).
2. Amostra reprovada nos últimos 24 meses passa a gerar **Atenção**; amostra conforme conta como posto acompanhado
   (pode ser **Aprovado**).
3. “Origem do combustível”: distribuidoras registradas pela ANP na coleta mais recente.
4. **Verificador diário** (`npm run verificar`): confere as fontes na origem, reimporta, compara e gera relatório.

## Próximas melhorias sugeridas

- Destacar “bandeira na fachada ≠ distribuidora da coleta” como informação ao consumidor.
- Filtro “mostrar só Aprovados / esconder Alertas” na busca e no Perto de mim.
- Página “Ranking da cidade” (postos aprovados por município) para compartilhamento.
- App nativo (Android/iOS) para o Modo abastecer funcionar com a tela apagada.
