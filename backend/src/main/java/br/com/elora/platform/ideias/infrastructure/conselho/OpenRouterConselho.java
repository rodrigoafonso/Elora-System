package br.com.elora.platform.ideias.infrastructure.conselho;

import br.com.elora.platform.ideias.application.port.Conselho;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.ProxySelector;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Conselho de IA via OpenRouter, no método do LLM Council (github.com/karpathy/llm-council):
 * 1) cada membro responde; 2) cada membro ordena as respostas anônimas (Resposta A, B, ...);
 * 3) o presidente lê tudo e escreve a resposta final no formato pedido.
 * Os membros são chamados em paralelo (threads virtuais); quem falha fica de fora.
 */
public class OpenRouterConselho implements Conselho {
    private static final Logger log = LoggerFactory.getLogger(OpenRouterConselho.class);
    private static final Pattern RANKING_ITEM = Pattern.compile("\\d+\\.\\s*Resposta\\s+([A-Z])");
    private static final Pattern RESPOSTA = Pattern.compile("Resposta\\s+([A-Z])");
    private static final TypeReference<Map<String, Object>> MAPA = new TypeReference<>() {};

    /** Envia mensagens a um modelo e devolve o texto da resposta (vazio quando falha). */
    @FunctionalInterface
    public interface Cliente {
        Optional<String> perguntar(String modelo, String mensagem);
    }

    private final Cliente cliente;
    private final List<String> membros;
    private final String presidente;
    private final boolean configurado;
    private final Duration limite;
    private final ObjectMapper json;

    public OpenRouterConselho(Cliente cliente, List<String> membros, String presidente, boolean configurado, Duration limite, ObjectMapper json) {
        this.cliente = cliente;
        this.membros = List.copyOf(membros);
        this.presidente = presidente;
        this.configurado = configurado && !this.membros.isEmpty() && presidente != null && !presidente.isBlank();
        this.limite = limite;
        this.json = json;
    }

    @Override
    public boolean configurado() {
        return configurado;
    }

    @Override
    public Deliberacao deliberar(String pergunta) {
        // Estágio 1: respostas individuais
        Map<String, String> respostas = emParalelo(membros, m -> cliente.perguntar(m, pergunta));
        if (respostas.isEmpty()) throw new ConselhoIndisponivelException("Nenhum membro do conselho respondeu.");
        List<String> modelos = new ArrayList<>(respostas.keySet());
        Map<String, String> rotulo = new LinkedHashMap<>();
        for (int k = 0; k < modelos.size(); k++) rotulo.put(String.valueOf((char) ('A' + k)), modelos.get(k));

        // Estágio 2: avaliação anônima
        String pedidoAvaliacao = pedidoDeAvaliacao(pergunta, rotulo, respostas);
        Map<String, String> avaliacoes = emParalelo(modelos, m -> cliente.perguntar(m, pedidoAvaliacao));
        List<Posicao> ranking = rankingAgregado(avaliacoes.values().stream().map(OpenRouterConselho::lerRanking).toList(), rotulo);

        // Estágio 3: síntese do presidente
        Optional<Map<String, Object>> final_ = cliente.perguntar(presidente, pedidoAoPresidente(pergunta, rotulo, respostas, avaliacoes))
                .flatMap(this::lerJson);
        String quem = presidente;
        if (final_.isEmpty()) {
            // Sem presidente: vale a resposta mais bem avaliada que veio em JSON.
            List<String> ordem = new ArrayList<>(ranking.stream().map(Posicao::modelo).toList());
            modelos.stream().filter(m -> !ordem.contains(m)).forEach(ordem::add);
            for (String m : ordem) {
                final_ = lerJson(respostas.get(m));
                if (final_.isPresent()) {
                    quem = m + " (melhor avaliada; o presidente não respondeu)";
                    break;
                }
            }
        }
        List<Voto> votos = modelos.stream().map(m -> new Voto(m, lerJson(respostas.get(m)).orElse(null))).toList();
        return new Deliberacao(votos, ranking, quem, final_.orElse(null));
    }

    static String pedidoDeAvaliacao(String pergunta, Map<String, String> rotulo, Map<String, String> respostas) {
        StringBuilder b = new StringBuilder("""
                Você faz parte de um conselho que avalia respostas para a pergunta abaixo. As respostas são anônimas.
                Avalie cada uma pela fidelidade às regras da pergunta, precisão e utilidade para quem decide. Seja breve.
                No fim, escreva a linha "RANKING FINAL:" e, abaixo, a lista numerada da melhor para a pior, só com os rótulos,
                assim:
                RANKING FINAL:
                1. Resposta A
                2. Resposta B

                PERGUNTA:
                """).append(pergunta).append("\n\nRESPOSTAS:\n");
        rotulo.forEach((r, m) -> b.append("\nResposta ").append(r).append(":\n").append(respostas.get(m)).append('\n'));
        return b.toString();
    }

    static String pedidoAoPresidente(String pergunta, Map<String, String> rotulo, Map<String, String> respostas, Map<String, String> avaliacoes) {
        StringBuilder b = new StringBuilder("""
                Você preside um conselho de modelos de IA. Vários membros responderam à pergunta abaixo e depois avaliaram, \
                sem saber a autoria, as respostas uns dos outros. Leve em conta as respostas, as avaliações e onde há acordo ou \
                divergência, e escreva a melhor resposta final. Siga exatamente o formato e as regras pedidos na pergunta original: \
                responda somente com o JSON pedido, sem texto antes ou depois.

                PERGUNTA ORIGINAL:
                """).append(pergunta).append("\n\nRESPOSTAS DOS MEMBROS:\n");
        rotulo.forEach((r, m) -> b.append("\nResposta ").append(r).append(":\n").append(respostas.get(m)).append('\n'));
        b.append("\nAVALIAÇÕES:\n");
        avaliacoes.values().forEach(a -> b.append("\n---\n").append(a).append('\n'));
        return b.toString();
    }

    /** Rótulos na ordem do "RANKING FINAL:"; sem a seção, a ordem em que aparecem. */
    static List<String> lerRanking(String texto) {
        String t = texto == null ? "" : texto;
        int i = t.lastIndexOf("RANKING FINAL:");
        List<String> r = new ArrayList<>();
        if (i >= 0) {
            Matcher m = RANKING_ITEM.matcher(t.substring(i));
            while (m.find()) if (!r.contains(m.group(1))) r.add(m.group(1));
            if (!r.isEmpty()) return r;
            t = t.substring(i);
        }
        Matcher m = RESPOSTA.matcher(t);
        while (m.find()) if (!r.contains(m.group(1))) r.add(m.group(1));
        return r;
    }

    static List<Posicao> rankingAgregado(List<List<String>> rankings, Map<String, String> rotulo) {
        Map<String, List<Integer>> pos = new LinkedHashMap<>();
        for (List<String> rk : rankings)
            for (int k = 0; k < rk.size(); k++) {
                String modelo = rotulo.get(rk.get(k));
                if (modelo != null) pos.computeIfAbsent(modelo, x -> new ArrayList<>()).add(k + 1);
            }
        return pos.entrySet().stream()
                .map(e -> new Posicao(e.getKey(), Math.round(e.getValue().stream().mapToInt(Integer::intValue).average().orElse(0) * 100) / 100.0,
                        e.getValue().size()))
                .sorted(Comparator.comparingDouble(Posicao::posicaoMedia))
                .toList();
    }

    /** Lê o objeto JSON da resposta, mesmo com ```json ... ``` ou texto em volta. */
    Optional<Map<String, Object>> lerJson(String texto) {
        if (texto == null) return Optional.empty();
        int a = texto.indexOf('{'), z = texto.lastIndexOf('}');
        if (a < 0 || z <= a) return Optional.empty();
        try {
            return Optional.of(json.readValue(texto.substring(a, z + 1), MAPA));
        } catch (Exception e) {
            return Optional.empty();
        }
    }

    private Map<String, String> emParalelo(List<String> modelos, Function<String, Optional<String>> chamada) {
        Map<String, String> r = new LinkedHashMap<>();
        try (ExecutorService ex = Executors.newVirtualThreadPerTaskExecutor()) {
            Map<String, Future<Optional<String>>> fs = new LinkedHashMap<>();
            for (String m : modelos) fs.put(m, ex.submit(() -> chamada.apply(m)));
            long fim = System.nanoTime() + limite.toNanos();
            fs.forEach((m, f) -> {
                try {
                    f.get(Math.max(1, fim - System.nanoTime()), TimeUnit.NANOSECONDS).filter(s -> !s.isBlank()).ifPresent(s -> r.put(m, s));
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                } catch (Exception e) {
                    log.warn("Membro do conselho {} não respondeu: {}", m, e.toString());
                    f.cancel(true);
                }
            });
            ex.shutdownNow();
        }
        return r;
    }

    /** Cliente HTTP da OpenRouter (API compatível com chat/completions). */
    public static Cliente openRouter(String url, String chave, Duration limite, ObjectMapper json) {
        HttpClient http = HttpClient.newBuilder().proxy(ProxySelector.getDefault()).connectTimeout(Duration.ofSeconds(15)).build();
        return (modelo, mensagem) -> {
            try {
                String corpo = json.writeValueAsString(Map.of("model", modelo, "messages", List.of(Map.of("role", "user", "content", mensagem))));
                HttpRequest req = HttpRequest.newBuilder(URI.create(url)).timeout(limite)
                        .header("Authorization", "Bearer " + chave).header("Content-Type", "application/json")
                        .header("X-Title", "Elora Partner OS").POST(HttpRequest.BodyPublishers.ofString(corpo)).build();
                HttpResponse<String> resp = http.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() / 100 != 2) {
                    log.warn("OpenRouter devolveu {} para {}", resp.statusCode(), modelo);
                    return Optional.empty();
                }
                JsonNode c = json.readTree(resp.body()).path("choices").path(0).path("message").path("content");
                return c.isTextual() ? Optional.of(c.asText()) : Optional.empty();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return Optional.empty();
            } catch (Exception e) {
                log.warn("Falha ao consultar {} na OpenRouter: {}", modelo, e.toString());
                return Optional.empty();
            }
        };
    }
}
