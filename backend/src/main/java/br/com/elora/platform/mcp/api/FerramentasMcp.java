package br.com.elora.platform.mcp.api;

import br.com.elora.platform.casamais.api.CasaMaisDtos.JornadaDto;
import br.com.elora.platform.casamais.api.CasaMaisDtos.ParceiroDto;
import br.com.elora.platform.casamais.api.CasaMaisDtos.PedidoDto;
import br.com.elora.platform.casamais.api.CasaMaisDtos.RegrasDto;
import br.com.elora.platform.casamais.application.CasaMaisCasosDeUso;
import br.com.elora.platform.casamais.domain.Categoria;
import br.com.elora.platform.casamais.domain.ClienteEmJornada;
import br.com.elora.platform.casamais.domain.Parceiro;
import br.com.elora.platform.casamais.domain.PedidoServico;
import br.com.elora.platform.casamais.domain.StatusPedido;
import br.com.elora.platform.shared.domain.Dinheiro;
import br.com.elora.platform.shared.domain.NaoEncontradoException;
import br.com.elora.platform.shared.domain.Relogio;
import br.com.elora.platform.shared.domain.TenantId;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.YearMonth;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.BiFunction;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Ferramentas MCP (somente leitura) do Elora Partner OS. Cada ferramenta chama um caso de uso existente
 * e devolve os mesmos contratos JSON da API REST. O tenant vem sempre do token, nunca dos argumentos.
 */
public class FerramentasMcp {
    private static final int LIMITE_PADRAO = 50;
    private static final int LIMITE_MAXIMO = 200;
    private static final List<String> STATUS = Arrays.stream(StatusPedido.values()).map(StatusPedido::chave).toList();
    private static final List<String> CATEGORIAS = Arrays.stream(Categoria.values()).map(Categoria::chave).toList();
    private static final List<String> PERFIS = List.of("proprietario", "inquilino", "comprador");

    /** Erro de uso da ferramenta (argumento inválido, registro inexistente): volta ao Claude como isError=true. */
    public static class ErroDeFerramenta extends RuntimeException {
        private static final long serialVersionUID = 1L;

        public ErroDeFerramenta(String mensagem) {
            super(mensagem);
        }
    }

    public record Ferramenta(String nome, String titulo, String descricao, Map<String, Object> esquema,
                             BiFunction<TenantId, JsonNode, Map<String, Object>> executar) {
        public Map<String, Object> definicao() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", nome);
            m.put("title", titulo);
            m.put("description", descricao);
            m.put("inputSchema", esquema);
            m.put("annotations", Map.of("title", titulo, "readOnlyHint", true, "destructiveHint", false, "idempotentHint", true, "openWorldHint", false));
            return m;
        }
    }

    private final CasaMaisCasosDeUso casaMais;
    private final Relogio relogio;
    private final Map<String, Ferramenta> ferramentas;

    public FerramentasMcp(CasaMaisCasosDeUso casaMais, Relogio relogio) {
        this.casaMais = casaMais;
        this.relogio = relogio;
        this.ferramentas = Stream.of(
                new Ferramenta("casamais_resumo", "Resumo do Elora Casa+",
                        "Panorama do marketplace Elora Casa+ da imobiliária: pedidos por status, abertos, urgentes, orçamentos aguardando aprovação, "
                                + "serviços feitos com margem ainda não recebida, margem recebida (total e no mês), parceiros ativos, clientes em jornada e regras de repasse. "
                                + "Comece por aqui para perguntas gerais. Valores em reais.",
                        esquema(Map.of(), List.of()), (t, a) -> resumo(t)),
                new Ferramenta("casamais_listar_pedidos", "Listar pedidos de serviço",
                        "Lista os pedidos de serviço do Casa+ (mais recentes primeiro), com cliente, imóvel, corretor, orçamento, margem e avaliação. "
                                + "Filtros opcionais por status, categoria, urgência e só abertos.",
                        esquema(Map.of(
                                "status", enumerado("Status do pedido", STATUS),
                                "categoria", enumerado("Categoria do serviço", CATEGORIAS),
                                "urgente", Map.of("type", "boolean", "description", "Só pedidos urgentes (true) ou só não urgentes (false)"),
                                "somente_abertos", Map.of("type", "boolean", "description", "Só pedidos em aberto (pedido, orçamento ou aprovado)"),
                                "limite", Map.of("type", "integer", "minimum", 1, "maximum", LIMITE_MAXIMO, "description", "Máximo de pedidos (padrão 50)")),
                                List.of()), this::listarPedidos),
                new Ferramenta("casamais_ver_pedido", "Ver um pedido",
                        "Detalhe completo de um pedido de serviço do Casa+ pelo código (ex.: SV-1).",
                        esquema(Map.of("id", Map.of("type", "string", "description", "Código do pedido, ex.: SV-1")), List.of("id")), this::verPedido),
                new Ferramenta("casamais_listar_parceiros", "Listar parceiros",
                        "Parceiros (prestadores de serviço) do Casa+: categorias atendidas, comissão, cidades, prazo e contato.",
                        esquema(Map.of(
                                "categoria", enumerado("Só parceiros que atendem esta categoria", CATEGORIAS),
                                "somente_ativos", Map.of("type", "boolean", "description", "Só parceiros ativos (padrão true)")), List.of()),
                        this::listarParceiros),
                new Ferramenta("casamais_listar_clientes_em_jornada", "Listar clientes em jornada",
                        "Clientes a quem o Casa+ é oferecido: compradores dos últimos 180 dias e locações iniciadas nos últimos 90 dias, com imóvel, corretor e nº de pedidos.",
                        esquema(Map.of("perfil", enumerado("Perfil do cliente", PERFIS)), List.of()), this::listarJornadas),
                new Ferramenta("casamais_ver_regras", "Ver regras de repasse",
                        "Regras de remuneração do Casa+ da imobiliária: % do corretor, % do fundo do Projeto Boa Ideia e taxa da Mudança Plug & Play.",
                        esquema(Map.of(), List.of()), (t, a) -> Map.of("regras", RegrasDto.de(casaMais.obterRegras(t)))))
                .collect(Collectors.toMap(Ferramenta::nome, f -> f, (a, b) -> a, LinkedHashMap::new));
    }

    public List<Map<String, Object>> definicoes() {
        return ferramentas.values().stream().map(Ferramenta::definicao).toList();
    }

    public boolean existe(String nome) {
        return ferramentas.containsKey(nome);
    }

    public Map<String, Object> executar(String nome, TenantId tenant, JsonNode argumentos) {
        return ferramentas.get(nome).executar().apply(tenant, argumentos);
    }

    // ---------- Implementações ----------
    private Map<String, Object> resumo(TenantId t) {
        List<PedidoServico> pedidos = casaMais.listarPedidos(t);
        List<PedidoServico.Dados> d = pedidos.stream().map(PedidoServico::dados).toList();
        YearMonth mes = YearMonth.from(relogio.hoje());

        Map<String, Long> porStatus = new LinkedHashMap<>();
        STATUS.forEach(s -> porStatus.put(s, d.stream().filter(p -> p.status().chave().equals(s)).count()));
        Dinheiro recebidaTotal = soma(d.stream().filter(p -> p.margemRecebida() != null).map(PedidoServico.Dados::margemRecebida));
        Dinheiro recebidaMes = soma(d.stream().filter(p -> p.margemRecebida() != null && p.recebidaEm() != null && YearMonth.from(p.recebidaEm()).equals(mes))
                .map(PedidoServico.Dados::margemRecebida));
        Dinheiro prevista = soma(pedidos.stream().filter(p -> p.status() == StatusPedido.ORCAMENTO || p.status() == StatusPedido.APROVADO).map(PedidoServico::margemPrevista));
        List<String> margemAReceber = d.stream()
                .filter(p -> p.status() == StatusPedido.EXECUTADO && p.margemRecebida() == null && !p.categoria().daElora()).map(PedidoServico.Dados::id).toList();

        List<Parceiro> parceiros = casaMais.listarParceiros(t);
        List<ClienteEmJornada> jornadas = casaMais.listarJornadas(t);

        Map<String, Object> r = new LinkedHashMap<>();
        r.put("dataReferencia", relogio.hoje().toString());
        r.put("pedidos", Map.of(
                "total", d.size(),
                "porStatus", porStatus,
                "abertos", d.stream().filter(p -> p.status().aberto()).count(),
                "urgentesAbertos", d.stream().filter(p -> p.urgente() && p.status().aberto()).map(PedidoServico.Dados::id).toList(),
                "aguardandoAprovacao", d.stream().filter(p -> p.status() == StatusPedido.ORCAMENTO).map(PedidoServico.Dados::id).toList(),
                "executadosComMargemAReceber", margemAReceber));
        r.put("margem", Map.of(
                "recebidaTotal", recebidaTotal.emReais(),
                "recebidaNoMes", recebidaMes.emReais(),
                "mes", mes.toString(),
                "previstaEmOrcamentosEAprovados", prevista.emReais()));
        r.put("parceiros", Map.of("total", parceiros.size(), "ativos", parceiros.stream().filter(Parceiro::ativo).count()));
        r.put("clientesEmJornada", Map.of("total", jornadas.size(), "porPerfil",
                jornadas.stream().collect(Collectors.groupingBy(j -> j.perfil().chave(), LinkedHashMap::new, Collectors.counting()))));
        r.put("regras", RegrasDto.de(casaMais.obterRegras(t)));
        return r;
    }

    private Map<String, Object> listarPedidos(TenantId t, JsonNode a) {
        String status = opcional(a, "status", STATUS);
        String categoria = opcional(a, "categoria", CATEGORIAS);
        Boolean urgente = booleano(a, "urgente");
        boolean abertos = Boolean.TRUE.equals(booleano(a, "somente_abertos"));
        int limite = limite(a);
        List<PedidoServico> filtrados = casaMais.listarPedidos(t).stream()
                .filter(p -> status == null || p.status().chave().equals(status))
                .filter(p -> categoria == null || p.categoria().chave().equals(categoria))
                .filter(p -> urgente == null || p.dados().urgente() == urgente)
                .filter(p -> !abertos || p.status().aberto())
                .toList();
        List<PedidoDto> pagina = filtrados.stream().limit(limite).map(PedidoDto::de).toList();
        return Map.of("total", filtrados.size(), "exibidos", pagina.size(), "pedidos", pagina);
    }

    private Map<String, Object> verPedido(TenantId t, JsonNode a) {
        String id = texto(a, "id");
        if (id == null) throw new ErroDeFerramenta("Informe o código do pedido (id), ex.: SV-1.");
        try {
            return Map.of("pedido", PedidoDto.de(casaMais.buscarPedido(t, id)));
        } catch (NaoEncontradoException e) {
            throw new ErroDeFerramenta("Pedido " + id + " não encontrado.");
        }
    }

    private Map<String, Object> listarParceiros(TenantId t, JsonNode a) {
        String categoria = opcional(a, "categoria", CATEGORIAS);
        Boolean ativos = booleano(a, "somente_ativos");
        boolean soAtivos = ativos == null || ativos;
        List<ParceiroDto> lista = casaMais.listarParceiros(t).stream()
                .filter(p -> !soAtivos || p.ativo())
                .filter(p -> categoria == null || p.chavesDasCategorias().contains(categoria))
                .map(ParceiroDto::de).toList();
        return Map.of("total", lista.size(), "parceiros", lista);
    }

    private Map<String, Object> listarJornadas(TenantId t, JsonNode a) {
        String perfil = opcional(a, "perfil", PERFIS);
        List<JornadaDto> lista = casaMais.listarJornadas(t).stream()
                .filter(j -> perfil == null || j.perfil().chave().equals(perfil))
                .map(JornadaDto::de).toList();
        return Map.of("total", lista.size(), "clientes", lista);
    }

    // ---------- Apoio ----------
    private static Map<String, Object> esquema(Map<String, Object> propriedades, List<String> obrigatorios) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("type", "object");
        m.put("properties", propriedades);
        if (!obrigatorios.isEmpty()) m.put("required", obrigatorios);
        m.put("additionalProperties", false);
        return m;
    }

    private static Map<String, Object> enumerado(String descricao, List<String> valores) {
        return Map.of("type", "string", "enum", valores, "description", descricao);
    }

    private static String texto(JsonNode a, String campo) {
        JsonNode v = a == null ? null : a.get(campo);
        return v == null || v.isNull() || v.asText().isBlank() ? null : v.asText().strip();
    }

    private static String opcional(JsonNode a, String campo, List<String> aceitos) {
        String v = texto(a, campo);
        if (v != null && !aceitos.contains(v)) throw new ErroDeFerramenta("Valor inválido para " + campo + ": " + v + ". Use um de: " + String.join(", ", aceitos));
        return v;
    }

    private static Boolean booleano(JsonNode a, String campo) {
        JsonNode v = a == null ? null : a.get(campo);
        if (v == null || v.isNull()) return null;
        if (!v.isBoolean()) throw new ErroDeFerramenta(campo + " deve ser true ou false.");
        return v.booleanValue();
    }

    private static int limite(JsonNode a) {
        JsonNode v = a == null ? null : a.get("limite");
        if (v == null || v.isNull()) return LIMITE_PADRAO;
        if (!v.canConvertToInt()) throw new ErroDeFerramenta("limite deve ser um número inteiro.");
        return Math.max(1, Math.min(LIMITE_MAXIMO, v.asInt()));
    }

    private static Dinheiro soma(Stream<Dinheiro> valores) {
        return valores.reduce(Dinheiro.ZERO, Dinheiro::mais);
    }
}
