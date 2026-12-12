# Estudo de Viabilidade do Terreno

App separado (artifact privado no claude.ai): https://claude.ai/artifact/V69b5ZYZnPZu8CfywkBmgW
Cópia do código: frontend/public/legacy/estudo-viabilidade.html · Teste: docs/testes/viabilidade.cjs (33 verificações).

## Onde os dados ficam
- Projetos: banco do artifact, `data/users/{id}` (privado de cada usuário).
- Documentos (PDF/imagem): armazenamento de arquivos do artifact (assets); o projeto guarda o id.
- Regras oficiais: coleção `regras` (leitura para quem abre, escrita só para editores). Cadastradas: Jacareí ZAP 1, ZAP 1 RC, ZAP 2, ZAP 2B, ZAC, ZAR, ZEC (Lei 6.848/2026); SJC ZM2 (LC 623/2019); APP (Lei 12.651/2012 e 14.285/2021); Código Civil art. 1.301.
- Leitura dos documentos: Claude da própria página (sample), com confiança e trecho por campo; só vale depois de confirmado.
- Nenhuma chave no código.

## Cálculos
- Projeção pela TO = A × TO; dentro dos recuos = (testada − 2·lateral) × (profundidade − frontal − fundos); projeção usada = menor das duas, limitada a A − área permeável.
- Computável básico = A × CA básico; máximo = A × CA máximo (outorga).
- Pavimentos pela altura = ⌊H ÷ altura por pavimento⌋ (3 m, estimativa editável).
- Cenários: térreo máximo, o pedido, potencial básico, com outorga.

## Pendências
- Anexo II da LUOS de Jacareí não lido por completo; recuos laterais e de fundos de Jacareí e o CA da ZAC/ZAR estão pendentes.
- Revisão da LPUOS de SJC em andamento.
- Patrimônio (IPHAN/CONDEPHAAT) sem base cadastrada: o app pergunta.
