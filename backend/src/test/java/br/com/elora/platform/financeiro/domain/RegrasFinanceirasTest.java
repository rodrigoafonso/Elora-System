package br.com.elora.platform.financeiro.domain;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.elora.platform.financeiro.domain.Financeiro.ContratoParaCobrar;
import br.com.elora.platform.financeiro.domain.Financeiro.DadosDespesa;
import br.com.elora.platform.financeiro.domain.Financeiro.Item;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class RegrasFinanceirasTest {

    @Test
    void vencimentoUsaOUltimoDiaQuandoODiaNaoExiste() {
        assertThat(RegrasFinanceiras.vencimento(LocalDate.of(2027, 2, 1), 31)).isEqualTo(LocalDate.of(2027, 2, 28));
        assertThat(RegrasFinanceiras.vencimento(LocalDate.of(2026, 12, 1), 5)).isEqualTo(LocalDate.of(2026, 12, 5));
    }

    @Test
    void reciboDiscriminadoSemTaxaNemIntermediacao() {
        var c = new ContratoParaCobrar("c", 5, new BigDecimal("2400.00"), new BigDecimal("520.00"), null, "Taxa extra", BigDecimal.ZERO);
        assertThat(RegrasFinanceiras.itens(c)).extracting(Item::tipo).containsExactly("aluguel", "condominio_ordinario");
    }

    @Test
    void recebimentoRecusaDuplicadoDataFuturaEValorZero() {
        LocalDate hoje = LocalDate.of(2026, 12, 6);
        assertThat(RegrasFinanceiras.validarRecebimento(true, hoje.plusDays(1), BigDecimal.ZERO, hoje)).hasSize(3);
        assertThat(RegrasFinanceiras.validarRecebimento(false, hoje, new BigDecimal("10"), hoje)).isEmpty();
    }

    @Test
    void aluguelRecebidoNuncaPassaDoAluguel() {
        assertThat(RegrasFinanceiras.aluguelRecebido(new BigDecimal("2920.00"), new BigDecimal("2400.00"))).isEqualByComparingTo("2400.00");
        assertThat(RegrasFinanceiras.aluguelRecebido(new BigDecimal("1000.00"), new BigDecimal("2400.00"))).isEqualByComparingTo("1000.00");
    }

    @Test
    void despesaExigeDescricaoValorEVencimento() {
        assertThat(RegrasFinanceiras.validarDespesa(new DadosDespesa(" ", null, BigDecimal.ZERO, null, true))).hasSize(4);
    }
}
