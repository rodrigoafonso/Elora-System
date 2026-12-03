package br.com.elora.platform.ideias.domain;

import java.text.Normalizer;
import java.util.Locale;

/** Utilitários de texto usados pelas regras (mesmo comportamento do protótipo). */
public final class Textos {
    private Textos() {}

    /** Minúsculas e sem acentos: "Comissão" → "comissao". */
    public static String semAcento(String t) {
        if (t == null) return "";
        return Normalizer.normalize(t.toLowerCase(Locale.ROOT), Normalizer.Form.NFD).replaceAll("[\\u0300-\\u036f]", "");
    }

    /** Junta espaços, apara e corta em {@code max} caracteres. */
    public static String curto(Object v, int max) {
        String s = v == null ? "" : String.valueOf(v).replaceAll("\\s+", " ").trim();
        return s.length() > max ? s.substring(0, max) : s;
    }
}
