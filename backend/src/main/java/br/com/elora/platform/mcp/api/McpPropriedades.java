package br.com.elora.platform.mcp.api;

import br.com.elora.platform.shared.domain.TenantId;
import java.net.URI;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Configuração do conector MCP (Claude). Só é lida quando {@code elora.mcp.habilitado=true}.
 * Todos os segredos vêm de variáveis de ambiente (ver application.yml e docs/MCP.md).
 *
 * @param urlPublica        endereço público da aplicação, sem barra no fim (ex.: https://elora-xyz.a.run.app)
 * @param segredo           segredo que assina os tokens (trocar invalida todos os acessos já concedidos)
 * @param clientId          identificador OAuth que se cola no Claude (Configurações avançadas do conector)
 * @param clientSecret      segredo OAuth que se cola no Claude
 * @param chaveAcesso       chave digitada na tela de autorização da Elora para liberar o Claude
 * @param tenant            imobiliária cujos dados o conector enxerga
 * @param redirecionamentos endereços de retorno aceitos (callbacks do Claude); loopback (localhost) é sempre aceito
 */
@ConfigurationProperties(prefix = "elora.mcp")
public record McpPropriedades(
        String urlPublica, String segredo, String clientId, String clientSecret, String chaveAcesso, String tenant,
        List<String> redirecionamentos) {

    public McpPropriedades {
        urlPublica = urlPublica == null ? "" : urlPublica.strip().replaceAll("/+$", "");
        exigir(urlPublica.startsWith("https://") || urlPublica.startsWith("http://localhost") || urlPublica.startsWith("http://127.0.0.1"),
                "MCP_URL_PUBLICA deve ser o endereço https da aplicação (ex.: https://elora-xyz.a.run.app).");
        exigir(URI.create(urlPublica).getPath().isEmpty(), "MCP_URL_PUBLICA deve ser só a origem, sem caminho (ex.: https://elora-xyz.a.run.app).");
        exigir(segredo != null && segredo.length() >= 32, "MCP_SEGREDO precisa de pelo menos 32 caracteres aleatórios.");
        exigir(clientId != null && !clientId.isBlank(), "MCP_CLIENT_ID não definido.");
        exigir(clientSecret != null && clientSecret.length() >= 24, "MCP_CLIENT_SECRET precisa de pelo menos 24 caracteres aleatórios.");
        exigir(chaveAcesso != null && chaveAcesso.length() >= 20, "MCP_CHAVE_ACESSO precisa de pelo menos 20 caracteres.");
        tenant = new TenantId(tenant == null || tenant.isBlank() ? "elora" : tenant.strip()).valor();
        redirecionamentos = redirecionamentos == null ? List.of() : List.copyOf(redirecionamentos);
    }

    /** Endereço do recurso protegido (o que se cola no Claude). */
    public String urlMcp() {
        return urlPublica + "/mcp";
    }

    private static void exigir(boolean condicao, String mensagem) {
        if (!condicao) throw new IllegalStateException("Conector MCP: " + mensagem);
    }
}
