package br.com.elora.platform.mcp.api;

import br.com.elora.platform.shared.domain.TenantId;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.net.URI;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;

/**
 * Endpoint MCP (Model Context Protocol) no transporte "Streamable HTTP", modo sem estado:
 * cada POST traz uma mensagem JSON-RPC 2.0 e recebe a resposta em JSON. Não há sessão nem fluxo SSE,
 * o que combina com o Cloud Run (qualquer instância atende qualquer chamada).
 */
@RestController
@ConditionalOnProperty(prefix = "elora.mcp", name = "habilitado", havingValue = "true")
public class McpController {
    static final List<String> VERSOES = List.of("2025-11-25", "2025-06-18", "2025-03-26");
    private static final Logger LOG = LoggerFactory.getLogger(McpController.class);
    private static final String INSTRUCOES = """
            Servidor do Elora Partner OS (Elora Inteligência Imobiliária). Acesso SOMENTE LEITURA aos dados da imobiliária \
            ligada ao token. Hoje expõe o Elora Casa+ (marketplace de serviços depois das chaves): pedidos de serviço, parceiros, \
            clientes em jornada e regras de repasse. Valores em reais (BRL), datas ISO-8601. Para perguntas gerais, comece por \
            casamais_resumo. Status dos pedidos: pedido → orcamento → aprovado → executado (ou cancelado).""";

    private final FerramentasMcp ferramentas;
    private final ObjectMapper json;
    private final List<String> origensPermitidas;

    public McpController(FerramentasMcp ferramentas, ObjectMapper json, McpPropriedades props) {
        this.ferramentas = ferramentas;
        this.json = json;
        this.origensPermitidas = List.of(props.urlPublica(), "https://claude.ai", "https://claude.com");
    }

    @PostMapping(path = "/mcp", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<JsonNode> receber(@RequestBody(required = false) String corpo, JwtAuthenticationToken auth,
                                            @RequestHeader(value = HttpHeaders.ORIGIN, required = false) String origem) {
        if (origem != null && !origemPermitida(origem)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(erro(null, -32600, "Origem não permitida."));
        }
        JsonNode mensagem;
        try {
            mensagem = json.readTree(corpo == null ? "" : corpo);
        } catch (JsonProcessingException e) {
            return ResponseEntity.badRequest().body(erro(null, -32700, "JSON inválido."));
        }
        if (mensagem == null || mensagem.isMissingNode()) return ResponseEntity.badRequest().body(erro(null, -32700, "Corpo vazio."));

        TenantId tenant = new TenantId(auth.getToken().getClaimAsString("tenant"));
        if (mensagem.isArray()) { // lote (versão 2025-03-26)
            ArrayNode respostas = JsonNodeFactory.instance.arrayNode();
            for (JsonNode m : mensagem) {
                JsonNode r = tratar(m, tenant);
                if (r != null) respostas.add(r);
            }
            return respostas.isEmpty() ? ResponseEntity.accepted().build() : ResponseEntity.ok(respostas);
        }
        JsonNode resposta = tratar(mensagem, tenant);
        return resposta == null ? ResponseEntity.accepted().build() : ResponseEntity.ok(resposta);
    }

    /** Sem fluxo SSE do servidor e sem sessão para encerrar: GET e DELETE não se aplicam. */
    @RequestMapping(path = "/mcp", method = {RequestMethod.GET, RequestMethod.DELETE})
    public ResponseEntity<Void> naoSuportado() {
        return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED).allow(HttpMethod.POST).build();
    }

    /** Devolve a resposta JSON-RPC, ou null para notificações e respostas do cliente (que não têm resposta). */
    JsonNode tratar(JsonNode m, TenantId tenant) {
        if (!m.isObject() || !"2.0".equals(m.path("jsonrpc").asText())) return erro(m.get("id"), -32600, "Mensagem JSON-RPC 2.0 inválida.");
        JsonNode id = m.get("id");
        String metodo = m.path("method").asText(null);
        if (metodo == null) return null; // resposta do cliente a um pedido nosso (não fazemos pedidos)
        if (id == null || id.isNull()) return null; // notificação (ex.: notifications/initialized)
        JsonNode params = m.path("params");
        return switch (metodo) {
            case "initialize" -> sucesso(id, inicializar(params));
            case "ping" -> sucesso(id, Map.of());
            case "tools/list" -> sucesso(id, Map.of("tools", ferramentas.definicoes()));
            case "tools/call" -> chamarFerramenta(id, params, tenant);
            case "resources/list" -> sucesso(id, Map.of("resources", List.of()));
            case "resources/templates/list" -> sucesso(id, Map.of("resourceTemplates", List.of()));
            case "prompts/list" -> sucesso(id, Map.of("prompts", List.of()));
            default -> erro(id, -32601, "Método não suportado: " + metodo);
        };
    }

    private Map<String, Object> inicializar(JsonNode params) {
        String pedida = params.path("protocolVersion").asText("");
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("protocolVersion", VERSOES.contains(pedida) ? pedida : VERSOES.getFirst());
        r.put("capabilities", Map.of("tools", Map.of("listChanged", false)));
        r.put("serverInfo", Map.of("name", "elora-partner-os", "title", "Elora Partner OS", "version", "0.1.0"));
        r.put("instructions", INSTRUCOES);
        return r;
    }

    private JsonNode chamarFerramenta(JsonNode id, JsonNode params, TenantId tenant) {
        String nome = params.path("name").asText("");
        if (!ferramentas.existe(nome)) return erro(id, -32602, "Ferramenta desconhecida: " + nome);
        JsonNode argumentos = params.path("arguments");
        try {
            Map<String, Object> dados = ferramentas.executar(nome, tenant, argumentos.isObject() ? argumentos : JsonNodeFactory.instance.objectNode());
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("content", List.of(Map.of("type", "text", "text", json.writeValueAsString(dados))));
            r.put("structuredContent", dados);
            r.put("isError", false);
            return sucesso(id, r);
        } catch (FerramentasMcp.ErroDeFerramenta e) {
            return sucesso(id, falhaDeFerramenta(e.getMessage()));
        } catch (JsonProcessingException | RuntimeException e) {
            LOG.error("Falha na ferramenta MCP {}", nome, e);
            return sucesso(id, falhaDeFerramenta("Erro interno ao consultar os dados. Tente de novo em instantes."));
        }
    }

    private static Map<String, Object> falhaDeFerramenta(String mensagem) {
        return Map.of("content", List.of(Map.of("type", "text", "text", mensagem)), "isError", true);
    }

    private boolean origemPermitida(String origem) {
        try {
            URI u = URI.create(origem);
            String base = u.getScheme() + "://" + u.getAuthority();
            return origensPermitidas.contains(base) || "localhost".equals(u.getHost()) || "127.0.0.1".equals(u.getHost());
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private JsonNode sucesso(JsonNode id, Object resultado) {
        ObjectNode r = JsonNodeFactory.instance.objectNode();
        r.put("jsonrpc", "2.0");
        r.set("id", id);
        r.set("result", json.valueToTree(resultado));
        return r;
    }

    private static JsonNode erro(JsonNode id, int codigo, String mensagem) {
        ObjectNode r = JsonNodeFactory.instance.objectNode();
        r.put("jsonrpc", "2.0");
        r.set("id", id == null ? JsonNodeFactory.instance.nullNode() : id);
        ObjectNode e = r.putObject("error");
        e.put("code", codigo);
        e.put("message", mensagem);
        return r;
    }
}
