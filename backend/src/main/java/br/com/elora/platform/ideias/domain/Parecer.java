package br.com.elora.platform.ideias.domain;

import java.util.Optional;

/**
 * Parecer que chega aos gestores. A validação do sistema manda: com ideia parecida o encaminhamento é
 * "comparar"; com item essencial faltando, "pedir_detalhes" — mesmo que a IA recomende aprovar
 * (só "nao_aprovar" da IA prevalece sobre a trava).
 */
public record Parecer(String encaminhamento, boolean travada) {

    public static Parecer de(ValidacaoIdeia v, Optional<AnaliseIdeia> analise) {
        String trava = !v.parecidas().isEmpty() ? "comparar" : !v.essencial() ? "pedir_detalhes" : null;
        Optional<Recomendacao> rec = analise.map(AnaliseIdeia::recomendacao);
        if (trava == null) return new Parecer(rec.map(Recomendacao::chave).orElse("pendente"), false);
        String enc = rec.filter(r -> r == Recomendacao.NAO_APROVAR).isPresent() ? "nao_aprovar" : trava;
        return new Parecer(enc, rec.filter(r -> r == Recomendacao.APROVAR).isPresent());
    }
}
