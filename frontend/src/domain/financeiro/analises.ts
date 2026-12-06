import { diasEntre, somaMeses, type DataISO } from '../shared/datas';
import {
  aluguelDe,
  diasDeAtraso,
  ehPrimeira,
  mesDe,
  nomeMes,
  ocorreNoMes,
  prazoRepasse,
  primeiroDia,
  r2,
  repasseDevido,
  situacao,
  situacaoRepasse,
  taxaAdm,
  totalCobranca,
  vencimentoNoMes,
  type Cobranca,
  type Despesa,
  type Participacao,
} from './financeiro';

// ---------------------------------------------------------------- Resumo do mês
export interface ResumoMes {
  readonly emitido: number;
  readonly recebido: number;
  readonly emAberto: number;
  readonly vencido: number;
  readonly inadimplenciaPct: number;
  readonly taxaRecebida: number;
  readonly aRepassar: number;
}
export function resumoMes(cs: readonly Cobranca[], mes: string, hoje: DataISO): ResumoMes {
  const doMes = cs.filter((c) => mesDe(c.competencia) === mes);
  const emitido = r2(doMes.reduce((s, c) => s + totalCobranca(c), 0));
  const recebido = r2(doMes.reduce((s, c) => s + (c.recebimento?.total ?? 0), 0));
  // Em atraso: todas as competências, não só a do mês (atraso antigo continua custando).
  const vencido = r2(cs.filter((c) => situacao(c, hoje) === 'vencida').reduce((s, c) => s + totalCobranca(c), 0));
  // Inadimplência: o que está em atraso sobre tudo o que venceu nos últimos 90 dias.
  const venceu = cs.filter((c) => c.vencimento <= hoje && diasEntre(c.vencimento, hoje) <= 90);
  const baseInad = r2(venceu.reduce((s, c) => s + totalCobranca(c), 0));
  const aRepassar = r2(cs.filter((c) => c.recebimento && !c.repasse).reduce((s, c) => s + repasseDevido(c, cs), 0));
  return {
    emitido,
    recebido,
    emAberto: r2(emitido - recebido),
    vencido,
    inadimplenciaPct: baseInad ? r2((vencido / baseInad) * 100) : 0,
    taxaRecebida: r2(doMes.filter((c) => c.recebimento).reduce((s, c) => s + taxaAdm(c), 0)),
    aRepassar,
  };
}

// ---------------------------------------------------------------- Fluxo de caixa
export interface MesFluxo {
  readonly mes: string;
  readonly rotulo: string;
  readonly previsto: boolean;
  readonly taxa: number;
  readonly intermediacao: number;
  readonly participacoes: number;
  readonly despesas: number;
  readonly resultado: number;
}
/** Caixa da Elora (sem o dinheiro dos proprietários, que só passa pela conta): realizado até o mês atual e previsão à frente. */
export function fluxoDeCaixa(
  cs: readonly Cobranca[],
  ps: readonly Participacao[],
  ds: readonly Despesa[],
  hoje: DataISO,
  passados = 2,
  futuros = 3,
): MesFluxo[] {
  const atual = mesDe(hoje);
  const ultimaPorContrato = new Map<string, Cobranca>();
  for (const c of cs) {
    const u = ultimaPorContrato.get(c.contratoId);
    if (!u || u.competencia < c.competencia) ultimaPorContrato.set(c.contratoId, c);
  }
  const brutas = ps.filter((p) => p.status !== 'estorno' && p.receitaBruta > 0);
  const fatorPart = brutas.length
    ? brutas.reduce((s, p) => s + p.valor, 0) / brutas.reduce((s, p) => s + p.receitaBruta, 0)
    : 0;
  const out: MesFluxo[] = [];
  for (let i = -passados; i <= futuros; i++) {
    const mes = mesDe(somaMeses(`${atual}-01`, i));
    const previsto = mes > atual;
    let taxa = 0;
    let interm = 0;
    let part: number;
    if (!previsto) {
      for (const c of cs) {
        if (!c.recebimento || mesDe(c.recebimento.em) !== mes) continue;
        taxa += taxaAdm(c);
        if (c.intermediacao && ehPrimeira(c, cs)) interm += c.intermediacao;
      }
      part = ps
        .filter((p) => p.status !== 'estorno' && p.status !== 'retido' && mesDe(p.pagoEm ?? p.competencia) === mes)
        .reduce((s, p) => s + p.valor, 0);
    } else {
      for (const c of ultimaPorContrato.values()) taxa += (aluguelDe(c) * c.taxaAdmPct) / 100;
      part = taxa * fatorPart;
    }
    const desp = ds.filter((d) => ocorreNoMes(d, mes)).reduce((s, d) => s + d.valor, 0);
    out.push({
      mes,
      rotulo: nomeMes(`${mes}-01`),
      previsto,
      taxa: r2(taxa),
      intermediacao: r2(interm),
      participacoes: r2(part),
      despesas: r2(desp),
      resultado: r2(taxa + interm - part - desp),
    });
  }
  return out;
}

export interface ContaDoMes {
  readonly despesa: Despesa;
  readonly mes: string;
  readonly vencimento: DataISO;
  readonly paga?: DataISO;
}
export const contasDoMes = (ds: readonly Despesa[], mes: string): ContaDoMes[] =>
  ds
    .filter((d) => ocorreNoMes(d, mes))
    .map((d) => ({ despesa: d, mes, vencimento: vencimentoNoMes(d, mes), paga: d.pagas[mes] }))
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento));

// ---------------------------------------------------------------- DIMOB
export interface LinhaDimob {
  readonly locador: string;
  readonly locatario: string;
  readonly imovel: string;
  readonly contratoId: string;
  readonly aluguelMes: readonly number[];
  readonly comissaoMes: readonly number[];
  readonly aluguel: number;
  readonly comissao: number;
}
/** Apoio à DIMOB: valores por mês de PAGAMENTO, no ano-calendário (como exige a Receita). */
export function dimob(cs: readonly Cobranca[], ano: number): LinhaDimob[] {
  const por = new Map<string, { base: Cobranca; al: number[]; cm: number[] }>();
  for (const c of cs) {
    if (!c.recebimento || +c.recebimento.em.slice(0, 4) !== ano) continue;
    const k = `${c.contratoId}|${c.locador.id}`;
    const x = por.get(k) ?? { base: c, al: Array<number>(12).fill(0), cm: Array<number>(12).fill(0) };
    const m = +c.recebimento.em.slice(5, 7) - 1;
    x.al[m] = r2((x.al[m] ?? 0) + c.recebimento.aluguel);
    x.cm[m] = r2((x.cm[m] ?? 0) + taxaAdm(c) + (c.intermediacao && ehPrimeira(c, cs) ? c.intermediacao : 0));
    por.set(k, x);
  }
  return [...por.values()]
    .map(({ base, al, cm }) => ({
      locador: base.locador.nome,
      locatario: base.locatario.nome,
      imovel: `${base.imovel.codigo} · ${base.imovel.descricao}`,
      contratoId: base.contratoId,
      aluguelMes: al,
      comissaoMes: cm,
      aluguel: r2(al.reduce((s, v) => s + v, 0)),
      comissao: r2(cm.reduce((s, v) => s + v, 0)),
    }))
    .sort((a, b) => a.locador.localeCompare(b.locador));
}

// ---------------------------------------------------------------- Elora AI do Financeiro
export type Prioridade = 'agora' | 'hoje' | 'semana';
export type AcaoIA =
  | { readonly tipo: 'whatsapp'; readonly telefone?: string; readonly texto: string }
  | { readonly tipo: 'receber'; readonly cobrancaId: string }
  | { readonly tipo: 'repassar'; readonly cobrancaId: string }
  | { readonly tipo: 'pagar-participacao'; readonly id: string }
  | { readonly tipo: 'pagar-conta'; readonly despesaId: string; readonly mes: string }
  | { readonly tipo: 'gerar'; readonly competencia: DataISO };
export interface SugestaoIA {
  readonly id: string;
  readonly prioridade: Prioridade;
  readonly titulo: string;
  readonly detalhe: string;
  readonly lei?: string;
  readonly acao?: AcaoIA;
  readonly rotuloAcao?: string;
}
export const PRIORIDADE: Record<Prioridade, readonly [string, string]> = {
  agora: ['bad', 'Agora'],
  hoje: ['warn', 'Hoje'],
  semana: ['gold', 'Esta semana'],
};

const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const primeiroNome = (n: string) => n.split(' ')[0] ?? n;

/** Mensagem de cobrança no tom certo para o atraso (amigável, firme ou formal). */
export function mensagemCobranca(c: Cobranca, hoje: DataISO): string {
  const d = diasDeAtraso(c, hoje);
  const n = primeiroNome(c.locatario.nome);
  const v = reais(totalCobranca(c));
  const ref = `${nomeMes(c.competencia)} (${c.imovel.codigo})`;
  if (d <= 5)
    return `Oi, ${n}! Aqui é a Elora. O aluguel de ${ref}, de ${v}, venceu há ${d} dia(s). Se já pagou, pode desconsiderar e nos mandar o comprovante. Se precisar da segunda via ou do PIX, é só responder aqui.`;
  if (d <= 30)
    return `Olá, ${n}. Aqui é a Elora. O aluguel de ${ref}, de ${v}, está em aberto há ${d} dias. Precisamos regularizar para evitar multa e juros do contrato. Podemos combinar a data do pagamento hoje? Mandamos o PIX ou a segunda via na hora.`;
  return `Olá, ${n}. Aqui é a Elora. O aluguel de ${ref}, de ${v}, está em aberto há ${d} dias. Pelo contrato e pela Lei 8.245/91, o atraso permite as medidas de cobrança, inclusive judiciais. Queremos resolver antes disso: responda hoje para combinarmos o pagamento.`;
}
export function mensagemRepasse(c: Cobranca, valor: number): string {
  return `Olá, ${primeiroNome(c.locador.nome)}! Aqui é a Elora. O repasse do aluguel de ${nomeMes(c.competencia)} do imóvel ${c.imovel.codigo}, de ${reais(valor)}, foi feito hoje. O demonstrativo está no App Elora. Qualquer dúvida, estamos aqui.`;
}

/**
 * Elora AI do Financeiro: lê cobranças, repasses, participações e contas e diz o que fazer, em ordem.
 * Determinística (mesma entrada, mesma lista), para a equipe confiar e o teste conferir.
 */
export function assistenteFinanceiro(
  cs: readonly Cobranca[],
  ps: readonly Participacao[],
  ds: readonly Despesa[],
  hoje: DataISO,
): SugestaoIA[] {
  const out: SugestaoIA[] = [];
  const mes = mesDe(hoje);
  const comp = primeiroDia(hoje);
  const ativos = new Set(cs.map((c) => c.contratoId));
  const doMes = new Set(cs.filter((c) => mesDe(c.competencia) === mes).map((c) => c.contratoId));
  const faltam = [...ativos].filter((k) => !doMes.has(k)).length;
  if (faltam)
    out.push({
      id: `gerar-${mes}`,
      prioridade: 'hoje',
      titulo: `Gerar as cobranças de ${nomeMes(comp)}`,
      detalhe: `${faltam} contrato(s) ainda sem cobrança neste mês. A cobrança sai com o recibo discriminado (aluguel, condomínio, IPTU).`,
      lei: 'Lei 8.245/91, art. 22, VI',
      acao: { tipo: 'gerar', competencia: comp },
      rotuloAcao: 'Gerar agora',
    });

  for (const c of cs
    .filter((x) => situacao(x, hoje) === 'vencida')
    .sort((a, b) => diasDeAtraso(b, hoje) - diasDeAtraso(a, hoje))) {
    const d = diasDeAtraso(c, hoje);
    out.push({
      id: `cobrar-${c.id}`,
      prioridade: d > 5 ? 'agora' : 'hoje',
      titulo: `Cobrar ${c.locatario.nome}: ${d} dia(s) de atraso`,
      detalhe: `${c.imovel.codigo}, ${nomeMes(c.competencia)}, ${reais(totalCobranca(c))}. ${d > 30 ? 'Mais de 30 dias: avise o proprietário e, se houver seguro-fiança, comunique a seguradora no prazo da apólice.' : 'Mensagem pronta no tom certo para o atraso.'}`,
      lei: d > 30 ? 'Lei 8.245/91, arts. 9º, III, e 62' : undefined,
      acao: { tipo: 'whatsapp', telefone: c.locatario.telefone, texto: mensagemCobranca(c, hoje) },
      rotuloAcao: 'Cobrar pelo WhatsApp',
    });
  }

  for (const c of cs) {
    const s = situacaoRepasse(c, hoje);
    if (s !== 'atrasado' && s !== 'a_repassar') continue;
    const prazo = prazoRepasse(c) ?? hoje;
    const falta = diasEntre(hoje, prazo);
    if (s === 'a_repassar' && falta > 3) continue;
    out.push({
      id: `repassar-${c.id}`,
      prioridade: s === 'atrasado' ? 'agora' : falta <= 0 ? 'hoje' : 'semana',
      titulo: `${s === 'atrasado' ? 'Repasse atrasado' : 'Repassar'} a ${c.locador.nome}: ${reais(repasseDevido(c, cs))}`,
      detalhe: `${c.imovel.codigo}, ${nomeMes(c.competencia)}. Prazo: ${prazo.split('-').reverse().join('/')}. Repasse em dia é o que mais segura o proprietário na Elora.`,
      acao: { tipo: 'repassar', cobrancaId: c.id },
      rotuloAcao: 'Registrar repasse',
    });
  }

  const retidas = new Map<string, Participacao[]>();
  for (const p of ps.filter((x) => x.status === 'retido'))
    retidas.set(p.corretor.id, [...(retidas.get(p.corretor.id) ?? []), p]);
  for (const [id, l] of retidas)
    out.push({
      id: `retida-${id}`,
      prioridade: 'semana',
      titulo: `Participação retida de ${l[0]!.corretor.nome}: ${reais(r2(l.reduce((s, p) => s + p.valor, 0)))}`,
      detalhe: `${String(l.length)} lançamento(s). ${l[0]!.motivoRetencao ?? 'Situação do corretor pendente.'} Regularize para liberar o pagamento.`,
      lei: 'Lei 6.530/78',
    });
  const aPagar = ps.filter((p) => p.status === 'a_pagar');
  if (aPagar.length)
    out.push({
      id: 'participacoes',
      prioridade: 'semana',
      titulo: `Pagar ${aPagar.length} participação(ões) de corretores: ${reais(r2(aPagar.reduce((s, p) => s + p.valor, 0)))}`,
      detalhe: 'Todas nasceram de aluguel recebido. Pague e marque como paga para o extrato do corretor atualizar.',
      acao: aPagar[0] ? { tipo: 'pagar-participacao', id: aPagar[0].id } : undefined,
      rotuloAcao: 'Pagar a primeira',
    });

  for (const k of contasDoMes(ds, mes)) {
    if (k.paga) continue;
    const f = diasEntre(hoje, k.vencimento);
    if (f > 3) continue;
    out.push({
      id: `conta-${k.despesa.id}-${mes}`,
      prioridade: f < 0 ? 'agora' : f === 0 ? 'hoje' : 'semana',
      titulo: `${f < 0 ? 'Conta vencida' : 'Conta a vencer'}: ${k.despesa.descricao}, ${reais(k.despesa.valor)}`,
      detalhe: `Vencimento em ${k.vencimento.split('-').reverse().join('/')}.`,
      acao: { tipo: 'pagar-conta', despesaId: k.despesa.id, mes },
      rotuloAcao: 'Marcar como paga',
    });
  }

  const r = resumoMes(cs, mes, hoje);
  if (r.inadimplenciaPct >= 5)
    out.push({
      id: 'inadimplencia',
      prioridade: 'semana',
      titulo: `Inadimplência de ${r.inadimplenciaPct.toLocaleString('pt-BR')}% no mês`,
      detalhe:
        'Acima de 5%. Para os contratos novos, prefira seguro-fiança com cobertura de aluguel e cobre no 1º dia de atraso, não no 10º.',
    });
  const ordem: Record<Prioridade, number> = { agora: 0, hoje: 1, semana: 2 };
  return out.sort((a, b) => ordem[a.prioridade] - ordem[b.prioridade]);
}
