package br.com.elora.platform.financeiro.infrastructure.persistence;

import br.com.elora.platform.financeiro.application.port.FinanceiroRepository;
import br.com.elora.platform.financeiro.domain.Financeiro.Categoria;
import br.com.elora.platform.financeiro.domain.Financeiro.Cobranca;
import br.com.elora.platform.financeiro.domain.Financeiro.ContratoParaCobrar;
import br.com.elora.platform.financeiro.domain.Financeiro.Corretor;
import br.com.elora.platform.financeiro.domain.Financeiro.DadosDespesa;
import br.com.elora.platform.financeiro.domain.Financeiro.Despesa;
import br.com.elora.platform.financeiro.domain.Financeiro.Imovel;
import br.com.elora.platform.financeiro.domain.Financeiro.Item;
import br.com.elora.platform.financeiro.domain.Financeiro.Participacao;
import br.com.elora.platform.financeiro.domain.Financeiro.Pessoa;
import br.com.elora.platform.financeiro.domain.Financeiro.Recebimento;
import br.com.elora.platform.financeiro.domain.Financeiro.Repasse;
import br.com.elora.platform.shared.domain.TenantId;
import java.math.BigDecimal;
import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Financeiro sobre app.cobranca, cobranca_item, recebimento, lancamento_participacao (V1) e repasse, despesa (V10). */
public class JdbcFinanceiroRepository implements FinanceiroRepository {
    /** Janela de leitura: 24 meses bastam para o caixa, a DIMOB do ano anterior e a reforma tributária. */
    private static final int MESES = 24;
    private static final String COBRANCAS = """
            select cb.id::text as id, cb.contrato_id::text as contrato_id, cb.competencia, cb.vencimento,
                   c.taxa_adm_pct, c.intermediacao, c.dia_repasse, c.tipo::text as tipo_loc,
                   im.id::text as im_id, im.codigo, im.descricao, im.bairro, im.cidade,
                   lt.id::text as lt_id, lt.nome as lt_nome, lt.telefone as lt_tel, lt.tipo as lt_tipo,
                   ld.id::text as ld_id, ld.nome as ld_nome, ld.telefone as ld_tel, ld.tipo as ld_tipo,
                   r.recebido_em, r.total_recebido, r.aluguel_recebido, rp.pago_em as rp_em, rp.valor as rp_valor
              from app.cobranca cb
              join app.contrato_locacao c on c.id = cb.contrato_id
              join app.imovel im on im.id = c.imovel_id
              join app.pessoa lt on lt.id = c.locatario_id
              join app.pessoa ld on ld.id = c.locador_id
              left join app.recebimento r on r.cobranca_id = cb.id
              left join app.repasse rp on rp.cobranca_id = cb.id
             where cb.tenant_id = :t
            """;
    private final JdbcClient jdbc;

    public JdbcFinanceiroRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public List<Cobranca> cobrancas(TenantId t) {
        Date desde = Date.valueOf(LocalDate.now().withDayOfMonth(1).minusMonths(MESES));
        Map<String, List<Item>> itens = jdbc.sql("""
                select i.cobranca_id::text as cb, i.tipo::text as tipo, coalesce(i.descricao, '') as descricao, i.valor
                  from app.cobranca_item i join app.cobranca cb on cb.id = i.cobranca_id
                 where cb.tenant_id = :t and cb.competencia >= :desde order by i.id
                """).param("t", t.valor()).param("desde", desde)
                .query((rs, n) -> Map.entry(rs.getString("cb"), new Item(rs.getString("tipo"), rotulo(rs.getString("tipo"), rs.getString("descricao")), rs.getBigDecimal("valor"))))
                .list().stream().collect(Collectors.groupingBy(Map.Entry::getKey, LinkedHashMap::new, Collectors.mapping(Map.Entry::getValue, Collectors.toList())));
        return jdbc.sql(COBRANCAS + " and cb.competencia >= :desde order by cb.competencia desc, cb.vencimento")
                .param("t", t.valor()).param("desde", desde)
                .query((rs, n) -> cobranca(rs, itens.getOrDefault(rs.getString("id"), List.of()))).list();
    }

    @Override
    public Optional<Cobranca> cobranca(TenantId t, String id) {
        if (!uuid(id)) return Optional.empty();
        List<Item> itens = jdbc.sql("select tipo::text as tipo, coalesce(descricao, '') as descricao, valor from app.cobranca_item where cobranca_id = :id::uuid order by id")
                .param("id", id).query((rs, n) -> new Item(rs.getString("tipo"), rotulo(rs.getString("tipo"), rs.getString("descricao")), rs.getBigDecimal("valor"))).list();
        return jdbc.sql(COBRANCAS + " and cb.id = :id::uuid").param("t", t.valor()).param("id", id).query((rs, n) -> cobranca(rs, itens)).optional();
    }

    @Override
    public List<ContratoParaCobrar> contratosSemCobranca(TenantId t, LocalDate competencia) {
        return jdbc.sql("""
                select c.id::text as id, c.dia_vencimento, c.aluguel, c.condominio, c.iptu, c.extra_loc_desc, c.extra_loc_valor
                  from app.contrato_locacao c
                 where c.tenant_id = :t and c.status = 'ativo' and c.inicio <= (:comp::date + interval '1 month' - interval '1 day')
                   and c.fim >= :comp::date
                   and not exists (select 1 from app.cobranca cb where cb.contrato_id = c.id and cb.competencia = :comp::date)
                 order by c.inicio
                """).param("t", t.valor()).param("comp", Date.valueOf(competencia))
                .query((rs, n) -> new ContratoParaCobrar(rs.getString("id"), rs.getInt("dia_vencimento"), rs.getBigDecimal("aluguel"),
                        rs.getBigDecimal("condominio"), rs.getBigDecimal("iptu"), rs.getString("extra_loc_desc"), rs.getBigDecimal("extra_loc_valor")))
                .list();
    }

    @Override
    public void criarCobranca(TenantId t, String contratoId, LocalDate competencia, LocalDate vencimento, List<Item> itens) {
        String id = jdbc.sql("""
                insert into app.cobranca (tenant_id, contrato_id, competencia, vencimento) values (:t, :c::uuid, :comp, :venc)
                returning id::text
                """).param("t", t.valor()).param("c", contratoId).param("comp", Date.valueOf(competencia)).param("venc", Date.valueOf(vencimento))
                .query(String.class).single();
        for (Item i : itens)
            jdbc.sql("insert into app.cobranca_item (tenant_id, cobranca_id, tipo, descricao, valor) values (:t, :cb::uuid, :tipo::app.item_cobranca, :d, :v)")
                    .param("t", t.valor()).param("cb", id).param("tipo", i.tipo()).param("d", i.descricao()).param("v", i.valor()).update();
    }

    @Override
    public void registrarRecebimento(TenantId t, String cobrancaId, LocalDate em, BigDecimal aluguel, BigDecimal total) {
        jdbc.sql("insert into app.recebimento (tenant_id, cobranca_id, recebido_em, aluguel_recebido, total_recebido) values (:t, :cb::uuid, :em, :al, :tot)")
                .param("t", t.valor()).param("cb", cobrancaId).param("em", Date.valueOf(em)).param("al", aluguel).param("tot", total).update();
    }

    @Override
    public void registrarRepasse(TenantId t, String cobrancaId, LocalDate em, BigDecimal valor) {
        jdbc.sql("insert into app.repasse (tenant_id, cobranca_id, pago_em, valor) values (:t, :cb::uuid, :em, :v)")
                .param("t", t.valor()).param("cb", cobrancaId).param("em", Date.valueOf(em)).param("v", valor).update();
    }

    @Override
    public List<Participacao> participacoes(TenantId t) {
        return jdbc.sql("""
                select l.id::text as id, l.contrato_id::text as contrato_id, im.codigo, k.id::text as k_id, k.nome as k_nome, l.competencia,
                       l.aluguel_recebido, l.taxa_adm_pct, l.receita_bruta, l.custo_direto_pct, l.receita_elegivel, l.participacao_pct,
                       l.valor, l.status::text as status, l.motivo_retencao, l.pago_em
                  from app.lancamento_participacao l
                  join app.corretor k on k.id = l.corretor_id
                  join app.contrato_locacao c on c.id = l.contrato_id
                  join app.imovel im on im.id = c.imovel_id
                 where c.tenant_id = :t and l.competencia >= :desde
                 order by l.competencia desc, k.nome
                """).param("t", t.valor()).param("desde", Date.valueOf(LocalDate.now().withDayOfMonth(1).minusMonths(MESES)))
                .query((rs, n) -> new Participacao(rs.getString("id"), rs.getString("contrato_id"), rs.getString("codigo"),
                        new Corretor(rs.getString("k_id"), rs.getString("k_nome")), data(rs, "competencia"), rs.getBigDecimal("aluguel_recebido"),
                        rs.getBigDecimal("taxa_adm_pct"), rs.getBigDecimal("receita_bruta"), rs.getBigDecimal("custo_direto_pct"),
                        rs.getBigDecimal("receita_elegivel"), rs.getBigDecimal("participacao_pct"), rs.getBigDecimal("valor"), rs.getString("status"),
                        rs.getString("motivo_retencao"), data(rs, "pago_em")))
                .list();
    }

    @Override
    public boolean pagarParticipacao(TenantId t, String id, LocalDate em) {
        if (!uuid(id)) return false;
        return jdbc.sql("""
                update app.lancamento_participacao l set status = 'pago', pago_em = :em
                 where l.id = :id::uuid and l.status = 'a_pagar'
                   and exists (select 1 from app.contrato_locacao c where c.id = l.contrato_id and c.tenant_id = :t)
                """).param("t", t.valor()).param("id", id).param("em", Date.valueOf(em)).update() == 1;
    }

    @Override
    public List<Despesa> despesas(TenantId t) {
        Map<String, Map<String, LocalDate>> pagas = new LinkedHashMap<>();
        jdbc.sql("select despesa_id::text as d, mes, pago_em from app.despesa_pagamento where tenant_id = :t").param("t", t.valor())
                .query((rs, n) -> {
                    pagas.computeIfAbsent(rs.getString("d"), k -> new LinkedHashMap<>()).put(rs.getString("mes"), data(rs, "pago_em"));
                    return 0;
                }).list();
        return jdbc.sql("select id::text as id, descricao, categoria, valor, vencimento, recorrente from app.despesa where tenant_id = :t order by vencimento")
                .param("t", t.valor())
                .query((rs, n) -> new Despesa(rs.getString("id"), rs.getString("descricao"), Categoria.valueOf(rs.getString("categoria")),
                        rs.getBigDecimal("valor"), data(rs, "vencimento"), rs.getBoolean("recorrente"), pagas.getOrDefault(rs.getString("id"), Map.of())))
                .list();
    }

    @Override
    public Despesa salvarDespesa(TenantId t, String id, DadosDespesa d) {
        String novoId = id != null && uuid(id) ? id : UUID.randomUUID().toString();
        jdbc.sql("""
                insert into app.despesa (id, tenant_id, descricao, categoria, valor, vencimento, recorrente)
                values (:id::uuid, :t, :d, :c, :v, :venc, :rec)
                on conflict (id) do update set descricao = excluded.descricao, categoria = excluded.categoria, valor = excluded.valor,
                  vencimento = excluded.vencimento, recorrente = excluded.recorrente
                  where app.despesa.tenant_id = excluded.tenant_id
                """).param("id", novoId).param("t", t.valor()).param("d", d.descricao().trim()).param("c", d.categoria().name())
                .param("v", d.valor()).param("venc", Date.valueOf(d.vencimento())).param("rec", d.recorrente()).update();
        return despesas(t).stream().filter(x -> x.id().equals(novoId)).findFirst().orElseThrow();
    }

    @Override
    public boolean pagarDespesa(TenantId t, String id, String mes, LocalDate em) {
        if (!uuid(id)) return false;
        return jdbc.sql("""
                insert into app.despesa_pagamento (despesa_id, tenant_id, mes, pago_em)
                select d.id, d.tenant_id, :mes, :em from app.despesa d where d.id = :id::uuid and d.tenant_id = :t
                on conflict (despesa_id, mes) do update set pago_em = excluded.pago_em
                """).param("t", t.valor()).param("id", id).param("mes", mes).param("em", Date.valueOf(em)).update() == 1;
    }

    private static Cobranca cobranca(ResultSet rs, List<Item> itens) throws SQLException {
        LocalDate recEm = data(rs, "recebido_em");
        LocalDate repEm = data(rs, "rp_em");
        Integer diaRep = rs.getObject("dia_repasse") == null ? null : rs.getInt("dia_repasse");
        return new Cobranca(rs.getString("id"), rs.getString("contrato_id"), data(rs, "competencia"), data(rs, "vencimento"), itens,
                rs.getBigDecimal("taxa_adm_pct"), rs.getBigDecimal("intermediacao"), diaRep,
                new Imovel(rs.getString("im_id"), rs.getString("codigo"), rs.getString("descricao"), nz(rs.getString("bairro")), rs.getString("cidade"),
                        "residencial".equals(rs.getString("tipo_loc"))),
                new Pessoa(rs.getString("lt_id"), rs.getString("lt_nome"), rs.getString("lt_tel"), tipo(rs.getString("lt_tipo"))),
                new Pessoa(rs.getString("ld_id"), rs.getString("ld_nome"), rs.getString("ld_tel"), tipo(rs.getString("ld_tipo"))),
                recEm == null ? null : new Recebimento(recEm, rs.getBigDecimal("total_recebido"), rs.getBigDecimal("aluguel_recebido")),
                repEm == null ? null : new Repasse(repEm, rs.getBigDecimal("rp_valor")));
    }

    private static String rotulo(String tipo, String descricao) {
        if (descricao != null && !descricao.isBlank()) return descricao;
        return switch (tipo) {
            case "aluguel" -> "Aluguel";
            case "condominio_ordinario" -> "Condomínio";
            case "iptu" -> "IPTU";
            case "seguro_incendio" -> "Seguro contra incêndio";
            default -> "Encargo";
        };
    }

    private static String tipo(String s) {
        return s == null ? null : s.trim();
    }

    private static String nz(String s) {
        return s == null ? "" : s;
    }

    private static LocalDate data(ResultSet rs, String col) throws SQLException {
        Date d = rs.getDate(col);
        return d == null ? null : d.toLocalDate();
    }

    private static boolean uuid(String s) {
        try {
            UUID.fromString(s);
            return true;
        } catch (RuntimeException e) {
            return false;
        }
    }
}
