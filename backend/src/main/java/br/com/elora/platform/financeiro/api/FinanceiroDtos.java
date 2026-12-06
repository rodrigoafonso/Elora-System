package br.com.elora.platform.financeiro.api;

import br.com.elora.platform.financeiro.domain.Financeiro;
import br.com.elora.platform.financeiro.domain.Financeiro.Categoria;
import br.com.elora.platform.financeiro.domain.Financeiro.DadosDespesa;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** JSON do Financeiro (espelha frontend/src/infrastructure/financeiro/esquemas.ts). Nulos não são enviados. */
public final class FinanceiroDtos {
    private FinanceiroDtos() {}

    private static final Set<String> TIPOS_TELA = Set.of("aluguel", "condominio_ordinario", "iptu", "seguro_incendio");

    public record ItemDto(String tipo, String descricao, BigDecimal valor) {
        static ItemDto de(Financeiro.Item i) {
            return new ItemDto(TIPOS_TELA.contains(i.tipo()) ? i.tipo() : "outros", i.descricao(), i.valor());
        }
    }

    public record CobrancaDto(String id, String contratoId, LocalDate competencia, LocalDate vencimento, List<ItemDto> itens,
            BigDecimal taxaAdmPct, BigDecimal intermediacao, Integer diaRepasse, Financeiro.Imovel imovel, Financeiro.Pessoa locatario,
            Financeiro.Pessoa locador, Financeiro.Recebimento recebimento, Financeiro.Repasse repasse) {
        static CobrancaDto de(Financeiro.Cobranca c) {
            return new CobrancaDto(c.id(), c.contratoId(), c.competencia(), c.vencimento(), c.itens().stream().map(ItemDto::de).toList(),
                    c.taxaAdmPct(), c.intermediacao(), c.diaRepasse(), c.imovel(), c.locatario(), c.locador(), c.recebimento(), c.repasse());
        }
    }

    public record DespesaDto(String id, String descricao, Categoria categoria, BigDecimal valor, LocalDate vencimento, boolean recorrente,
            Map<String, LocalDate> pagas) {
        static DespesaDto de(Financeiro.Despesa d) {
            return new DespesaDto(d.id(), d.descricao(), d.categoria(), d.valor(), d.vencimento(), d.recorrente(), d.pagas());
        }
    }

    public record GerarRequest(@NotNull LocalDate competencia) {}

    public record GerarResposta(int criadas) {}

    public record RecebimentoRequest(@NotNull LocalDate em, @NotNull BigDecimal total) {}

    public record RepasseRequest(LocalDate em, @NotNull BigDecimal valor) {}

    public record PagamentoRequest(LocalDate em) {}

    public record PagamentoDespesaRequest(@NotNull @Size(min = 7, max = 7) String mes, LocalDate em) {}

    public record DespesaRequest(@NotNull @Size(min = 1, max = 160) String descricao, @NotNull Categoria categoria, @NotNull BigDecimal valor,
            @NotNull LocalDate vencimento, boolean recorrente) {
        DadosDespesa dados() {
            return new DadosDespesa(descricao, categoria, valor, vencimento, recorrente);
        }
    }
}
