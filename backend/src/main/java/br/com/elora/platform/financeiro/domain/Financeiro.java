package br.com.elora.platform.financeiro.domain;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** Modelos de leitura do Financeiro (valores em reais, 2 casas). */
public final class Financeiro {
    private Financeiro() {}

    public enum Categoria { sede, sistemas, contabilidade, marketing, pessoal, impostos, outros }

    public record Item(String tipo, String descricao, BigDecimal valor) {}

    public record Pessoa(String id, String nome, String telefone, String tipo) {}

    public record Imovel(String id, String codigo, String descricao, String bairro, String cidade, boolean residencial) {}

    public record Recebimento(LocalDate em, BigDecimal total, BigDecimal aluguel) {}

    public record Repasse(LocalDate em, BigDecimal valor) {}

    public record Cobranca(String id, String contratoId, LocalDate competencia, LocalDate vencimento, List<Item> itens,
            BigDecimal taxaAdmPct, BigDecimal intermediacao, Integer diaRepasse, Imovel imovel, Pessoa locatario, Pessoa locador,
            Recebimento recebimento, Repasse repasse) {
        public BigDecimal total() {
            return itens.stream().map(Item::valor).reduce(BigDecimal.ZERO, BigDecimal::add);
        }

        public BigDecimal aluguel() {
            return itens.stream().filter(i -> "aluguel".equals(i.tipo())).map(Item::valor).reduce(BigDecimal.ZERO, BigDecimal::add);
        }
    }

    public record Corretor(String id, String nome) {}

    public record Participacao(String id, String contratoId, String imovelCodigo, Corretor corretor, LocalDate competencia,
            BigDecimal aluguelRecebido, BigDecimal taxaAdmPct, BigDecimal receitaBruta, BigDecimal custoDiretoPct,
            BigDecimal receitaElegivel, BigDecimal participacaoPct, BigDecimal valor, String status, String motivoRetencao,
            LocalDate pagoEm) {}

    public record DadosDespesa(String descricao, Categoria categoria, BigDecimal valor, LocalDate vencimento, boolean recorrente) {}

    public record Despesa(String id, String descricao, Categoria categoria, BigDecimal valor, LocalDate vencimento, boolean recorrente,
            Map<String, LocalDate> pagas) {}

    /** Contrato ativo, com o necessário para montar a cobrança do mês. */
    public record ContratoParaCobrar(String id, int diaVencimento, BigDecimal aluguel, BigDecimal condominio, BigDecimal iptu,
            String extraDescricao, BigDecimal extraValor) {}
}
