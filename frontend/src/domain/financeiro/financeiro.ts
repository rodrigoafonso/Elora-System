import { diasEntre, somaDias, type DataISO } from '../shared/datas';

/**
 * Financeiro da imobiliária. Valores em reais (2 casas).
 * Regra de ouro (igual ao protótipo e ao banco): repasse ao proprietário e participação do corretor
 * só nascem do RECEBIMENTO conciliado, nunca do boleto emitido.
 */
export type TipoItem = 'aluguel' | 'condominio_ordinario' | 'iptu' | 'seguro_incendio' | 'outros';
export type SituacaoCobranca = 'aberta' | 'vencida' | 'recebida';
export type StatusParticipacao = 'a_pagar' | 'pago' | 'retido' | 'estorno';
export type TipoPessoa = 'PF' | 'PJ';

export interface ItemCobranca {
  readonly tipo: TipoItem;
  readonly descricao: string;
  readonly valor: number;
}
export interface PessoaFin {
  readonly id: string;
  readonly nome: string;
  readonly telefone?: string;
  readonly tipo?: TipoPessoa;
}
export interface ImovelFin {
  readonly id: string;
  readonly codigo: string;
  readonly descricao: string;
  readonly bairro: string;
  readonly cidade: string;
  readonly residencial: boolean;
}
export interface Cobranca {
  readonly id: string;
  readonly contratoId: string;
  /** Primeiro dia do mês de competência. */
  readonly competencia: DataISO;
  readonly vencimento: DataISO;
  readonly itens: readonly ItemCobranca[];
  readonly taxaAdmPct: number;
  /** Intermediação devida pelo locador (Lei 8.245/91, art. 22, VII), descontada do primeiro repasse. */
  readonly intermediacao?: number;
  readonly diaRepasse?: number;
  readonly imovel: ImovelFin;
  readonly locatario: PessoaFin;
  readonly locador: PessoaFin;
  readonly recebimento?: { readonly em: DataISO; readonly total: number; readonly aluguel: number };
  readonly repasse?: { readonly em: DataISO; readonly valor: number };
}
export interface Participacao {
  readonly id: string;
  readonly contratoId: string;
  readonly imovelCodigo: string;
  readonly corretor: { readonly id: string; readonly nome: string };
  readonly competencia: DataISO;
  readonly aluguelRecebido: number;
  readonly taxaAdmPct: number;
  readonly receitaBruta: number;
  readonly custoDiretoPct: number;
  readonly receitaElegivel: number;
  readonly participacaoPct: number;
  readonly valor: number;
  readonly status: StatusParticipacao;
  readonly motivoRetencao?: string;
  readonly pagoEm?: DataISO;
}
export type CategoriaDespesa = 'sede' | 'sistemas' | 'contabilidade' | 'marketing' | 'pessoal' | 'impostos' | 'outros';
export interface Despesa {
  readonly id: string;
  readonly descricao: string;
  readonly categoria: CategoriaDespesa;
  readonly valor: number;
  /** Data do vencimento; nas recorrentes, o dia se repete todo mês a partir dela. */
  readonly vencimento: DataISO;
  readonly recorrente: boolean;
  /** Meses pagos (aaaa-mm → data do pagamento). */
  readonly pagas: Readonly<Record<string, DataISO>>;
}
export type DadosDespesa = Omit<Despesa, 'id' | 'pagas'>;

export const CATEGORIA: Record<CategoriaDespesa, string> = {
  sede: 'Sede e escritório',
  sistemas: 'Sistemas e internet',
  contabilidade: 'Contabilidade',
  marketing: 'Marketing e anúncios',
  pessoal: 'Pessoal',
  impostos: 'Impostos e taxas',
  outros: 'Outros',
};
export const SITUACAO: Record<SituacaoCobranca, readonly [string, string]> = {
  aberta: ['', 'Em aberto'],
  vencida: ['bad', 'Vencida'],
  recebida: ['ok', 'Recebida'],
};
export const STATUS_PART: Record<StatusParticipacao, readonly [string, string]> = {
  a_pagar: ['gold', 'A pagar'],
  pago: ['ok', 'Paga'],
  retido: ['warn', 'Retida'],
  estorno: ['', 'Estorno'],
};

export const r2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;
export const mesDe = (d: DataISO): string => d.slice(0, 7);
export const primeiroDia = (d: DataISO): DataISO => `${d.slice(0, 7)}-01`;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const nomeMes = (d: DataISO): string => `${MESES[+d.slice(5, 7) - 1]}/${d.slice(0, 4)}`;

export const totalCobranca = (c: Cobranca): number => r2(c.itens.reduce((s, i) => s + i.valor, 0));
export const aluguelDe = (c: Cobranca): number =>
  r2(c.itens.filter((i) => i.tipo === 'aluguel').reduce((s, i) => s + i.valor, 0));

export function situacao(c: Cobranca, hoje: DataISO): SituacaoCobranca {
  if (c.recebimento) return 'recebida';
  return diasEntre(c.vencimento, hoje) > 0 ? 'vencida' : 'aberta';
}
export const diasDeAtraso = (c: Cobranca, hoje: DataISO): number =>
  c.recebimento ? 0 : Math.max(0, diasEntre(c.vencimento, hoje));

/** Taxa de administração: sobre o aluguel efetivamente recebido. */
export const taxaAdm = (c: Cobranca): number =>
  c.recebimento ? r2((c.recebimento.aluguel * c.taxaAdmPct) / 100) : r2((aluguelDe(c) * c.taxaAdmPct) / 100);

/** Primeira cobrança do contrato? (a intermediação sai do primeiro repasse). */
export const ehPrimeira = (c: Cobranca, todas: readonly Cobranca[]): boolean =>
  !todas.some((o) => o.contratoId === c.contratoId && o.competencia < c.competencia);

/** O que vai ao proprietário: tudo o que foi recebido, menos a taxa e, no primeiro mês, a intermediação. */
export function repasseDevido(c: Cobranca, todas: readonly Cobranca[]): number {
  if (!c.recebimento) return 0;
  const interm = c.intermediacao && ehPrimeira(c, todas) ? c.intermediacao : 0;
  return Math.max(0, r2(c.recebimento.total - taxaAdm(c) - interm));
}

/** Prazo do repasse: dia combinado no contrato (no mês do recebimento ou no seguinte) ou 5 dias corridos após receber. */
export function prazoRepasse(c: Cobranca): DataISO | null {
  if (!c.recebimento) return null;
  const em = c.recebimento.em;
  if (!c.diaRepasse) return somaDias(em, 5);
  const no = (mes: DataISO) => {
    const ultimo = new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5, 7), 0)).getUTCDate();
    return `${mes.slice(0, 7)}-${String(Math.min(c.diaRepasse ?? 1, ultimo)).padStart(2, '0')}`;
  };
  const neste = no(em);
  if (neste >= em) return neste;
  const prox = new Date(Date.UTC(+em.slice(0, 4), +em.slice(5, 7), 1)).toISOString().slice(0, 10);
  return no(prox);
}

export type SituacaoRepasse = 'aguarda_recebimento' | 'a_repassar' | 'atrasado' | 'repassado';
export function situacaoRepasse(c: Cobranca, hoje: DataISO): SituacaoRepasse {
  if (c.repasse) return 'repassado';
  const p = prazoRepasse(c);
  if (!p) return 'aguarda_recebimento';
  return diasEntre(p, hoje) > 0 ? 'atrasado' : 'a_repassar';
}
export const SITUACAO_REPASSE: Record<SituacaoRepasse, readonly [string, string]> = {
  aguarda_recebimento: ['', 'Aguarda o recebimento'],
  a_repassar: ['gold', 'A repassar'],
  atrasado: ['bad', 'Repasse atrasado'],
  repassado: ['ok', 'Repassado'],
};

/** Despesa ocorre no mês? (recorrente a partir do primeiro vencimento; avulsa só no mês dela). */
export const ocorreNoMes = (d: Despesa, mes: string): boolean =>
  d.recorrente ? mes >= mesDe(d.vencimento) : mes === mesDe(d.vencimento);
export function vencimentoNoMes(d: Despesa, mes: string): DataISO {
  const ultimo = new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5, 7), 0)).getUTCDate();
  return `${mes}-${String(Math.min(+d.vencimento.slice(8, 10) || 1, ultimo)).padStart(2, '0')}`;
}

export interface ProblemaFin {
  readonly campo: string;
  readonly msg: string;
}
export function validarDespesa(d: DadosDespesa): ProblemaFin[] {
  const p: ProblemaFin[] = [];
  if (!d.descricao.trim()) p.push({ campo: 'descricao', msg: 'Descreva a despesa.' });
  if (!(d.valor > 0)) p.push({ campo: 'valor', msg: 'Informe um valor maior que zero.' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.vencimento)) p.push({ campo: 'vencimento', msg: 'Informe a data de vencimento.' });
  return p;
}
export function validarRecebimento(c: Cobranca, em: DataISO, total: number, hoje: DataISO): ProblemaFin[] {
  const p: ProblemaFin[] = [];
  if (c.recebimento) p.push({ campo: 'em', msg: 'Esta cobrança já foi recebida.' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(em)) p.push({ campo: 'em', msg: 'Informe a data do recebimento.' });
  else if (diasEntre(hoje, em) > 0) p.push({ campo: 'em', msg: 'A data do recebimento não pode ser futura.' });
  if (!(total > 0)) p.push({ campo: 'total', msg: 'Informe o valor recebido.' });
  return p;
}
