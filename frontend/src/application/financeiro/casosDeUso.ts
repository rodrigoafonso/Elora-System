import {
  repasseDevido,
  validarDespesa,
  validarRecebimento,
  type Cobranca,
  type DadosDespesa,
  type ProblemaFin,
} from '@/domain/financeiro/financeiro';
import type { DataISO } from '@/domain/shared/datas';
import type { FinanceiroRepository } from '../ports/financeiro';

export class ProblemasFinanceiroError extends Error {
  constructor(readonly problemas: readonly ProblemaFin[]) {
    super(problemas.map((p) => p.msg).join(' '));
  }
}
const exigir = (ps: ProblemaFin[]) => {
  if (ps.length) throw new ProblemasFinanceiroError(ps);
};

/** Casos de uso do Financeiro. O back-end repete as validações; o banco tem as travas (recebimento imutável, livro de participações). */
export const casosDeUsoFinanceiro = (repo: FinanceiroRepository) => ({
  gerarCobrancas: (competencia: DataISO) => repo.gerarCobrancas(competencia),

  async receber(c: Cobranca, em: DataISO, total: number, hoje: DataISO) {
    exigir(validarRecebimento(c, em, total, hoje));
    await repo.registrarRecebimento(c.id, em, Math.round(total * 100) / 100);
  },

  async repassar(c: Cobranca, todas: readonly Cobranca[], em: DataISO) {
    exigir(c.recebimento ? [] : [{ campo: 'em', msg: 'Repasse só depois do recebimento.' }]);
    exigir(c.repasse ? [{ campo: 'em', msg: 'Este repasse já foi registrado.' }] : []);
    await repo.registrarRepasse(c.id, em, repasseDevido(c, todas));
  },

  pagarParticipacao: (id: string, em: DataISO) => repo.pagarParticipacao(id, em),

  async salvarDespesa(d: DadosDespesa, id?: string) {
    exigir(validarDespesa(d));
    return repo.salvarDespesa({ ...d, descricao: d.descricao.trim(), valor: Math.round(d.valor * 100) / 100 }, id);
  },

  pagarDespesa: (id: string, mes: string, em: DataISO) => repo.pagarDespesa(id, mes, em),
});

export type CasosDeUsoFinanceiro = ReturnType<typeof casosDeUsoFinanceiro>;
