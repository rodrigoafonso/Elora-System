package br.com.elora.platform.ideias.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class ValidacaoIdeiaTest {
    static final String DESC = "Mandar um vídeo curto do imóvel pelo WhatsApp para cada lead novo no mesmo dia em que ele chega pelo portal.";

    static Ideia ideia(String id, String titulo, String desc, String esperado, String setor, String em) {
        return new Ideia(id, titulo, desc, esperado, setor, "Ana", em);
    }

    @Test
    void ideiaCompleta_atendeOsCincoItens() {
        var v = ValidacaoIdeia.validar(ideia("2", "Vídeo do imóvel no WhatsApp", DESC, "Dobrar as visitas marcadas em 60 dias", "Vendas", "2026-10-02"),
                List.of());
        assertThat(v.atendidos()).isEqualTo(5);
        assertThat(v.completa()).isTrue();
        assertThat(v.temas()).isEmpty();
    }

    @Test
    void explicacaoCurta_falhaItemEssencial_eSemMedida() {
        var v = ValidacaoIdeia.validar(ideia("2", "Melhorar", "Curta demais.", "Mais vendas no geral", "Outra", "2026-10-02"), List.of());
        assertThat(v.essencial()).isFalse();
        assertThat(v.criterios()).filteredOn(c -> !c.atende()).extracting(ValidacaoIdeia.Criterio::chave)
                .containsExactly("descricao", "medida", "setor");
    }

    @Test
    void ideiaParecidaEnviadaAntes_eMarcada_eAPosteriorNao() {
        var antiga = ideia("1", "Vídeo do imóvel no WhatsApp", DESC, "", "Vendas", "2026-10-01");
        var nova = ideia("2", "Vídeo do imóvel pelo WhatsApp", DESC, "", "Vendas", "2026-10-02");
        assertThat(ValidacaoIdeia.validar(nova, List.of(antiga)).parecidas()).extracting(ValidacaoIdeia.Parecida::id).containsExactly("1");
        assertThat(ValidacaoIdeia.validar(antiga, List.of(nova)).parecidas()).isEmpty();
    }

    @Test
    void temasRegulados_saoMarcadosSemDependerDeAcento() {
        var v = ValidacaoIdeia.validar(ideia("2", "Comissão maior", "Aumentar a comissão e mudar o reajuste do aluguel e o anúncio.", "", "", ""),
                List.of());
        assertThat(v.temas()).extracting(ValidacaoIdeia.Tema::lei)
                .contains("Lei 6.530/78 e contrato de associação", "Lei 8.245/91", "Lei 6.530/78, art. 20, III e IV");
    }

    @Test
    void parecer_validacaoMandaSobreAIA() {
        var incompleta = ValidacaoIdeia.validar(ideia("2", "X", "curta", "", "", ""), List.of());
        var aprovar = AnaliseIdeia.conferir(java.util.Map.of("recomendacao", "aprovar", "motivo", "Boa ideia, ganho claro."));
        var p = Parecer.de(incompleta, aprovar);
        assertThat(p.encaminhamento()).isEqualTo("pedir_detalhes");
        assertThat(p.travada()).isTrue();
        assertThat(Parecer.de(incompleta, Optional.empty()).encaminhamento()).isEqualTo("pedir_detalhes");

        var completa = ValidacaoIdeia.validar(ideia("2", "Vídeo", DESC, "Dobrar visitas em 60 dias", "Vendas", ""), List.of());
        assertThat(Parecer.de(completa, aprovar)).isEqualTo(new Parecer("aprovar", false));
        assertThat(Parecer.de(completa, Optional.empty()).encaminhamento()).isEqualTo("pendente");
    }

    @Test
    void analise_foraDoFormatoEDescartada_eCamposSaoLimitados() {
        assertThat(AnaliseIdeia.conferir(java.util.Map.of("recomendacao", "talvez", "motivo", "Não sei dizer agora."))).isEmpty();
        assertThat(AnaliseIdeia.conferir(java.util.Map.of("recomendacao", "aprovar", "motivo", "curto"))).isEmpty();
        var a = AnaliseIdeia.conferir(java.util.Map.of("recomendacao", "Não aprovar", "motivo", "Contraria a lei de locação.", "prazoDias", 900,
                "impacto", "Médio", "esforco", "enorme")).orElseThrow();
        assertThat(a.recomendacao()).isEqualTo(Recomendacao.NAO_APROVAR);
        assertThat(a.prazoDias()).isEqualTo(90);
        assertThat(a.impacto()).isEqualTo("medio");
        assertThat(a.esforco()).isNull();
    }
}
