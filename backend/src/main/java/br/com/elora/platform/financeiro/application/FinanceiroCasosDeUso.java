package br.com.elora.platform.financeiro.application;

import br.com.elora.platform.financeiro.application.port.FinanceiroRepository;
import br.com.elora.platform.financeiro.domain.Financeiro.Cobranca;
import br.com.elora.platform.financeiro.domain.Financeiro.ContratoParaCobrar;
import br.com.elora.platform.financeiro.domain.Financeiro.DadosDespesa;
import br.com.elora.platform.financeiro.domain.Financeiro.Despesa;
import br.com.elora.platform.financeiro.domain.Financeiro.Participacao;
import br.com.elora.platform.financeiro.domain.RegrasFinanceiras;
import br.com.elora.platform.shared.domain.NaoEncontradoException;
import br.com.elora.platform.shared.domain.Relogio;
import br.com.elora.platform.shared.domain.RegraVioladaException;
import br.com.elora.platform.shared.domain.TenantId;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;

/** Casos de uso do Financeiro. Java puro; a transação é aberta na configuração do módulo. */
public class FinanceiroCasosDeUso {
    private final FinanceiroRepository repo;
    private final Relogio relogio;

    public FinanceiroCasosDeUso(FinanceiroRepository repo, Relogio relogio) {
        this.repo = repo;
        this.relogio = relogio;
    }

    public List<Cobranca> cobrancas(TenantId t) {
        return repo.cobrancas(t);
    }

    /** Gera as cobranças da competência para os contratos ativos que ainda não têm. Idempotente. */
    public int gerarCobrancas(TenantId t, LocalDate competencia) {
        RegraVioladaException.exigir(RegrasFinanceiras.primeiroDoMes(competencia), "A competência é o primeiro dia do mês.");
        List<ContratoParaCobrar> cs = repo.contratosSemCobranca(t, competencia);
        for (ContratoParaCobrar c : cs)
            repo.criarCobranca(t, c.id(), competencia, RegrasFinanceiras.vencimento(competencia, c.diaVencimento()), RegrasFinanceiras.itens(c));
        return cs.size();
    }

    public void receber(TenantId t, String cobrancaId, LocalDate em, BigDecimal total) {
        Cobranca c = buscar(t, cobrancaId);
        List<String> ps = RegrasFinanceiras.validarRecebimento(c.recebimento() != null, em, total, relogio.hoje());
        RegraVioladaException.exigir(ps.isEmpty(), String.join(" ", ps));
        BigDecimal tot = total.setScale(2, RoundingMode.HALF_UP);
        repo.registrarRecebimento(t, cobrancaId, em, RegrasFinanceiras.aluguelRecebido(tot, c.aluguel()), tot);
    }

    public void repassar(TenantId t, String cobrancaId, LocalDate em, BigDecimal valor) {
        Cobranca c = buscar(t, cobrancaId);
        RegraVioladaException.exigir(c.recebimento() != null, "Repasse só depois do recebimento.");
        RegraVioladaException.exigir(c.repasse() == null, "Este repasse já foi registrado.");
        RegraVioladaException.exigir(valor != null && valor.signum() >= 0 && valor.compareTo(c.recebimento().total()) <= 0,
                "O repasse não pode passar do valor recebido.");
        repo.registrarRepasse(t, cobrancaId, em == null ? relogio.hoje() : em, valor.setScale(2, RoundingMode.HALF_UP));
    }

    public List<Participacao> participacoes(TenantId t) {
        return repo.participacoes(t);
    }

    public void pagarParticipacao(TenantId t, String id, LocalDate em) {
        RegraVioladaException.exigir(repo.pagarParticipacao(t, id, em == null ? relogio.hoje() : em), "Só participações a pagar podem ser pagas.");
    }

    public List<Despesa> despesas(TenantId t) {
        return repo.despesas(t);
    }

    public Despesa salvarDespesa(TenantId t, String id, DadosDespesa d) {
        List<String> ps = RegrasFinanceiras.validarDespesa(d);
        RegraVioladaException.exigir(ps.isEmpty(), String.join(" ", ps));
        return repo.salvarDespesa(t, id, d);
    }

    public void pagarDespesa(TenantId t, String id, String mes, LocalDate em) {
        RegraVioladaException.exigir(mes != null && mes.matches("\\d{4}-\\d{2}"), "Informe o mês (aaaa-mm).");
        if (!repo.pagarDespesa(t, id, mes, em == null ? relogio.hoje() : em)) throw new NaoEncontradoException("Despesa não encontrada.");
    }

    private Cobranca buscar(TenantId t, String id) {
        return repo.cobranca(t, id).orElseThrow(() -> new NaoEncontradoException("Cobrança não encontrada."));
    }
}
