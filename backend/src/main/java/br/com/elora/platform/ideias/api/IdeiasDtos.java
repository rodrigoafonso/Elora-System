package br.com.elora.platform.ideias.api;

import br.com.elora.platform.ideias.application.AnaliseDeIdeias;
import br.com.elora.platform.ideias.application.port.Conselho;
import br.com.elora.platform.ideias.domain.AnaliseIdeia;
import br.com.elora.platform.ideias.domain.ValidacaoIdeia;
import java.util.List;

/** Respostas da API do Projeto Boa Ideia (nomes de campos iguais aos do protótipo). */
public final class IdeiasDtos {
    private IdeiasDtos() {}

    public record CriterioDto(String chave, String texto, boolean essencial, boolean atende, String falta) {}

    public record ParecidaDto(String id, String titulo, String autor) {}

    public record TemaDto(String tema, String lei) {}

    public record ValidacaoDto(int ok, int total, boolean essencial, boolean completa, List<CriterioDto> criterios, List<ParecidaDto> parecidas,
            List<TemaDto> temas) {
        static ValidacaoDto de(ValidacaoIdeia v) {
            return new ValidacaoDto(v.atendidos(), v.total(), v.essencial(), v.completa(),
                    v.criterios().stream().map(c -> new CriterioDto(c.chave(), c.texto(), c.essencial(), c.atende(), c.falta())).toList(),
                    v.parecidas().stream().map(p -> new ParecidaDto(p.id(), p.titulo(), p.autor())).toList(),
                    v.temas().stream().map(t -> new TemaDto(t.tema(), t.lei())).toList());
        }
    }

    public record AnaliseDto(String recomendacao, String motivo, String resumo, String beneficio, String riscos, String indicador, int prazoDias,
            String impacto, String esforco) {
        static AnaliseDto de(AnaliseIdeia a) {
            return new AnaliseDto(a.recomendacao().chave(), a.motivo(), a.resumo(), a.beneficio(), a.riscos(), a.indicador(), a.prazoDias(),
                    a.impacto(), a.esforco());
        }
    }

    public record ConselhoDto(List<AnaliseDeIdeias.VotoMembro> membros, List<Conselho.Posicao> ranking, String presidente) {}

    public record AnaliseResposta(ValidacaoDto validacao, AnaliseDto analise, String encaminhamento, boolean travada, ConselhoDto conselho,
            String aviso) {
        static AnaliseResposta de(AnaliseDeIdeias.Resultado r) {
            return new AnaliseResposta(ValidacaoDto.de(r.validacao()), r.analise().map(AnaliseDto::de).orElse(null), r.parecer().encaminhamento(),
                    r.parecer().travada(), r.conselho().map(c -> new ConselhoDto(c.membros(), c.ranking(), c.presidente())).orElse(null), r.aviso());
        }
    }
}
