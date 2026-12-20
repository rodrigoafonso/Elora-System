# Conector MCP: Claude ⇄ Elora Partner OS

O back-end expõe um servidor **MCP** (Model Context Protocol) em `/mcp`. Com ele, o Claude consulta os dados da
imobiliária direto na conversa ("quais pedidos do Casa+ estão parados?", "quanto de margem entrou este mês?").

**Fase 1: somente leitura.** Nenhuma ferramenta altera dados.

## O que o Claude enxerga

| Ferramenta | O que devolve |
|---|---|
| `casamais_resumo` | Panorama: pedidos por status, abertos, urgentes, aguardando aprovação, serviços feitos com margem a receber, margem recebida (total e no mês), margem prevista, parceiros ativos, clientes em jornada, regras. |
| `casamais_listar_pedidos` | Pedidos de serviço, mais recentes primeiro. Filtros: `status`, `categoria`, `urgente`, `somente_abertos`, `limite` (1–200). |
| `casamais_ver_pedido` | Um pedido completo pelo código (`SV-1`). |
| `casamais_listar_parceiros` | Prestadores: categorias, comissão, cidades, prazo, WhatsApp. Filtros: `categoria`, `somente_ativos`. |
| `casamais_listar_clientes_em_jornada` | Compradores (180 dias) e locações (90 dias) a quem o Casa+ é oferecido. Filtro: `perfil`. |
| `casamais_ver_regras` | % do corretor, % do fundo Boa Ideia e taxa Plug & Play. |

Os dados são os mesmos da API REST (`/api/v1/casamais`), pelos mesmos casos de uso. A imobiliária (tenant) vem **sempre do
token**, nunca de um argumento: o Claude não consegue pedir dados de outra imobiliária.

### Próximas fases (propostas)

| Fase | O quê | Depende de |
|---|---|---|
| 1b — leitura do núcleo | `imoveis_listar`, `contratos_listar`, `cobrancas_em_atraso`, `extrato_participacao` | Migrar os módulos `imoveis` e `participacao` (as tabelas já existem: V1/V3). |
| 1c — indicadores do Dashboard | `dashboard_resumo` (taxa recebida, ocupação, funil, caixa) | Migrar a tela `central` do protótipo (hoje os dados dela vivem no navegador, não no banco). |
| 2 — ações com confirmação | `casamais_registrar_orcamento`, `casamais_aprovar_pedido`, `casamais_registrar_margem` | Login por usuário (OIDC) para registrar **quem** fez a ação; escopo `elora.escrita` separado. |

## Como funciona a autenticação

O Claude exige OAuth para conectores remotos. O back-end traz um servidor OAuth 2.1 mínimo, só para o conector:

1. O Claude chama `/mcp` sem token → recebe `401` com o endereço dos metadados (RFC 9728).
2. Lê `/.well-known/oauth-protected-resource/mcp` e `/.well-known/oauth-authorization-server` (RFC 8414).
3. Abre `/oauth/authorize` no navegador: uma tela da Elora pede a **chave de acesso** (`MCP_CHAVE_ACESSO`).
4. Com a chave certa, a tela devolve um código ao Claude, que o troca em `/oauth/token` (PKCE S256 + client secret).
5. O Claude recebe um token de acesso (1 h) e um de renovação (30 dias) e passa a chamar `/mcp`.

Proteções: PKCE obrigatório; cliente confidencial (sem cadastro dinâmico de clientes); retorno só para os callbacks do
Claude (e `localhost`, para Claude Code/Desktop); código de uso único; tokens assinados (HS256) com emissor, audiência
(`<url>/mcp`) e tipo conferidos; limite de 10 chaves erradas por IP a cada 15 min; cadeia de segurança separada da API REST.

**Revogar todos os acessos:** troque `MCP_SEGREDO` e reinicie. Tokens antigos deixam de valer na hora.

## Variáveis de ambiente (back-end)

| Variável | Exemplo | Observação |
|---|---|---|
| `MCP_HABILITADO` | `true` | Desligado por padrão. Ligado sem as demais variáveis, a aplicação **não sobe** (de propósito). |
| `MCP_URL_PUBLICA` | `https://elora-xxxx.a.run.app` | Origem pública, `https`, sem barra e sem caminho. É a base do endereço que vai no Claude. |
| `MCP_SEGREDO` | 32+ caracteres aleatórios | Assina os tokens. |
| `MCP_CLIENT_ID` | `elora-claude` | Vai no campo *OAuth Client ID* do Claude. |
| `MCP_CLIENT_SECRET` | 24+ caracteres aleatórios | Vai no campo *OAuth Client Secret* do Claude. |
| `MCP_CHAVE_ACESSO` | 20+ caracteres | Digitada na tela de autorização da Elora. |
| `MCP_TENANT` | `elora` | Imobiliária que o conector enxerga. |

Gerar valores aleatórios: `openssl rand -base64 36`. Em produção, guarde-os no **Secret Manager** e ligue ao serviço do
Cloud Run (`--set-secrets`), nunca em texto no repositório.

## Implantação no Cloud Run

O endereço do conector é **`MCP_URL_PUBLICA` + `/mcp`**. Duas formas:

- **Back-end como serviço próprio** (recomendado): `MCP_URL_PUBLICA` = URL do serviço do back-end; o conector fica em
  `https://<servico-backend>.run.app/mcp`. Não mexe no front-end.
- **Mesmo domínio do front-end**: o `frontend/nginx.conf` já encaminha `/mcp`, `/oauth/` e `/.well-known/oauth-*` ao
  back-end, repassando o `https` original. Nesse caso `MCP_URL_PUBLICA` = URL do front-end, e o nginx precisa alcançar o
  back-end (o `proxy_pass http://backend:8080` atual só resolve no docker-compose).

Exemplo (back-end como serviço próprio, segredos já criados no Secret Manager):

```bash
gcloud run deploy elora-backend --source backend --region southamerica-east1 \
  --set-env-vars MCP_HABILITADO=true,MCP_URL_PUBLICA=https://elora-backend-xxxx.a.run.app,MCP_CLIENT_ID=elora-claude,MCP_TENANT=elora \
  --set-secrets MCP_SEGREDO=mcp-segredo:latest,MCP_CLIENT_SECRET=mcp-client-secret:latest,MCP_CHAVE_ACESSO=mcp-chave-acesso:latest
```

## Conectar no Claude

1. **Configurações → Conectores (Plugins) → Adicionar conector personalizado.**
2. Nome: `Elora Partner OS`. URL: `https://<seu-dominio>/mcp`.
3. Em **Configurações avançadas**: *OAuth Client ID* = `MCP_CLIENT_ID`; *OAuth Client Secret* = `MCP_CLIENT_SECRET`.
4. Clique em **Conectar** → na tela da Elora, digite a `MCP_CHAVE_ACESSO` → **Autorizar**.

## Testar localmente

```bash
docker compose -f infra/docker-compose.yml up --build      # perfil dev já liga o MCP com valores de teste
curl -i -X POST http://localhost:8080/mcp                  # 401 + WWW-Authenticate com resource_metadata
```

Valores do perfil dev: client `elora-claude-dev` / `dev-somente-local-client-secret`, chave `dev-chave-de-acesso-local`.
O teste `McpApiIT` percorre o fluxo inteiro (descoberta → autorização → token → ferramentas).
