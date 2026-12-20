package br.com.elora.platform.mcp.infrastructure;

import br.com.elora.platform.casamais.application.CasaMaisCasosDeUso;
import br.com.elora.platform.mcp.api.FerramentasMcp;
import br.com.elora.platform.mcp.api.McpPropriedades;
import br.com.elora.platform.mcp.api.TokensMcp;
import br.com.elora.platform.shared.domain.Relogio;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;

/**
 * Liga o conector MCP: só existe com {@code elora.mcp.habilitado=true}.
 * Tem a própria cadeia de segurança (ordem 1), separada da cadeia da API REST: o token aceito em /mcp
 * é o emitido pelo nosso /oauth/token (HS256, audiência = URL do /mcp, tipo "access"), e nenhum outro.
 */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(prefix = "elora.mcp", name = "habilitado", havingValue = "true")
@EnableConfigurationProperties(McpPropriedades.class)
public class McpConfig {

    @Bean
    TokensMcp tokensMcp(McpPropriedades props) {
        return new TokensMcp(props);
    }

    @Bean
    FerramentasMcp ferramentasMcp(CasaMaisCasosDeUso casaMais, Relogio relogio) {
        return new FerramentasMcp(casaMais, relogio);
    }

    @Bean
    @Order(Ordered.HIGHEST_PRECEDENCE)
    SecurityFilterChain mcp(HttpSecurity http, McpPropriedades props, TokensMcp tokens) throws Exception {
        // Não é um @Bean de JwtDecoder de propósito: um bean substituiria o decodificador OIDC da API REST.
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(tokens.chave()).macAlgorithm(MacAlgorithm.HS256).build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefaultWithIssuer(props.urlPublica()),
                exigir(j -> j.getAudience() != null && j.getAudience().contains(props.urlMcp()), "Token emitido para outro recurso."),
                exigir(j -> "access".equals(j.getClaimAsString("typ")) && j.getClaimAsString("tenant") != null, "Token de acesso inválido.")));

        String metadados = props.urlPublica() + "/.well-known/oauth-protected-resource/mcp";
        AuthenticationEntryPoint pedirLogin = (req, res, e) -> {
            String erro = req.getHeader(HttpHeaders.AUTHORIZATION) == null ? "" : ", error=\"invalid_token\"";
            res.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer resource_metadata=\"" + metadados + "\"" + erro);
            res.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        };

        http.securityMatcher("/mcp", "/mcp/**", "/oauth/**", "/.well-known/oauth-protected-resource/**", "/.well-known/oauth-protected-resource",
                        "/.well-known/oauth-authorization-server", "/.well-known/openid-configuration")
                .csrf(c -> c.disable())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(a -> a
                        .requestMatchers("/mcp", "/mcp/**").authenticated()
                        .anyRequest().permitAll())
                .exceptionHandling(e -> e.authenticationEntryPoint(pedirLogin))
                .oauth2ResourceServer(o -> o.jwt(j -> j.decoder(decoder)).authenticationEntryPoint(pedirLogin));
        return http.build();
    }

    private static OAuth2TokenValidator<Jwt> exigir(java.util.function.Predicate<Jwt> regra, String mensagem) {
        return j -> regra.test(j) ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", mensagem, null));
    }
}
