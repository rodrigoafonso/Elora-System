package br.com.elora.platform.financeiro.application.port;

import br.com.elora.platform.financeiro.domain.Financeiro.Cobranca;
import br.com.elora.platform.financeiro.domain.Financeiro.ContratoParaCobrar;
import br.com.elora.platform.financeiro.domain.Financeiro.DadosDespesa;
import br.com.elora.platform.financeiro.domain.Financeiro.Despesa;
import br.com.elora.platform.financeiro.domain.Financeiro.Item;
import br.com.elora.platform.financeiro.domain.Financeiro.Participacao;
import br.com.elora.platform.shared.domain.TenantId;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface FinanceiroRepository {
    List<Cobranca> cobrancas(TenantId t);

    Optional<Cobranca> cobranca(TenantId t, String id);

    /** Contratos ativos sem cobrança na competência. */
    List<ContratoParaCobrar> contratosSemCobranca(TenantId t, LocalDate competencia);

    void criarCobranca(TenantId t, String contratoId, LocalDate competencia, LocalDate vencimento, List<Item> itens);

    /** Insere o recebimento; o banco gera a participação do corretor (trigger gerar_participacao). */
    void registrarRecebimento(TenantId t, String cobrancaId, LocalDate em, BigDecimal aluguel, BigDecimal total);

    void registrarRepasse(TenantId t, String cobrancaId, LocalDate em, BigDecimal valor);

    List<Participacao> participacoes(TenantId t);

    /** Marca como paga uma participação "a_pagar". Devolve false se não existe ou não está a pagar. */
    boolean pagarParticipacao(TenantId t, String id, LocalDate em);

    List<Despesa> despesas(TenantId t);

    Despesa salvarDespesa(TenantId t, String id, DadosDespesa d);

    boolean pagarDespesa(TenantId t, String id, String mes, LocalDate em);
}
