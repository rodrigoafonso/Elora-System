package br.com.elora.platform.financeiro.domain;

import br.com.elora.platform.financeiro.domain.Financeiro.ContratoParaCobrar;
import br.com.elora.platform.financeiro.domain.Financeiro.DadosDespesa;
import br.com.elora.platform.financeiro.domain.Financeiro.Item;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;

/** Regras puras do Financeiro (as mesmas do front-end em domain/financeiro). */
public final class RegrasFinanceiras {
    private RegrasFinanceiras() {}

    /** Vencimento na competência: o dia do contrato ou o último dia do mês, se não existir. */
    public static LocalDate vencimento(LocalDate competencia, int dia) {
        YearMonth m = YearMonth.from(competencia);
        return m.atDay(Math.min(Math.max(dia, 1), m.lengthOfMonth()));
    }

    /** Itens do recibo discriminado (Lei 8.245/91, art. 22, VI). Taxa e intermediação nunca vão ao locatário (art. 22, VII). */
    public static List<Item> itens(ContratoParaCobrar c) {
        List<Item> l = new ArrayList<>();
        l.add(new Item("aluguel", "Aluguel", c.aluguel()));
        if (positivo(c.condominio())) l.add(new Item("condominio_ordinario", "Condomínio", c.condominio()));
        if (positivo(c.iptu())) l.add(new Item("iptu", "IPTU", c.iptu()));
        if (positivo(c.extraValor())) l.add(new Item("outro_encargo_permitido", c.extraDescricao() == null || c.extraDescricao().isBlank() ? "Outro encargo" : c.extraDescricao(), c.extraValor()));
        return l;
    }

    public static List<String> validarRecebimento(boolean jaRecebida, LocalDate em, BigDecimal total, LocalDate hoje) {
        List<String> p = new ArrayList<>();
        if (jaRecebida) p.add("Esta cobrança já foi recebida.");
        if (em == null) p.add("Informe a data do recebimento.");
        else if (em.isAfter(hoje)) p.add("A data do recebimento não pode ser futura.");
        if (total == null || total.signum() <= 0) p.add("Informe o valor recebido.");
        return p;
    }

    /** Parte do valor recebido que é aluguel (base da taxa e da participação). */
    public static BigDecimal aluguelRecebido(BigDecimal total, BigDecimal aluguel) {
        return total.min(aluguel);
    }

    public static List<String> validarDespesa(DadosDespesa d) {
        List<String> p = new ArrayList<>();
        if (d.descricao() == null || d.descricao().isBlank()) p.add("Descreva a despesa.");
        if (d.categoria() == null) p.add("Escolha a categoria.");
        if (d.valor() == null || d.valor().signum() <= 0) p.add("Informe um valor maior que zero.");
        if (d.vencimento() == null) p.add("Informe a data de vencimento.");
        return p;
    }

    public static boolean primeiroDoMes(LocalDate d) {
        return d != null && d.getDayOfMonth() == 1;
    }

    private static boolean positivo(BigDecimal v) {
        return v != null && v.signum() > 0;
    }
}
