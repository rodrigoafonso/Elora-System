package br.com.elora.platform.ideias.domain;

import java.util.Arrays;
import java.util.Optional;

public enum Recomendacao {
    APROVAR("aprovar"), PEDIR_DETALHES("pedir_detalhes"), NAO_APROVAR("nao_aprovar");

    private final String chave;

    Recomendacao(String chave) {
        this.chave = chave;
    }

    public String chave() {
        return chave;
    }

    /** Aceita "Aprovar", "pedir detalhes", "não-aprovar"... */
    public static Optional<Recomendacao> daChave(Object valor) {
        String k = Textos.semAcento(valor == null ? "" : String.valueOf(valor)).trim().replaceAll("[\\s-]+", "_");
        return Arrays.stream(values()).filter(r -> r.chave.equals(k)).findFirst();
    }
}
