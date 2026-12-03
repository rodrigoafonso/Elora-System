package br.com.elora.platform.ideias.application;

import br.com.elora.platform.ideias.application.port.Conselho;
import br.com.elora.platform.ideias.application.port.Conselho.ConselhoIndisponivelException;
import br.com.elora.platform.ideias.application.port.Conselho.Deliberacao;
import br.com.elora.platform.ideias.domain.AnaliseIdeia;
import br.com.elora.platform.ideias.domain.Ideia;
import br.com.elora.platform.ideias.domain.Parecer;
import br.com.elora.platform.ideias.domain.Recomendacao;
import br.com.elora.platform.ideias.domain.ValidacaoIdeia;
import br.com.elora.platform.shared.domain.RegraVioladaException;
import java.util.List;
import java.util.Optional;

/**
 * Caso de uso: validação do sistema + análise da ideia pelo conselho de IA.
 * É chamado uma vez por ideia (no envio) ou pelo botão "Analisar"; nunca em laço nem por tempo.
 * Sem conselho (sem chave, fora do ar ou resposta fora do formato), a ideia segue só com a validação.
 */
public class AnaliseDeIdeias {
    public static final int MAX_OUTRAS = 500;
    private final Conselho conselho;
    private final String empresa;

    public AnaliseDeIdeias(Conselho conselho, String empresa) {
        this.conselho = conselho;
        this.empresa = empresa;
    }

    public record VotoMembro(String modelo, String recomendacao) {}

    public record ResumoConselho(List<VotoMembro> membros, List<Conselho.Posicao> ranking, String presidente) {}

    public record Resultado(ValidacaoIdeia validacao, Optional<AnaliseIdeia> analise, Parecer parecer, Optional<ResumoConselho> conselho,
            String aviso) {}

    public Resultado analisar(Ideia ideia, List<Ideia> outras) {
        RegraVioladaException.exigir(!ideia.titulo().isEmpty(), "Informe o título da ideia.");
        RegraVioladaException.exigir(outras.size() <= MAX_OUTRAS, "Envie no máximo " + MAX_OUTRAS + " ideias anteriores.");
        ValidacaoIdeia v = ValidacaoIdeia.validar(ideia, outras);
        if (!conselho.configurado()) {
            return semAnalise(v, "O conselho de IA não está configurado (falta a chave da OpenRouter). A ideia segue com a validação do sistema.");
        }
        Deliberacao d;
        try {
            d = conselho.deliberar(PerguntaDaIdeia.montar(empresa, ideia, v, outras));
        } catch (ConselhoIndisponivelException e) {
            return semAnalise(v, "O conselho de IA não respondeu agora. A análise fica pendente; tente de novo.");
        }
        Optional<AnaliseIdeia> a = AnaliseIdeia.conferir(d.respostaFinal());
        var resumo = new ResumoConselho(
                d.votos().stream().map(x -> new VotoMembro(x.modelo(),
                        x.resposta() == null ? null : Recomendacao.daChave(x.resposta().get("recomendacao")).map(Recomendacao::chave).orElse(null)))
                        .toList(),
                d.ranking(), d.presidente());
        return new Resultado(v, a, Parecer.de(v, a), Optional.of(resumo),
                a.isPresent() ? null : "A resposta do conselho veio fora do formato e foi descartada. A análise fica pendente.");
    }

    private static Resultado semAnalise(ValidacaoIdeia v, String aviso) {
        return new Resultado(v, Optional.empty(), Parecer.de(v, Optional.empty()), Optional.empty(), aviso);
    }
}
