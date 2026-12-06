import { z } from 'zod';
import type { FinanceiroRepository } from '@/application/ports/financeiro';
import type { Cobranca, Despesa, Participacao } from '@/domain/financeiro/financeiro';
import { http } from '../http/httpClient';
import { cobrancaSchema, despesaSchema, participacaoSchema } from './esquemas';

const base = '/financeiro';

/** Financeiro sobre a API REST do back-end (/api/v1/financeiro). */
export const financeiroHttp: FinanceiroRepository = {
  cobrancas: async () => z.array(cobrancaSchema).parse(await http('GET', `${base}/cobrancas`)) as Cobranca[],
  gerarCobrancas: async (competencia) =>
    z.object({ criadas: z.number() }).parse(await http('POST', `${base}/cobrancas/gerar`, { competencia })).criadas,
  registrarRecebimento: async (id, em, total) => {
    await http('POST', `${base}/cobrancas/${id}/recebimento`, { em, total });
  },
  registrarRepasse: async (id, em, valor) => {
    await http('POST', `${base}/cobrancas/${id}/repasse`, { em, valor });
  },
  participacoes: async () =>
    z.array(participacaoSchema).parse(await http('GET', `${base}/participacoes`)) as Participacao[],
  pagarParticipacao: async (id, em) => {
    await http('POST', `${base}/participacoes/${id}/pagamento`, { em });
  },
  despesas: async () => z.array(despesaSchema).parse(await http('GET', `${base}/despesas`)) as Despesa[],
  salvarDespesa: async (dados, id) =>
    despesaSchema.parse(
      await http(id ? 'PUT' : 'POST', id ? `${base}/despesas/${id}` : `${base}/despesas`, dados),
    ) as Despesa,
  pagarDespesa: async (id, mes, em) => {
    await http('POST', `${base}/despesas/${id}/pagamentos`, { mes, em });
  },
};
