package br.com.elora.platform.ideias.domain;

import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Validação do sistema: regras fixas, sem IA, aplicadas a toda ideia enviada.
 * Os dois itens essenciais (ideia explicada e não repetida) travam a recomendação de aprovar.
 */
public record ValidacaoIdeia(List<Criterio> criterios, List<Parecida> parecidas, List<Tema> temas) {

    public record Criterio(String chave, String texto, boolean essencial, boolean atende, String falta) {}

    public record Parecida(String id, String titulo, String autor, int comuns, double semelhanca) {}

    public record Tema(String tema, String lei) {}

    private record RegraTema(Pattern padrao, String tema, String lei) {}

    private static final Set<String> VAZIAS = Set.of(("para como mais menos pelo pela pelos pelas esse essa este esta isso aqui quando onde "
            + "cada todo toda todos todas sobre entre depois antes assim hoje fazer feito sendo seja seus suas dele dela muito pouco "
            + "tambem porque imovel imoveis cliente clientes corretor corretores elora").split(" "));

    private static final List<RegraTema> TEMAS = List.of(
            new RegraTema(Pattern.compile("comiss|participac|creci|associad|rateio"), "comissão ou participação de corretor",
                    "Lei 6.530/78 e contrato de associação"),
            new RegraTema(Pattern.compile("garantia|caucao|fianca|fiador|multa|reajust|despejo"), "regras do contrato de locação", "Lei 8.245/91"),
            new RegraTema(Pattern.compile("dados pessoais|\\bcpf\\b|lista de contatos|disparo|mailing|lgpd|cadastro de (clientes|leads)"),
                    "dados pessoais de clientes", "Lei 13.709/2018 (LGPD)"),
            new RegraTema(Pattern.compile("anunci|publicidade|divulga"), "anúncio de imóvel", "Lei 6.530/78, art. 20, III e IV"),
            new RegraTema(Pattern.compile("cobranca|repasse|boleto|taxa de"), "cobrança ou repasse",
                    "Lei 8.245/91, art. 22, e contrato de administração"));

    private static final Pattern MEDIDA = Pattern.compile("\\d|%|por cento|\\b(dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|doze|metade|"
            + "dobro|nenhum|nenhuma|zero|dias?|semanas?|mes|meses|trimestre|semestre|ano|anos)\\b");

    public static ValidacaoIdeia validar(Ideia i, List<Ideia> anteriores) {
        String desc = i.descricao(), esp = i.esperado();
        List<Parecida> par = parecidas(i, anteriores);
        String txt = Textos.semAcento(i.titulo() + " " + desc + " " + esp);
        boolean temEsperado = esp.length() >= 10;
        List<Criterio> criterios = List.of(
                new Criterio("descricao", "Ideia explicada", true, desc.length() >= 80,
                        "A explicação está curta: falta dizer o que mudar e como fazer (mínimo de 80 caracteres)."),
                new Criterio("repetida", "Não repete ideia já enviada", true, par.isEmpty(),
                        par.isEmpty() ? "" : "Parecida com \"" + par.get(0).titulo() + "\", de " + par.get(0).autor() + "."),
                new Criterio("esperado", "Resultado esperado informado", false, temEsperado, "O autor não disse que resultado espera."),
                new Criterio("medida", "Resultado que se pode medir", false, temEsperado && MEDIDA.matcher(Textos.semAcento(esp)).find(),
                        "O resultado esperado não traz número nem prazo: os gestores definem a medida ao aprovar."),
                new Criterio("setor", "Setor definido", false, !i.setor().isEmpty() && !"Outra".equals(i.setor()),
                        "A ideia não aponta o setor que melhora."));
        List<Tema> temas = TEMAS.stream().filter(t -> t.padrao().matcher(txt).find()).map(t -> new Tema(t.tema(), t.lei())).toList();
        return new ValidacaoIdeia(criterios, par, temas);
    }

    public int atendidos() {
        return (int) criterios.stream().filter(Criterio::atende).count();
    }

    public int total() {
        return criterios.size();
    }

    /** Todos os itens essenciais atendidos. */
    public boolean essencial() {
        return criterios.stream().allMatch(c -> c.atende() || !c.essencial());
    }

    public boolean completa() {
        return criterios.stream().allMatch(Criterio::atende);
    }

    static Set<String> palavras(Ideia i) {
        Set<String> r = new LinkedHashSet<>();
        Arrays.stream(Textos.semAcento(i.titulo() + " " + i.descricao()).split("[^a-z0-9]+"))
                .filter(w -> w.length() >= 4 && !VAZIAS.contains(w))
                .map(w -> w.replaceAll("s$", ""))
                .forEach(r::add);
        return r;
    }

    /** Ideias enviadas ANTES desta com ao menos 4 palavras em comum e 60% de semelhança. */
    static List<Parecida> parecidas(Ideia i, List<Ideia> todas) {
        Set<String> a = palavras(i);
        if (a.size() < 4) return List.of();
        return todas.stream()
                .filter(o -> !o.id().equals(i.id()) && veioAntes(o, i))
                .map(o -> {
                    Set<String> b = palavras(o);
                    int n = (int) a.stream().filter(b::contains).count();
                    return new Parecida(o.id(), o.titulo(), o.autor(), n, n / (double) Math.max(1, Math.min(a.size(), b.size())));
                })
                .filter(x -> x.comuns() >= 4 && x.semelhanca() >= 0.6)
                .sorted(Comparator.comparingDouble(Parecida::semelhanca).reversed())
                .toList();
    }

    private static boolean veioAntes(Ideia o, Ideia i) {
        int c = o.em().compareTo(i.em());
        return c < 0 || (c == 0 && o.id().compareTo(i.id()) < 0);
    }
}
