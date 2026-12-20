package br.com.elora.platform.mcp.api;

import jakarta.servlet.http.HttpServletRequest;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Base64;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * Servidor de autorização OAuth 2.1 mínimo, só para o conector MCP do Claude.
 * <ul>
 *   <li>Metadados: RFC 9728 (recurso protegido) e RFC 8414 (servidor de autorização).</li>
 *   <li>Fluxo: authorization code + PKCE S256, cliente confidencial (client_id e client_secret colados no Claude).</li>
 *   <li>Liberação: tela da Elora onde o gestor digita a chave de acesso; sem cadastro dinâmico de clientes.</li>
 * </ul>
 */
@RestController
@ConditionalOnProperty(prefix = "elora.mcp", name = "habilitado", havingValue = "true")
public class OAuthController {
    private static final List<String> PADRAO_REDIRECIONAMENTOS = List.of("https://claude.ai/api/mcp/auth_callback", "https://claude.com/api/mcp/auth_callback");
    private static final int MAX_FALHAS_POR_IP = 10;
    private static final int MAX_FALHAS_GERAL = 100;
    private static final Duration JANELA_FALHAS = Duration.ofMinutes(15);

    private final McpPropriedades props;
    private final TokensMcp tokens;
    private final Map<String, Deque<Instant>> falhas = new ConcurrentHashMap<>();

    public OAuthController(McpPropriedades props, TokensMcp tokens) {
        this.props = props;
        this.tokens = tokens;
    }

    // ---------- Metadados ----------
    @GetMapping(path = {"/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp"}, produces = MediaType.APPLICATION_JSON_VALUE)
    public Map<String, Object> recursoProtegido() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("resource", props.urlMcp());
        m.put("authorization_servers", List.of(props.urlPublica()));
        m.put("scopes_supported", List.of(TokensMcp.ESCOPO));
        m.put("bearer_methods_supported", List.of("header"));
        m.put("resource_name", "Elora Partner OS");
        return m;
    }

    @GetMapping(path = {"/.well-known/oauth-authorization-server", "/.well-known/openid-configuration"}, produces = MediaType.APPLICATION_JSON_VALUE)
    public Map<String, Object> servidorDeAutorizacao() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("issuer", props.urlPublica());
        m.put("authorization_endpoint", props.urlPublica() + "/oauth/authorize");
        m.put("token_endpoint", props.urlPublica() + "/oauth/token");
        m.put("response_types_supported", List.of("code"));
        m.put("grant_types_supported", List.of("authorization_code", "refresh_token"));
        m.put("code_challenge_methods_supported", List.of("S256"));
        m.put("token_endpoint_auth_methods_supported", List.of("client_secret_post", "client_secret_basic"));
        m.put("scopes_supported", List.of(TokensMcp.ESCOPO));
        return m;
    }

    // ---------- Autorização (tela da Elora) ----------
    @GetMapping(path = "/oauth/authorize", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> telaDeAutorizacao(@RequestParam MultiValueMap<String, String> q) {
        Optional<String> erro = validarPedido(q);
        if (erro.isPresent()) return html(HttpStatus.BAD_REQUEST, Tela.erro(erro.get()));
        return html(HttpStatus.OK, Tela.formulario(q.toSingleValueMap(), null));
    }

    @PostMapping(path = "/oauth/authorize", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
    public ResponseEntity<String> autorizar(@RequestParam MultiValueMap<String, String> f, HttpServletRequest req) {
        Optional<String> erro = validarPedido(f);
        if (erro.isPresent()) return html(HttpStatus.BAD_REQUEST, Tela.erro(erro.get()));
        String ip = Optional.ofNullable(req.getRemoteAddr()).orElse("?");
        if (bloqueado(ip)) return html(HttpStatus.TOO_MANY_REQUESTS, Tela.erro("Muitas tentativas erradas. Aguarde 15 minutos e tente de novo."));

        Map<String, String> p = f.toSingleValueMap();
        String redirect = p.get("redirect_uri");
        if (!"autorizar".equals(p.get("acao"))) {
            return redirecionar(redirect, Map.of("error", "access_denied", "state", p.getOrDefault("state", "")));
        }
        if (!TokensMcp.iguais(p.get("chave"), props.chaveAcesso())) {
            registrarFalha(ip);
            return html(HttpStatus.UNAUTHORIZED, Tela.formulario(p, "Chave de acesso incorreta."));
        }
        String codigo = tokens.emitirCodigo(new TokensMcp.Codigo(props.tenant(), p.get("client_id"), redirect, p.get("code_challenge")));
        return redirecionar(redirect, Map.of("code", codigo, "state", p.getOrDefault("state", "")));
    }

    // ---------- Token ----------
    @PostMapping(path = "/oauth/token", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Map<String, Object>> token(@RequestParam MultiValueMap<String, String> f,
                                                     @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        Map<String, String> p = f.toSingleValueMap();
        String[] cliente = credenciaisDoCliente(authorization, p);
        if (!TokensMcp.iguais(cliente[0], props.clientId()) || !TokensMcp.iguais(cliente[1], props.clientSecret())) {
            return erroToken(HttpStatus.UNAUTHORIZED, "invalid_client", "Credenciais do cliente inválidas.");
        }
        String tipo = p.getOrDefault("grant_type", "");
        if ("authorization_code".equals(tipo)) {
            Optional<TokensMcp.Codigo> c = tokens.trocarCodigo(p.get("code"));
            if (c.isEmpty() || !c.get().clientId().equals(cliente[0]) || !c.get().redirectUri().equals(p.get("redirect_uri"))
                    || !pkceConfere(p.get("code_verifier"), c.get().desafioPkce())) {
                return erroToken(HttpStatus.BAD_REQUEST, "invalid_grant", "Código inválido, vencido ou já usado.");
            }
            return emitir(c.get().tenant(), cliente[0]);
        }
        if ("refresh_token".equals(tipo)) {
            Optional<TokensMcp.Renovacao> r = tokens.conferirRenovacao(p.get("refresh_token"));
            if (r.isEmpty() || !r.get().clientId().equals(cliente[0])) {
                return erroToken(HttpStatus.BAD_REQUEST, "invalid_grant", "Token de renovação inválido ou vencido.");
            }
            return emitir(r.get().tenant(), cliente[0]);
        }
        return erroToken(HttpStatus.BAD_REQUEST, "unsupported_grant_type", "Use authorization_code ou refresh_token.");
    }

    // ---------- Apoio ----------
    private Optional<String> validarPedido(MultiValueMap<String, String> q) {
        Map<String, String> p = q.toSingleValueMap();
        if (!"code".equals(p.get("response_type"))) return Optional.of("Pedido inválido: response_type deve ser \"code\".");
        if (!TokensMcp.iguais(p.get("client_id"), props.clientId())) {
            return Optional.of("Cliente desconhecido. Confira o Client ID nas configurações avançadas do conector no Claude.");
        }
        if (!redirecionamentoPermitido(p.get("redirect_uri"))) return Optional.of("Endereço de retorno não autorizado.");
        if (p.get("code_challenge") == null || !"S256".equals(p.get("code_challenge_method"))) {
            return Optional.of("Pedido inválido: PKCE (S256) é obrigatório.");
        }
        String recurso = p.get("resource");
        if (recurso != null && !recurso.replaceAll("/+$", "").equals(props.urlMcp()) && !recurso.replaceAll("/+$", "").equals(props.urlPublica())) {
            return Optional.of("Recurso desconhecido: " + recurso);
        }
        return Optional.empty();
    }

    boolean redirecionamentoPermitido(String uri) {
        if (uri == null || uri.isBlank()) return false;
        List<String> lista = props.redirecionamentos().isEmpty() ? PADRAO_REDIRECIONAMENTOS : props.redirecionamentos();
        if (lista.contains(uri)) return true;
        try { // RFC 8252: aplicativos locais (Claude Code, Claude Desktop) usam http://localhost:<porta qualquer>
            URI u = URI.create(uri);
            return "http".equals(u.getScheme()) && ("localhost".equals(u.getHost()) || "127.0.0.1".equals(u.getHost()))
                    && u.getUserInfo() == null && u.getFragment() == null;
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private static boolean pkceConfere(String verificador, String desafio) {
        if (verificador == null || desafio == null || verificador.length() < 43 || verificador.length() > 128) return false;
        String calculado = Base64.getUrlEncoder().withoutPadding().encodeToString(TokensMcp.sha256(verificador));
        return MessageDigest.isEqual(calculado.getBytes(StandardCharsets.US_ASCII), desafio.getBytes(StandardCharsets.US_ASCII));
    }

    private static String[] credenciaisDoCliente(String authorization, Map<String, String> p) {
        if (authorization != null && authorization.regionMatches(true, 0, "Basic ", 0, 6)) {
            try {
                String par = new String(Base64.getDecoder().decode(authorization.substring(6).strip()), StandardCharsets.UTF_8);
                int i = par.indexOf(':');
                if (i > 0) {
                    return new String[] {URLDecoder.decode(par.substring(0, i), StandardCharsets.UTF_8),
                            URLDecoder.decode(par.substring(i + 1), StandardCharsets.UTF_8)};
                }
            } catch (IllegalArgumentException ignorado) {
                // cai para os parâmetros do formulário
            }
        }
        return new String[] {p.get("client_id"), p.get("client_secret")};
    }

    private ResponseEntity<Map<String, Object>> emitir(String tenant, String clientId) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("access_token", tokens.emitirAcesso(tenant, clientId));
        m.put("token_type", "Bearer");
        m.put("expires_in", TokensMcp.VIDA_ACESSO.toSeconds());
        m.put("refresh_token", tokens.emitirRenovacao(tenant, clientId));
        m.put("scope", TokensMcp.ESCOPO);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).header(HttpHeaders.PRAGMA, "no-cache").body(m);
    }

    private static ResponseEntity<Map<String, Object>> erroToken(HttpStatus status, String erro, String descricao) {
        return ResponseEntity.status(status).cacheControl(CacheControl.noStore()).body(Map.of("error", erro, "error_description", descricao));
    }

    private static ResponseEntity<String> redirecionar(String redirect, Map<String, String> params) {
        UriComponentsBuilder b = UriComponentsBuilder.fromUriString(redirect);
        params.forEach((k, v) -> {
            if (!v.isEmpty()) b.queryParam(k, v);
        });
        return ResponseEntity.status(HttpStatus.FOUND).location(b.encode().build().toUri()).cacheControl(CacheControl.noStore()).build();
    }

    private static ResponseEntity<String> html(HttpStatus status, String corpo) {
        return ResponseEntity.status(status).contentType(new MediaType(MediaType.TEXT_HTML, StandardCharsets.UTF_8)).cacheControl(CacheControl.noStore())
                .header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
                .header("Referrer-Policy", "no-referrer").body(corpo);
    }

    private boolean bloqueado(String ip) {
        Instant limite = Instant.now().minus(JANELA_FALHAS);
        falhas.values().forEach(d -> {
            synchronized (d) {
                d.removeIf(t -> t.isBefore(limite));
            }
        });
        falhas.values().removeIf(d -> d.isEmpty());
        int geral = falhas.values().stream().mapToInt(Deque::size).sum();
        Deque<Instant> doIp = falhas.get(ip);
        return geral >= MAX_FALHAS_GERAL || (doIp != null && doIp.size() >= MAX_FALHAS_POR_IP);
    }

    private void registrarFalha(String ip) {
        Deque<Instant> d = falhas.computeIfAbsent(ip, k -> new ArrayDeque<>());
        synchronized (d) {
            d.addLast(Instant.now());
        }
    }

    /** Páginas HTML da autorização (sem JavaScript; todo texto vindo da URL é escapado). */
    static final class Tela {
        private static final List<String> OCULTOS = List.of("response_type", "client_id", "redirect_uri", "code_challenge", "code_challenge_method", "state", "scope", "resource");

        private Tela() {}

        static String formulario(Map<String, String> p, String erro) {
            StringBuilder ocultos = new StringBuilder();
            for (String k : OCULTOS) {
                String v = p.get(k);
                if (v != null) ocultos.append("<input type=\"hidden\" name=\"").append(k).append("\" value=\"").append(esc(v)).append("\">");
            }
            String destino = esc(URI.create(p.get("redirect_uri")).getHost());
            return pagina("""
                    <h1>Conectar o Claude ao Elora Partner OS</h1>
                    <p>O Claude (<b>%s</b>) está pedindo acesso de <b>somente leitura</b> aos dados do Elora Casa+: pedidos de serviço,
                    parceiros, clientes em jornada e regras de repasse.</p>
                    %s
                    <form method="post" action="/oauth/authorize">%s
                      <label for="chave">Chave de acesso da Elora</label>
                      <input id="chave" name="chave" type="password" autocomplete="current-password" required autofocus>
                      <div class="acoes">
                        <button type="submit" name="acao" value="autorizar">Autorizar</button>
                        <button type="submit" name="acao" value="negar" formnovalidate class="sec">Negar</button>
                      </div>
                    </form>
                    <p class="nota">O acesso vale 30 dias sem uso e pode ser revogado trocando o MCP_SEGREDO do servidor.</p>
                    """.formatted(destino, erro == null ? "" : "<p class=\"erro\">" + esc(erro) + "</p>", ocultos));
        }

        static String erro(String mensagem) {
            return pagina("<h1>Não foi possível conectar</h1><p class=\"erro\">" + esc(mensagem) + "</p>");
        }

        private static String pagina(String corpo) {
            return """
                    <!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
                    <title>Elora Partner OS · Conectar o Claude</title><style>
                    body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f5f3ee;color:#1d2a35;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center}
                    main{background:#fff;max-width:440px;width:100%%;padding:32px;border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.08)}
                    h1{font-size:20px;margin:0 0 12px}p{line-height:1.5}label{display:block;font-weight:600;margin:18px 0 6px}
                    input[type=password]{width:100%%;box-sizing:border-box;padding:10px 12px;border:1px solid #c9c4b8;border-radius:8px;font-size:15px}
                    .acoes{display:flex;gap:10px;margin-top:18px}button{flex:1;padding:11px;border:0;border-radius:8px;font-size:15px;font-weight:600;cursor:pointer;background:#1d2a35;color:#fff}
                    button.sec{background:#e9e5dc;color:#1d2a35}.erro{color:#b3261e;font-weight:600}.nota{font-size:13px;color:#5d6770}
                    </style></head><body><main>%s</main></body></html>""".formatted(corpo);
        }

        static String esc(String s) {
            StringBuilder b = new StringBuilder(s.length());
            for (char c : s.toCharArray()) {
                switch (c) {
                    case '&' -> b.append("&amp;");
                    case '<' -> b.append("&lt;");
                    case '>' -> b.append("&gt;");
                    case '"' -> b.append("&quot;");
                    case '\'' -> b.append("&#39;");
                    default -> b.append(c);
                }
            }
            return b.toString();
        }
    }
}
