import type { Cobranca, DadosDespesa, Despesa, Participacao } from '@/domain/financeiro/financeiro';
import type { DataISO } from '@/domain/shared/datas';

/** Portas do Financeiro. Implementadas por HTTP (back-end) ou memória (desenvolvimento e testes). */
export interface FinanceiroRepository {
  cobrancas(): Promise<Cobranca[]>;
  /** Cria as cobranças da competência para os contratos ativos que ainda não têm (idempotente). Devolve quantas criou. */
  gerarCobrancas(competencia: DataISO): Promise<number>;
  registrarRecebimento(cobrancaId: string, em: DataISO, total: number): Promise<void>;
  registrarRepasse(cobrancaId: string, em: DataISO, valor: number): Promise<void>;
  participacoes(): Promise<Participacao[]>;
  pagarParticipacao(id: string, em: DataISO): Promise<void>;
  despesas(): Promise<Despesa[]>;
  salvarDespesa(dados: DadosDespesa, id?: string): Promise<Despesa>;
  pagarDespesa(id: string, mes: string, em: DataISO): Promise<void>;
}
