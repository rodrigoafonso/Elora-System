import { casosDeUsoCasaMais } from '@/application/casamais/casosDeUso';
import { casosDeUsoFinanceiro } from '@/application/financeiro/casosDeUso';
import { casosDeUsoLocacao } from '@/application/locacao/casosDeUso';
import type { CasaMaisRepositories } from '@/application/ports/casamais';
import type { FinanceiroRepository } from '@/application/ports/financeiro';
import type { LocacaoRepositories } from '@/application/ports/locacao';
import { env } from '@/config/env';
import { casaMaisHttp } from '../casamais/httpRepositories';
import { criarCasaMaisMemoria } from '../casamais/memoria';
import { financeiroHttp } from '../financeiro/httpRepositories';
import { criarFinanceiroMemoria } from '../financeiro/memoria';
import { locacaoHttp } from '../locacao/httpRepositories';
import { criarLocacaoMemoria } from '../locacao/memoria';

/**
 * Composição (injeção de dependências): o único lugar que escolhe as implementações das portas.
 * Trocar a fonte de dados não exige mudar telas nem casos de uso.
 */
export interface Container {
  readonly casaMais: CasaMaisRepositories;
  readonly casosCasaMais: ReturnType<typeof casosDeUsoCasaMais>;
  readonly locacao: LocacaoRepositories;
  readonly casosLocacao: ReturnType<typeof casosDeUsoLocacao>;
  readonly financeiro: FinanceiroRepository;
  readonly casosFinanceiro: ReturnType<typeof casosDeUsoFinanceiro>;
}

export function montarContainer(
  casaMais: CasaMaisRepositories,
  locacao: LocacaoRepositories,
  financeiro: FinanceiroRepository = criarFinanceiroMemoria(),
): Container {
  return {
    casaMais,
    casosCasaMais: casosDeUsoCasaMais(casaMais),
    locacao,
    casosLocacao: casosDeUsoLocacao(locacao),
    financeiro,
    casosFinanceiro: casosDeUsoFinanceiro(financeiro),
  };
}

export function criarContainer(fonte: 'mock' | 'api' = env.dataSource): Container {
  return fonte === 'api'
    ? montarContainer(casaMaisHttp, locacaoHttp, financeiroHttp)
    : montarContainer(criarCasaMaisMemoria(), criarLocacaoMemoria(), criarFinanceiroMemoria());
}
