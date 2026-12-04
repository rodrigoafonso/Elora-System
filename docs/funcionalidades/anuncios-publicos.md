# Anúncios públicos confiáveis (versão 90)

Pedido: dados de imóveis claros, confiáveis e fáceis de encontrar e interpretar por pessoas, buscadores e assistentes de IA, sem inventar dados, sem publicar dados pessoais e com cautela no consórcio. Aplicado no protótipo; nada foi publicado em site externo nem enviado a outra plataforma.

## Dados organizados (`anFicha`)
Os mesmos campos para todo imóvel: código, título, tipo, finalidade, bairro, cidade, endereço (só se o cadastro permite), aluguel, venda (ou "sob consulta"), condomínio, IPTU, área, área total, dormitórios, suítes, banheiros, vagas, disponibilidade (disponível, com proposta, alugado, vendido), condições de compra, consórcio, características, texto, fonte dos dados, data da última conferência, data de publicação e vídeo. Campo vazio fica nulo e aparece "a informar".

Campos novos no cadastro do imóvel: `fonteAnuncio` (captação própria, proprietário, incorporadora, imobiliária parceira), `consorcioSit` (não verificado, aceita carta contemplada, não aceita) e `consorcioEm`. A data da conferência reaproveita `confirmadoEm` (a confirmação de 30 dias que já existia).

## Revisão, publicação e origem (Imóveis → Anúncios públicos)
- Publicar exige: autorização escrita, recebimento aceito, fonte, tipo, bairro e cidade, preço, área (menos terreno) e conferência há no máximo 30 dias. Sem isso, o botão não aparece e a lista diz o que falta.
- Ações: Revisar (prévia do que vai para a página, com o histórico), Confirmei hoje, Publicar, Despublicar (motivo obrigatório), Baixar a página (HTML) e Baixar sitemap.xml (com o site configurado).
- "Faça agora": publicado com dados vencidos ou que deixou de estar disponível.
- Histórico em `imoveis.pub.hist` (quem, quando, o quê). Nunca vão para a página: nome, telefone e documentos de proprietário e inquilino, chave, códigos de luz e água, matrícula.

## Página pública (`anPaginaHTML`)
Título e descrição claros, endereço próprio `/imovel/{código}` como canônico (quando o site está configurado), Open Graph, `robots` noindex quando não publicado, sem site ou indisponível. Dados estruturados schema.org `RealEstateListing` só com o que está visível (preço, área, dormitórios, cidade, datas) e só para imóvel disponível. Rodapé com fonte e data da conferência.

## Consórcio
Por padrão "compatibilidade com consórcio não verificada". "Aceita carta contemplada" só com data de conferência. A página, a ficha impressa e o Atendimento Elora AI avisam que depende da administradora e que a Elora não garante contemplação, aceitação, lance vencedor nem prazo.

## Simuladores
Cálculos preservados. Entraram as premissas, a data e o aviso de projeção ilustrativa no simulador de financiamento, na capacidade de compra do Banco de compradores e na Análise de investimento.

## Assistentes de IA
Integrações mostra "Assistentes de IA: não conectado". Nenhum feed, conector ou servidor MCP foi criado.

Teste: `docs/testes/anuncios.cjs` (20 verificações).

Também nesta versão: o roteiro de vídeo da versão 89 gravava um objeto no campo `video` (que já era o link do vídeo). Passou a usar `videoRot` para a etapa e `video` para o link.
