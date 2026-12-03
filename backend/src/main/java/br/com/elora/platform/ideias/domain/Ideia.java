package br.com.elora.platform.ideias.domain;

/** Sugestão enviada ao Projeto Boa Ideia. {@code em} é a data ISO do envio (usada para saber qual veio antes). */
public record Ideia(String id, String titulo, String descricao, String esperado, String setor, String autor, String em) {
    public Ideia {
        id = limpo(id);
        titulo = limpo(titulo);
        descricao = limpo(descricao);
        esperado = limpo(esperado);
        setor = limpo(setor);
        autor = limpo(autor);
        em = limpo(em);
    }

    private static String limpo(String s) {
        return s == null ? "" : s.trim();
    }
}
