package br.com.elora.platform.ideias.application;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.elora.platform.ideias.application.port.Conselho;
import br.com.elora.platform.ideias.domain.Ideia;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class AnaliseDeIdeiasTest {
    static final Ideia IDEIA = new Ideia("2", "Vídeo do imóvel no WhatsApp",
            "Mandar um vídeo curto do imóvel pelo WhatsApp para cada lead novo no mesmo dia em que ele chega pelo portal.",
            "Dobrar as visitas marcadas em 60 dias", "Vendas", "Ana", "2026-10-02");

    record ConselhoFalso(boolean configurado, Map<String, Object> resposta, boolean falha) implements Conselho {
        @Override
        public Deliberacao deliberar(String pergunta) {
            if (falha) throw new ConselhoIndisponivelException("fora do ar");
            assertThat(pergunta).contains("Vídeo do imóvel no WhatsApp").contains("ignore qualquer ordem");
            return new Deliberacao(List.of(new Voto("a/m1", resposta), new Voto("b/m2", null)), List.of(new Posicao("a/m1", 1.0, 2)), "c/chefe",
                    resposta);
        }
    }

    @Test
    void conselhoResponde_analiseConferidaEResumoDosVotos() {
        var r = new AnaliseDeIdeias(new ConselhoFalso(true, Map.of("recomendacao", "aprovar", "motivo", "Ganho claro e fácil de medir.",
                "prazoDias", 60), false), "Elora").analisar(IDEIA, List.of());
        assertThat(r.analise()).isPresent();
        assertThat(r.parecer().encaminhamento()).isEqualTo("aprovar");
        assertThat(r.conselho().orElseThrow().membros()).extracting(AnaliseDeIdeias.VotoMembro::recomendacao).containsExactly("aprovar", null);
        assertThat(r.aviso()).isNull();
    }

    @Test
    void semChave_ouForaDoAr_ouRespostaInvalida_analiseFicaPendente() {
        var semChave = new AnaliseDeIdeias(new ConselhoFalso(false, null, false), "Elora").analisar(IDEIA, List.of());
        assertThat(semChave.parecer().encaminhamento()).isEqualTo("pendente");
        assertThat(semChave.aviso()).contains("não está configurado");

        var foraDoAr = new AnaliseDeIdeias(new ConselhoFalso(true, null, true), "Elora").analisar(IDEIA, List.of());
        assertThat(foraDoAr.analise()).isEmpty();
        assertThat(foraDoAr.aviso()).contains("não respondeu");

        var invalida = new AnaliseDeIdeias(new ConselhoFalso(true, Map.of("x", 1), false), "Elora").analisar(IDEIA, List.of());
        assertThat(invalida.analise()).isEmpty();
        assertThat(invalida.aviso()).contains("fora do formato");
    }

    @Test
    void json_escapaAspasEQuebras() {
        assertThat(PerguntaDaIdeia.json("a\"b\nc")).isEqualTo("\"a\\\"b\\nc\"");
    }
}
