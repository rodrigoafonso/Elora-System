package br.com.elora.platform.ideias.infrastructure.config;

import br.com.elora.platform.ideias.application.AnaliseDeIdeias;
import br.com.elora.platform.ideias.application.port.Conselho;
import br.com.elora.platform.ideias.infrastructure.conselho.OpenRouterConselho;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Duration;
import java.util.Arrays;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Composição do módulo Projeto Boa Ideia. Propriedades em elora.conselho.* (application.yml). */
@Configuration(proxyBeanMethods = false)
public class IdeiasConfig {

    @Bean
    Conselho conselho(@Value("${elora.conselho.chave:}") String chave, @Value("${elora.conselho.url}") String url,
            @Value("${elora.conselho.membros}") String membros, @Value("${elora.conselho.presidente}") String presidente,
            @Value("${elora.conselho.limite-segundos:120}") long limiteSegundos, ObjectMapper json) {
        Duration limite = Duration.ofSeconds(limiteSegundos);
        return new OpenRouterConselho(OpenRouterConselho.openRouter(url, chave, limite, json),
                Arrays.stream(membros.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList(), presidente.trim(),
                !chave.isBlank(), limite, json);
    }

    @Bean
    AnaliseDeIdeias analiseDeIdeias(Conselho conselho, @Value("${elora.empresa:Elora Inteligência Imobiliária}") String empresa) {
        return new AnaliseDeIdeias(conselho, empresa);
    }
}
