package br.com.elora.platform.mcp.api;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.crypto.MACVerifier;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.ParseException;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

/**
 * Emite e confere os tokens do conector MCP (JWT assinado com HMAC-SHA256).
 * Tudo sem estado no banco: qualquer instância do Cloud Run confere qualquer token.
 * Tipos: "code" (5 min, uso único), "access" (1 h) e "refresh" (30 dias, renovado a cada uso).
 */
public class TokensMcp {
    public static final String ESCOPO = "elora.leitura";
    public static final Duration VIDA_CODIGO = Duration.ofMinutes(5);
    public static final Duration VIDA_ACESSO = Duration.ofHours(1);
    public static final Duration VIDA_RENOVACAO = Duration.ofDays(30);

    private final McpPropriedades props;
    private final SecretKey chave;
    /** Códigos já trocados (por instância): impede reuso dentro dos 5 minutos de validade. */
    private final Map<String, Instant> codigosUsados = new ConcurrentHashMap<>();

    public TokensMcp(McpPropriedades props) {
        this.props = props;
        this.chave = new SecretKeySpec(sha256(props.segredo()), "HmacSHA256");
    }

    public SecretKey chave() {
        return chave;
    }

    public record Codigo(String tenant, String clientId, String redirectUri, String desafioPkce) {}

    public record Renovacao(String tenant, String clientId) {}

    public String emitirCodigo(Codigo c) {
        return assinar("code", VIDA_CODIGO, Map.of("tenant", c.tenant(), "client_id", c.clientId(), "redirect_uri", c.redirectUri(),
                "code_challenge", c.desafioPkce()), props.urlPublica());
    }

    public String emitirAcesso(String tenant, String clientId) {
        return assinar("access", VIDA_ACESSO, Map.of("tenant", tenant, "client_id", clientId, "scope", ESCOPO), props.urlMcp());
    }

    public String emitirRenovacao(String tenant, String clientId) {
        return assinar("refresh", VIDA_RENOVACAO, Map.of("tenant", tenant, "client_id", clientId), props.urlPublica());
    }

    /** Confere um código de autorização e o marca como usado. */
    public Optional<Codigo> trocarCodigo(String token) {
        return conferir(token, "code").filter(c -> marcarUsado(c.getJWTID(), c.getExpirationTime().toInstant()))
                .map(c -> new Codigo(texto(c, "tenant"), texto(c, "client_id"), texto(c, "redirect_uri"), texto(c, "code_challenge")));
    }

    public Optional<Renovacao> conferirRenovacao(String token) {
        return conferir(token, "refresh").map(c -> new Renovacao(texto(c, "tenant"), texto(c, "client_id")));
    }

    private String assinar(String tipo, Duration vida, Map<String, String> dados, String audiencia) {
        Instant agora = Instant.now();
        JWTClaimsSet.Builder b = new JWTClaimsSet.Builder().issuer(props.urlPublica()).audience(audiencia).subject("claude")
                .jwtID(UUID.randomUUID().toString()).issueTime(Date.from(agora)).expirationTime(Date.from(agora.plus(vida))).claim("typ", tipo);
        dados.forEach(b::claim);
        SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), b.build());
        try {
            jwt.sign(new MACSigner(chave));
        } catch (JOSEException e) {
            throw new IllegalStateException("Falha ao assinar o token do conector.", e);
        }
        return jwt.serialize();
    }

    private Optional<JWTClaimsSet> conferir(String token, String tipo) {
        if (token == null || token.isBlank()) return Optional.empty();
        try {
            SignedJWT jwt = SignedJWT.parse(token);
            if (!JWSAlgorithm.HS256.equals(jwt.getHeader().getAlgorithm()) || !jwt.verify(new MACVerifier(chave))) return Optional.empty();
            JWTClaimsSet c = jwt.getJWTClaimsSet();
            boolean valido = tipo.equals(c.getStringClaim("typ")) && props.urlPublica().equals(c.getIssuer())
                    && c.getExpirationTime() != null && c.getExpirationTime().toInstant().isAfter(Instant.now());
            return valido ? Optional.of(c) : Optional.empty();
        } catch (ParseException | JOSEException e) {
            return Optional.empty();
        }
    }

    private boolean marcarUsado(String jti, Instant expira) {
        Instant agora = Instant.now();
        codigosUsados.values().removeIf(e -> e.isBefore(agora));
        return jti != null && codigosUsados.putIfAbsent(jti, expira) == null;
    }

    private static String texto(JWTClaimsSet c, String nome) {
        Object v = c.getClaim(nome);
        return v == null ? null : v.toString();
    }

    static byte[] sha256(String s) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Comparação em tempo constante (não vaza, pelo tempo de resposta, quantos caracteres batem). */
    static boolean iguais(String a, String b) {
        return a != null && b != null && MessageDigest.isEqual(sha256(a), sha256(b));
    }
}
