package br.com.elora.platform.financeiro.api;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Testcontainers
class FinanceiroApiIT {
    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17-alpine");

    private static final String GALPAO_MES_PASSADO = "00000000-0000-0000-0000-00000000cb02";

    @Autowired
    MockMvc mvc;

    @Test
    void geraRecebeRepassaEPagaDespesa() throws Exception {
        String comp = LocalDate.now().withDayOfMonth(1).toString();
        mvc.perform(post("/api/v1/financeiro/cobrancas/gerar").header("X-Tenant-Id", "elora").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"competencia\":\"" + comp + "\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.criadas", greaterThanOrEqualTo(1)));
        // Idempotente: gerar de novo não duplica.
        mvc.perform(post("/api/v1/financeiro/cobrancas/gerar").header("X-Tenant-Id", "elora").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"competencia\":\"" + comp + "\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.criadas").value(0));

        // Repasse antes do recebimento é recusado.
        mvc.perform(post("/api/v1/financeiro/cobrancas/" + GALPAO_MES_PASSADO + "/repasse").header("X-Tenant-Id", "elora")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"valor\":100}"))
                .andExpect(status().isUnprocessableEntity());

        mvc.perform(post("/api/v1/financeiro/cobrancas/" + GALPAO_MES_PASSADO + "/recebimento").header("X-Tenant-Id", "elora")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"em\":\"" + LocalDate.now() + "\",\"total\":18500}"))
                .andExpect(status().isNoContent());
        // Segundo recebimento da mesma cobrança é recusado.
        mvc.perform(post("/api/v1/financeiro/cobrancas/" + GALPAO_MES_PASSADO + "/recebimento").header("X-Tenant-Id", "elora")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"em\":\"" + LocalDate.now() + "\",\"total\":18500}"))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(post("/api/v1/financeiro/cobrancas/" + GALPAO_MES_PASSADO + "/repasse").header("X-Tenant-Id", "elora")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"valor\":17390}"))
                .andExpect(status().isNoContent());

        mvc.perform(get("/api/v1/financeiro/cobrancas").header("X-Tenant-Id", "elora")).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == '" + GALPAO_MES_PASSADO + "')].repasse.valor").value(17390.0));

        mvc.perform(get("/api/v1/financeiro/despesas").header("X-Tenant-Id", "elora")).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(2)));
        mvc.perform(post("/api/v1/financeiro/despesas/00000000-0000-0000-0000-00000000de01/pagamentos").header("X-Tenant-Id", "elora")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"mes\":\"" + comp.substring(0, 7) + "\"}"))
                .andExpect(status().isNoContent());
        mvc.perform(post("/api/v1/financeiro/despesas").header("X-Tenant-Id", "elora").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descricao\":\" \",\"categoria\":\"sede\",\"valor\":0,\"vencimento\":\"" + comp + "\",\"recorrente\":true}"))
                .andExpect(status().is4xxClientError());
    }
}
