# ADR 0006 — Conector MCP para o Claude, com OAuth próprio e sem estado

**Status:** aceito · **Data:** 2026-12-20

**Contexto.** Queremos consultar o Elora Partner OS de dentro do Claude (conector personalizado). O Claude exige OAuth em
conectores remotos e ainda não há provedor OIDC em produção.

**Decisão.**
- Endpoint `/mcp` no próprio back-end, transporte *Streamable HTTP* em modo sem estado (JSON por requisição, sem sessão
  nem SSE): combina com o Cloud Run e escala como o resto da API.
- Protocolo escrito à mão (JSON-RPC 2.0, ~150 linhas) em vez de um SDK: menos dependências, sem acoplamento a versões
  pré-1.0 de bibliotecas de MCP, e o código segue as camadas do projeto (ferramentas chamam os casos de uso existentes).
- Servidor OAuth 2.1 mínimo (PKCE S256, cliente confidencial, sem registro dinâmico) com tokens JWT HS256 assinados por
  `MCP_SEGREDO`. Liberação por uma chave de acesso digitada numa tela da Elora.
- Desligado por padrão (`MCP_HABILITADO`); cadeia de segurança própria, sem tocar na autenticação da API REST.
- Fase 1 somente leitura.

**Consequências.** Funciona hoje, sem provedor de identidade. Limites conhecidos: uma chave por imobiliária (não há
usuário individual no token), revogação só global (trocar o segredo), limite de tentativas por instância. Quando o OIDC
entrar, o servidor de autorização pode passar a ser o provedor (os metadados RFC 9728 apontam para ele) e as ações de
escrita passam a registrar o usuário.
