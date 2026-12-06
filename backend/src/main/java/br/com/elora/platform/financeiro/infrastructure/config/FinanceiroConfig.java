package br.com.elora.platform.financeiro.infrastructure.config;

import br.com.elora.platform.financeiro.application.FinanceiroCasosDeUso;
import br.com.elora.platform.financeiro.application.port.FinanceiroRepository;
import br.com.elora.platform.financeiro.infrastructure.persistence.JdbcFinanceiroRepository;
import br.com.elora.platform.shared.domain.Relogio;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

/** Composição do módulo Financeiro (mesmo padrão da Locação). */
@Configuration(proxyBeanMethods = false)
public class FinanceiroConfig {

    @Bean
    FinanceiroRepository financeiroRepository(JdbcClient jdbc) {
        return new JdbcFinanceiroRepository(jdbc);
    }

    @Bean
    FinanceiroCasosDeUso financeiroCasosDeUso(FinanceiroRepository repo, Relogio relogio) {
        return new Transacional(repo, relogio);
    }

    /** Transação por caso de uso: as cobranças de um mês são geradas juntas ou nenhuma é. */
    @Transactional
    static class Transacional extends FinanceiroCasosDeUso {
        Transacional(FinanceiroRepository repo, Relogio relogio) {
            super(repo, relogio);
        }
    }
}
