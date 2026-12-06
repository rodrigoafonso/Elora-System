package br.com.elora.platform.financeiro.api;

import br.com.elora.platform.financeiro.api.FinanceiroDtos.CobrancaDto;
import br.com.elora.platform.financeiro.api.FinanceiroDtos.DespesaDto;
import br.com.elora.platform.financeiro.api.FinanceiroDtos.DespesaRequest;
import br.com.elora.platform.financeiro.api.FinanceiroDtos.GerarRequest;
import br.com.elora.platform.financeiro.api.FinanceiroDtos.GerarResposta;
import br.com.elora.platform.financeiro.api.FinanceiroDtos.PagamentoDespesaRequest;
import br.com.elora.platform.financeiro.api.FinanceiroDtos.PagamentoRequest;
import br.com.elora.platform.financeiro.api.FinanceiroDtos.RecebimentoRequest;
import br.com.elora.platform.financeiro.api.FinanceiroDtos.RepasseRequest;
import br.com.elora.platform.financeiro.application.FinanceiroCasosDeUso;
import br.com.elora.platform.financeiro.domain.Financeiro.Participacao;
import br.com.elora.platform.shared.api.TenantAtual;
import br.com.elora.platform.shared.domain.TenantId;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/financeiro")
@Tag(name = "Financeiro", description = "Cobrança, recebimento, repasse, participações e despesas")
public class FinanceiroController {
    private final FinanceiroCasosDeUso casos;

    public FinanceiroController(FinanceiroCasosDeUso casos) {
        this.casos = casos;
    }

    @GetMapping("/cobrancas")
    public List<CobrancaDto> cobrancas(@TenantAtual TenantId t) {
        return casos.cobrancas(t).stream().map(CobrancaDto::de).toList();
    }

    @PostMapping("/cobrancas/gerar")
    @Operation(summary = "Gera as cobranças da competência para os contratos ativos que ainda não têm (idempotente)")
    public GerarResposta gerar(@TenantAtual TenantId t, @Valid @RequestBody GerarRequest r) {
        return new GerarResposta(casos.gerarCobrancas(t, r.competencia()));
    }

    @PostMapping("/cobrancas/{id}/recebimento")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Registra o recebimento. O banco gera a participação do corretor; o repasse fica a registrar.")
    public void receber(@TenantAtual TenantId t, @PathVariable String id, @Valid @RequestBody RecebimentoRequest r) {
        casos.receber(t, id, r.em(), r.total());
    }

    @PostMapping("/cobrancas/{id}/repasse")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void repassar(@TenantAtual TenantId t, @PathVariable String id, @Valid @RequestBody RepasseRequest r) {
        casos.repassar(t, id, r.em(), r.valor());
    }

    @GetMapping("/participacoes")
    public List<Participacao> participacoes(@TenantAtual TenantId t) {
        return casos.participacoes(t);
    }

    @PostMapping("/participacoes/{id}/pagamento")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void pagarParticipacao(@TenantAtual TenantId t, @PathVariable String id, @RequestBody PagamentoRequest r) {
        casos.pagarParticipacao(t, id, r.em());
    }

    @GetMapping("/despesas")
    public List<DespesaDto> despesas(@TenantAtual TenantId t) {
        return casos.despesas(t).stream().map(DespesaDto::de).toList();
    }

    @PostMapping("/despesas")
    @ResponseStatus(HttpStatus.CREATED)
    public DespesaDto criarDespesa(@TenantAtual TenantId t, @Valid @RequestBody DespesaRequest r) {
        return DespesaDto.de(casos.salvarDespesa(t, null, r.dados()));
    }

    @PutMapping("/despesas/{id}")
    public DespesaDto atualizarDespesa(@TenantAtual TenantId t, @PathVariable String id, @Valid @RequestBody DespesaRequest r) {
        return DespesaDto.de(casos.salvarDespesa(t, id, r.dados()));
    }

    @PostMapping("/despesas/{id}/pagamentos")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void pagarDespesa(@TenantAtual TenantId t, @PathVariable String id, @Valid @RequestBody PagamentoDespesaRequest r) {
        casos.pagarDespesa(t, id, r.mes(), r.em());
    }
}
