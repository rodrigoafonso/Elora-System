# Sala Elora (v94)

**Onde:** Empresa → Sala Elora (aba ao lado do Mapa da empresa).

Chamada com os agentes de IA de cada setor: Elora AI (diretoria, conduz), Comercial, Marketing, Imóveis, Financeiro, Casa+, Gestão e Tecnologia.

- Rodrigo fala pelo microfone (ditado do Claude, capacidade `dictation`) ou escreve.
- Clicar num quadro direciona a pergunta só àquele agente; "Todos" deixa a Elora AI escolher de 1 a 3 agentes; "Rodada de status" faz cada setor responder em uma frase.
- Cada agente recebe só os dados do próprio setor (recorte de `contextoIA('equipe')`) e responde em até 3 frases, com números do sistema.
- Quem fala acende (contorno e boca animada), a legenda aparece embaixo e a fala é lida em voz alta (speechSynthesis, voz pt-BR com tom diferente por agente). Botão para desligar a voz.
- "Encerrar e gerar ata" salva em Reuniões a ata, os participantes, a conversa e as ações por setor.
- Sem IA na abertura, cada agente lê o número principal do setor.

Limites: não é vídeo real (os agentes são avatares animados); a chamada é de uma pessoa com os agentes, não entre pessoas; o microfone depende de o app oferecer o ditado (no app de desktop e celular pode não aparecer, e aí fica só o texto).

Teste: `docs/testes/sala.cjs` (11 verificações).

## Reunião por voz (v103)
- Abre em **Reunião por voz** (padrão) com botão grande de microfone; **Por texto** continua disponível, e o campo de texto funciona nos dois modos.
- Você fala; 1,6 s de silêncio fecha o microfone e envia. A frase aparece enquanto você fala.
- Os agentes respondem em áudio (voz pt-BR do aparelho, timbre por agente) com legenda.
- **Conversa contínua** (ligada): o microfone reabre sozinho quando os agentes terminam; se o app exigir toque, a sala pede "toque no microfone".
- Tocar no microfone enquanto um agente fala interrompe e passa a vez para você.
- Microfone: ditado do Claude quando a página oferece; senão, o reconhecimento de voz do navegador (Chrome/Edge); sem nenhum dos dois, só texto e os agentes seguem falando.
- Teste: docs/testes/sala-voz.cjs (14 verificações).
