package br.com.elora.platform.ideias.domain;

import java.util.Map;
import java.util.Optional;

/**
 * Análise da IA já conferida: só entra no registro com recomendação dentro das três opções,
 * motivo de verdade, textos limitados e prazo de 7 a 365 dias (senão 90).
 */
public record AnaliseIdeia(Recomendacao recomendacao, String motivo, String resumo, String beneficio, String riscos, String indicador,
        int prazoDias, String impacto, String esforco) {

    private static final java.util.Set<String> NIVEIS = java.util.Set.of("baixo", "medio", "alto");

    public static Optional<AnaliseIdeia> conferir(Map<String, ?> r) {
        if (r == null) return Optional.empty();
        Optional<Recomendacao> rec = Recomendacao.daChave(r.get("recomendacao"));
        String motivo = Textos.curto(r.get("motivo"), 300);
        if (rec.isEmpty() || motivo.length() < 10) return Optional.empty();
        return Optional.of(new AnaliseIdeia(rec.get(), motivo, Textos.curto(r.get("resumo"), 240), Textos.curto(r.get("beneficio"), 300),
                Textos.curto(r.get("riscos"), 300), Textos.curto(r.get("indicador"), 200), prazo(r.get("prazoDias")), nivel(r.get("impacto")),
                nivel(r.get("esforco"))));
    }

    private static int prazo(Object v) {
        try {
            long p = Math.round(Double.parseDouble(String.valueOf(v).trim()));
            return p >= 7 && p <= 365 ? (int) p : 90;
        } catch (NumberFormatException e) {
            return 90;
        }
    }

    private static String nivel(Object v) {
        String x = Textos.semAcento(v == null ? "" : String.valueOf(v)).trim();
        return NIVEIS.contains(x) ? x : null;
    }
}
