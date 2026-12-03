package br.com.elora.platform.ideias.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.elora.platform.ideias.application.port.Conselho;
import br.com.elora.platform.ideias.infrastructure.conselho.OpenRouterConselho;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.Test;

class OpenRouterConselhoTest {
    static final ObjectMapper JSON = new ObjectMapper();

    @Test
    void tresEstagios_rankingAnonimoEPresidente() {
        List<String> chamadas = new CopyOnWriteArrayList<>();
        OpenRouterConselho.Cliente cliente = (modelo, msg) -> {
            chamadas.add(modelo);
            if (msg.startsWith("Você preside")) return Optional.of("```json\n{\"recomendacao\":\"aprovar\",\"motivo\":\"Síntese do presidente.\"}\n```");
            if (msg.startsWith("Você faz parte")) return Optional.of("Análise...\nRANKING FINAL:\n1. Resposta B\n2. Resposta A");
            if (modelo.equals("x/fora")) return Optional.empty();
            return Optional.of("{\"recomendacao\":\"" + (modelo.equals("a/um") ? "pedir_detalhes" : "aprovar") + "\",\"motivo\":\"m\"}");
        };
        var c = new OpenRouterConselho(cliente, List.of("a/um", "b/dois", "x/fora"), "p/chefe", true, Duration.ofSeconds(5), JSON);
        Conselho.Deliberacao d = c.deliberar("pergunta");
        assertThat(d.respostaFinal()).containsEntry("motivo", "Síntese do presidente.");
        assertThat(d.presidente()).isEqualTo("p/chefe");
        assertThat(d.votos()).extracting(Conselho.Voto::modelo).containsExactly("a/um", "b/dois");
        assertThat(d.ranking()).extracting(Conselho.Posicao::modelo).containsExactly("b/dois", "a/um");
        assertThat(d.ranking().get(0).posicaoMedia()).isEqualTo(1.0);
        assertThat(chamadas).hasSize(3 + 2 + 1);
    }

    @Test
    void semPresidente_valeAMelhorAvaliada() {
        OpenRouterConselho.Cliente cliente = (modelo, msg) -> {
            if (msg.startsWith("Você preside")) return Optional.empty();
            if (msg.startsWith("Você faz parte")) return Optional.of("RANKING FINAL:\n1. Resposta B\n2. Resposta A");
            return Optional.of("{\"motivo\":\"de " + modelo + "\"}");
        };
        var d = new OpenRouterConselho(cliente, List.of("a/um", "b/dois"), "p/chefe", true, Duration.ofSeconds(5), JSON).deliberar("q");
        assertThat(d.respostaFinal()).containsEntry("motivo", "de b/dois");
        assertThat(d.presidente()).startsWith("b/dois");
    }

    @Test
    void ninguemResponde_conselhoIndisponivel() {
        var c = new OpenRouterConselho((m, q) -> Optional.empty(), List.of("a/um"), "p", true, Duration.ofSeconds(5), JSON);
        assertThatThrownBy(() -> c.deliberar("q")).isInstanceOf(Conselho.ConselhoIndisponivelException.class);
    }

    @Test
    void semChave_naoConfigurado() {
        assertThat(new OpenRouterConselho((m, q) -> Optional.empty(), List.of("a"), "p", false, Duration.ofSeconds(1), JSON).configurado()).isFalse();
    }
}
