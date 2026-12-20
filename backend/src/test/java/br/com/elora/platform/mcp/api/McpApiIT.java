package br.com.elora.platform.mcp.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.web.util.UriComponentsBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Fluxo completo do conector: descoberta → autorização com PKCE → token → chamadas MCP. Valores do perfil dev. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Testcontainers
class McpApiIT {
    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17-alpine");

    static final String CLIENTE = "elora-claude-dev";
    static final String SEGREDO_CLIENTE = "dev-somente-local-client-secret";
    static final String CHAVE = "dev-chave-de-acesso-local";
    static final String RETORNO = "https://claude.ai/api/mcp/auth_callback";
    static final String VERIFICADOR = "verificador-pkce-de-teste-com-mais-de-quarenta-e-tres-caracteres";

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    @Test
    void semTokenPedeLoginComMetadados() throws Exception {
        mvc.perform(post("/mcp").contentType(MediaType.APPLICATION_JSON).content(rpc(1, "tools/list", "{}")))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string(HttpHeaders.WWW_AUTHENTICATE, containsString("resource_metadata=\"http://localhost:8080/.well-known/oauth-protected-resource/mcp\"")));

        mvc.perform(get("/.well-known/oauth-protected-resource/mcp")).andExpect(status().isOk())
                .andExpect(jsonPath("$.resource").value("http://localhost:8080/mcp"))
                .andExpect(jsonPath("$.authorization_servers[0]").value("http://localhost:8080"));
        mvc.perform(get("/.well-known/oauth-authorization-server")).andExpect(status().isOk())
                .andExpect(jsonPath("$.token_endpoint").value("http://localhost:8080/oauth/token"))
                .andExpect(jsonPath("$.code_challenge_methods_supported[0]").value("S256"));
    }

    @Test
    void fluxoCompleto() throws Exception {
        mvc.perform(autorizar(get("/oauth/authorize"))).andExpect(status().isOk()).andExpect(jsonPathHtml("Chave de acesso da Elora"));
        mvc.perform(autorizar(post("/oauth/authorize")).param("acao", "autorizar").param("chave", "errada")).andExpect(status().isUnauthorized());

        String codigo = obterCodigo();
        mvc.perform(trocar(codigo, "outro-verificador-que-nao-confere-com-o-desafio-pkce-xxxxxxxxx")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("invalid_grant"));
        // O código acima foi consumido na tentativa errada: um código novo para seguir.
        codigo = obterCodigo();
        JsonNode tokens = json.readTree(mvc.perform(trocar(codigo, VERIFICADOR)).andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-store")))
                .andReturn().getResponse().getContentAsString());
        mvc.perform(trocar(codigo, VERIFICADOR)).andExpect(status().isBadRequest()); // uso único
        String acesso = tokens.get("access_token").asText();

        chamar(acesso, rpc(1, "initialize", "{\"protocolVersion\":\"2025-06-18\",\"capabilities\":{},\"clientInfo\":{\"name\":\"teste\",\"version\":\"1\"}}"))
                .andExpect(jsonPath("$.result.protocolVersion").value("2025-06-18"))
                .andExpect(jsonPath("$.result.capabilities.tools").exists());
        mvc.perform(post("/mcp").header(HttpHeaders.AUTHORIZATION, "Bearer " + acesso).contentType(MediaType.APPLICATION_JSON)
                .content("{\"jsonrpc\":\"2.0\",\"method\":\"notifications/initialized\"}")).andExpect(status().isAccepted());
        chamar(acesso, rpc(2, "tools/list", "{}")).andExpect(jsonPath("$.result.tools", hasSize(6)))
                .andExpect(jsonPath("$.result.tools[0].annotations.readOnlyHint").value(true));
        chamar(acesso, rpc(3, "tools/call", "{\"name\":\"casamais_listar_pedidos\",\"arguments\":{}}"))
                .andExpect(jsonPath("$.result.isError").value(false))
                .andExpect(jsonPath("$.result.structuredContent.total").value(3));
        chamar(acesso, rpc(4, "tools/call", "{\"name\":\"casamais_resumo\"}"))
                .andExpect(jsonPath("$.result.structuredContent.pedidos.total").value(3))
                .andExpect(jsonPath("$.result.structuredContent.regras.corretorPct").exists());
        chamar(acesso, rpc(5, "tools/call", "{\"name\":\"casamais_ver_pedido\",\"arguments\":{\"id\":\"SV-1\"}}"))
                .andExpect(jsonPath("$.result.structuredContent.pedido.id").value("SV-1"));
        chamar(acesso, rpc(6, "tools/call", "{\"name\":\"casamais_ver_pedido\",\"arguments\":{\"id\":\"SV-999\"}}"))
                .andExpect(jsonPath("$.result.isError").value(true));
        chamar(acesso, rpc(7, "tools/call", "{\"name\":\"casamais_listar_pedidos\",\"arguments\":{\"status\":\"inventado\"}}"))
                .andExpect(jsonPath("$.result.isError").value(true));
        chamar(acesso, rpc(8, "tools/call", "{\"name\":\"apagar_tudo\"}")).andExpect(jsonPath("$.error.code").value(-32602));
        chamar(acesso, rpc(9, "metodo/inexistente", "{}")).andExpect(jsonPath("$.error.code").value(-32601));

        // Renovação: o refresh token gera novo acesso, mas não serve como token de acesso.
        String renovacao = tokens.get("refresh_token").asText();
        mvc.perform(post("/oauth/token").contentType(MediaType.APPLICATION_FORM_URLENCODED).with(r -> {
                    r.addHeader(HttpHeaders.AUTHORIZATION, "Basic " + Base64.getEncoder().encodeToString((CLIENTE + ":" + SEGREDO_CLIENTE).getBytes(StandardCharsets.UTF_8)));
                    return r;
                }).param("grant_type", "refresh_token").param("refresh_token", renovacao))
                .andExpect(status().isOk()).andExpect(jsonPath("$.access_token").exists());
        mvc.perform(post("/mcp").header(HttpHeaders.AUTHORIZATION, "Bearer " + renovacao).contentType(MediaType.APPLICATION_JSON).content(rpc(1, "ping", "{}")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void recusaPedidosSuspeitos() throws Exception {
        mvc.perform(get("/oauth/authorize").param("response_type", "code").param("client_id", CLIENTE).param("redirect_uri", "https://atacante.example/cb")
                .param("code_challenge", desafio()).param("code_challenge_method", "S256")).andExpect(status().isBadRequest());
        mvc.perform(get("/oauth/authorize").param("response_type", "code").param("client_id", "desconhecido").param("redirect_uri", RETORNO)
                .param("code_challenge", desafio()).param("code_challenge_method", "S256")).andExpect(status().isBadRequest());
        mvc.perform(post("/oauth/token").contentType(MediaType.APPLICATION_FORM_URLENCODED).param("grant_type", "authorization_code")
                .param("client_id", CLIENTE).param("client_secret", "errado").param("code", "x")).andExpect(status().isUnauthorized());
        mvc.perform(post("/mcp").header(HttpHeaders.AUTHORIZATION, "Bearer nao.e.um.token").contentType(MediaType.APPLICATION_JSON).content(rpc(1, "ping", "{}")))
                .andExpect(status().isUnauthorized()).andExpect(header().string(HttpHeaders.WWW_AUTHENTICATE, containsString("invalid_token")));
        // Negar devolve access_denied ao Claude.
        String local = mvc.perform(autorizar(post("/oauth/authorize")).param("acao", "negar")).andExpect(status().isFound())
                .andReturn().getResponse().getRedirectedUrl();
        assertThat(local).startsWith(RETORNO).contains("error=access_denied").contains("state=estado-123");
    }

    // ---------- Apoio ----------
    private String obterCodigo() throws Exception {
        String local = mvc.perform(autorizar(post("/oauth/authorize")).param("acao", "autorizar").param("chave", CHAVE))
                .andExpect(status().isFound()).andReturn().getResponse().getRedirectedUrl();
        assertThat(local).startsWith(RETORNO).contains("state=estado-123");
        return UriComponentsBuilder.fromUri(URI.create(local)).build().getQueryParams().getFirst("code");
    }

    private org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder autorizar(
            org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder b) throws Exception {
        return b.contentType(MediaType.APPLICATION_FORM_URLENCODED).param("response_type", "code").param("client_id", CLIENTE).param("redirect_uri", RETORNO)
                .param("code_challenge", desafio()).param("code_challenge_method", "S256").param("state", "estado-123")
                .param("resource", "http://localhost:8080/mcp");
    }

    private org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder trocar(String codigo, String verificador) {
        return post("/oauth/token").contentType(MediaType.APPLICATION_FORM_URLENCODED).param("grant_type", "authorization_code").param("code", codigo)
                .param("redirect_uri", RETORNO).param("code_verifier", verificador).param("client_id", CLIENTE).param("client_secret", SEGREDO_CLIENTE);
    }

    private ResultActions chamar(String acesso, String corpo) throws Exception {
        return mvc.perform(post("/mcp").header(HttpHeaders.AUTHORIZATION, "Bearer " + acesso).contentType(MediaType.APPLICATION_JSON)
                .accept(MediaType.APPLICATION_JSON, MediaType.TEXT_EVENT_STREAM).content(corpo)).andExpect(status().isOk());
    }

    private static org.springframework.test.web.servlet.ResultMatcher jsonPathHtml(String trecho) {
        return r -> assertThat(r.getResponse().getContentAsString()).contains(trecho);
    }

    private static String rpc(int id, String metodo, String params) {
        return "{\"jsonrpc\":\"2.0\",\"id\":" + id + ",\"method\":\"" + metodo + "\",\"params\":" + params + "}";
    }

    private static String desafio() throws Exception {
        byte[] h = MessageDigest.getInstance("SHA-256").digest(VERIFICADOR.getBytes(StandardCharsets.US_ASCII));
        return Base64.getUrlEncoder().withoutPadding().encodeToString(h);
    }
}
