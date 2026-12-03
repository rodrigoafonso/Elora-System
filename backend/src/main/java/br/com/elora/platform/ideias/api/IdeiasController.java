package br.com.elora.platform.ideias.api;

import br.com.elora.platform.ideias.application.AnaliseDeIdeias;
import br.com.elora.platform.ideias.domain.Ideia;
import br.com.elora.platform.shared.api.TenantAtual;
import br.com.elora.platform.shared.domain.TenantId;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Adaptador HTTP do Projeto Boa Ideia. */
@RestController
@RequestMapping("/api/v1/ideias")
@Tag(name = "Projeto Boa Ideia", description = "Validação do sistema e análise das ideias pelo conselho de IA")
public class IdeiasController {
    private final AnaliseDeIdeias analise;

    public IdeiasController(AnaliseDeIdeias analise) {
        this.analise = analise;
    }

    public record IdeiaDto(@Size(max = 80) String id, @NotBlank @Size(max = 200) String titulo, @Size(max = 5000) String descricao,
            @Size(max = 2000) String esperado, @Size(max = 80) String setor, @Size(max = 120) String autor, @Size(max = 40) String em) {
        Ideia paraDominio() {
            return new Ideia(id, titulo, descricao, esperado, setor, autor, em);
        }
    }

    public record AnaliseRequest(@NotNull @Valid IdeiaDto ideia, @Size(max = AnaliseDeIdeias.MAX_OUTRAS) List<@Valid IdeiaDto> outras) {}

    @PostMapping("/analise")
    @Operation(summary = "Valida a ideia e pede a análise ao conselho de IA (uma chamada por ideia; leva até 1-2 minutos)")
    public IdeiasDtos.AnaliseResposta analisar(@TenantAtual TenantId tenant, @Valid @RequestBody AnaliseRequest r) {
        List<Ideia> outras = r.outras() == null ? List.of() : r.outras().stream().map(IdeiaDto::paraDominio).toList();
        return IdeiasDtos.AnaliseResposta.de(analise.analisar(r.ideia().paraDominio(), outras));
    }
}
