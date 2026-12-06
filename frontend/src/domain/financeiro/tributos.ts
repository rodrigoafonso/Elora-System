import { aluguelDe, r2, type Cobranca } from './financeiro';

/**
 * Reforma tributária (CBS e IBS) para imobiliária.
 * Fonte: calculadora oficial da Receita Federal (github.com/ReceitaFederal/calculadora-rtc-regime-regular,
 * v1.7.3 de 26/11/2026, MIT) e Lei Complementar 214/2025. Mesma fórmula da API oficial:
 * alíquota efetiva = alíquota × (1 − redução); imposto = base × alíquota efetiva.
 */
export const RTC_FONTE =
  'Calculadora oficial da Receita Federal (CBS/IBS, versão 1.7.3 de 26/11/2026) e Lei Complementar 214/2025';

/** Alíquotas de referência por ano, em %: [CBS, IBS estadual, IBS municipal]. As de 2027+ ainda dependem do Senado. */
export const RTC_ALIQ: Record<number, readonly [number, number, number]> = {
  2026: [0.9, 0.1, 0],
  2027: [8.4, 0.05, 0.05],
  2028: [8.4, 0.05, 0.05],
  2029: [8.5, 1.6, 0.25],
  2030: [8.5, 3.2, 0.5],
  2031: [8.5, 4.8, 0.75],
  2032: [8.5, 6.4, 1],
  2033: [8.5, 16, 2.5],
};
export const RTC_ANOS = Object.keys(RTC_ALIQ).map(Number);

export type OperacaoRtc = 'adm' | 'interm' | 'alugRes' | 'alugCom';
export const RTC_OP: Record<
  OperacaoRtc,
  { rotulo: string; reducao: number; cClassTrib: string; nbs: string; redutorMensal?: number; lei: string }
> = {
  adm: {
    rotulo: 'Taxa de administração (receita da Elora)',
    reducao: 50,
    cClassTrib: '200046',
    nbs: '110011100',
    lei: 'art. 261 (redução de 50% nas operações com bens imóveis, inclusive administração e intermediação)',
  },
  interm: {
    rotulo: 'Intermediação ou comissão (receita da Elora)',
    reducao: 50,
    cClassTrib: '200046',
    nbs: '110012100',
    lei: 'art. 261 (redução de 50% nas operações com bens imóveis, inclusive administração e intermediação)',
  },
  alugRes: {
    rotulo: 'Aluguel residencial (proprietário contribuinte)',
    reducao: 70,
    cClassTrib: '200027',
    nbs: '110021000',
    redutorMensal: 600,
    lei: 'art. 261, parágrafo único (redução de 70%) e art. 260 (redutor social de R$ 600 por imóvel residencial por mês)',
  },
  alugCom: {
    rotulo: 'Aluguel comercial (proprietário contribuinte)',
    reducao: 70,
    cClassTrib: '200027',
    nbs: '110022000',
    lei: 'art. 261, parágrafo único (redução de 70% na locação)',
  },
};
export const PF_RECEITA_LIMITE = 240000;
export const PF_IMOVEIS_LIMITE = 3;
export const TRANSICAO_PCT = 3.65;

export interface CalculoRtc {
  readonly op: OperacaoRtc;
  readonly ano: number;
  readonly valor: number;
  readonly deducao: number;
  readonly base: number;
  readonly cbs: number;
  readonly ibsUf: number;
  readonly ibsMun: number;
  readonly total: number;
  readonly nominal: number;
  readonly efetiva: number;
  readonly memoria: string;
}
const pctTxt = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
const reaisTxt = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** meses × imóveis = quantos redutores sociais de R$ 600 cabem no valor. */
export function calcularRtc(op: OperacaoRtc, valor: number, ano: number, mesesImoveis = 1): CalculoRtc {
  const o = RTC_OP[op];
  const al = RTC_ALIQ[ano] ?? RTC_ALIQ[2033]!;
  const v = Math.max(0, Number(valor) || 0);
  const red = o.reducao / 100;
  const deducao = o.redutorMensal ? Math.min(v, o.redutorMensal * mesesImoveis) : 0;
  const base = r2(v - deducao);
  const [cbs, ibsUf, ibsMun] = al.map((a) => r2((base * a * (1 - red)) / 100)) as [number, number, number];
  const nominal = r2(al[0] + al[1] + al[2]);
  const efetiva = r2(nominal * (1 - red));
  return {
    op,
    ano,
    valor: v,
    deducao,
    base,
    cbs,
    ibsUf,
    ibsMun,
    total: r2(cbs + ibsUf + ibsMun),
    nominal,
    efetiva,
    memoria: `${o.rotulo}: base de ${reaisTxt(base)}${deducao ? ` (valor de ${reaisTxt(v)} menos o redutor social de ${reaisTxt(deducao)})` : ''}, alíquota de ${pctTxt(nominal)} com redução de ${o.reducao}% (${o.lei}), alíquota efetiva de ${pctTxt(efetiva)}.`,
  };
}

/** Pedido no formato da API oficial (POST /api/calculadora/regime-geral). Município: São José dos Campos. */
export function pedidoOficial(c: CalculoRtc, municipioIbge = 3549904, uf = 'SP') {
  const o = RTC_OP[c.op];
  return {
    id: `elora-${c.ano}-${c.op}`,
    versao: '1.0.0',
    dataHoraEmissao: `${c.ano}-01-10T10:00:00-03:00`,
    municipio: municipioIbge,
    uf,
    itens: [
      {
        numero: 1,
        nbs: o.nbs,
        cst: '200',
        cClassTrib: o.cClassTrib,
        baseCalculo: c.base,
        quantidade: 1,
        unidade: 'UN',
      },
    ],
  };
}

export type SituacaoDono = 'contribuinte' | 'perto' | 'livre';
export const SITUACAO_DONO: Record<SituacaoDono, readonly [string, string]> = {
  contribuinte: ['warn', 'Pode ser contribuinte'],
  perto: ['gold', 'Perto do limite'],
  livre: ['ok', 'Não paga CBS/IBS no aluguel'],
};
export interface DonoRtc {
  readonly id: string;
  readonly nome: string;
  readonly telefone?: string;
  readonly pj: boolean;
  readonly imoveis: number;
  readonly anual: number;
  readonly residencial: number;
  readonly comercial: number;
  readonly situacao: SituacaoDono;
}
/** Carteira por proprietário, a partir das cobranças do mês mais recente de cada contrato (aluguel × 12). */
export function carteiraRtc(cs: readonly Cobranca[]) {
  const ultima = new Map<string, Cobranca>();
  for (const c of cs) {
    const u = ultima.get(c.contratoId);
    if (!u || u.competencia < c.competencia) ultima.set(c.contratoId, c);
  }
  const por = new Map<string, { c: Cobranca; ims: Set<string>; res: number; com: number }>();
  let admAno = 0;
  let intermAno = 0;
  for (const c of ultima.values()) {
    const anual = aluguelDe(c) * 12;
    admAno += (anual * c.taxaAdmPct) / 100;
    const x = por.get(c.locador.id) ?? { c, ims: new Set<string>(), res: 0, com: 0 };
    x.ims.add(c.imovel.id);
    if (c.imovel.residencial) x.res += anual;
    else x.com += anual;
    por.set(c.locador.id, x);
  }
  // Intermediação: soma da intermediação dos contratos da carteira (cobrada na primeira cobrança de cada um).
  const primeiras = new Map<string, Cobranca>();
  for (const c of cs) {
    const p = primeiras.get(c.contratoId);
    if (!p || c.competencia < p.competencia) primeiras.set(c.contratoId, c);
  }
  for (const c of primeiras.values()) intermAno += c.intermediacao ?? 0;
  const donos: DonoRtc[] = [...por.entries()]
    .map(([id, x]) => {
      const anual = r2(x.res + x.com);
      const n = x.ims.size;
      const pj = x.c.locador.tipo === 'PJ';
      const situacao: SituacaoDono =
        pj || (n > PF_IMOVEIS_LIMITE && anual > PF_RECEITA_LIMITE)
          ? 'contribuinte'
          : anual > PF_RECEITA_LIMITE * 0.75 || (n > PF_IMOVEIS_LIMITE && anual > PF_RECEITA_LIMITE * 0.5)
            ? 'perto'
            : 'livre';
      return {
        id,
        nome: x.c.locador.nome,
        telefone: x.c.locador.telefone,
        pj,
        imoveis: n,
        anual,
        residencial: r2(x.res),
        comercial: r2(x.com),
        situacao,
      };
    })
    .sort((a, b) => b.anual - a.anual);
  return { admAno: r2(admAno), intermAno: r2(intermAno), donos };
}

export function impostoDono(d: DonoRtc, ano: number) {
  const nRes = Math.max(1, Math.round(d.imoveis * (d.residencial / (d.anual || 1))));
  const a = d.residencial ? calcularRtc('alugRes', d.residencial, ano, 12 * nRes).total : 0;
  const b = d.comercial ? calcularRtc('alugCom', d.comercial, ano).total : 0;
  return { total: r2(a + b), transicao: r2((d.anual * TRANSICAO_PCT) / 100) };
}

export function mensagemDono(d: DonoRtc): string {
  const n = d.nome.split(' ')[0] ?? d.nome;
  const regra =
    'pela Lei Complementar 214/2025, a pessoa física passa a pagar CBS e IBS sobre aluguel quando, no ano anterior, recebeu mais de R$ 240 mil em aluguéis E alugou mais de 3 imóveis diferentes';
  if (d.situacao === 'livre')
    return `Olá, ${n}! Aqui é a Elora. Sobre a reforma tributária (CBS e IBS): ${regra}. Pelos imóveis que administramos para você, isso não acontece hoje. O Imposto de Renda do aluguel continua como sempre. Se você tiver imóveis com outras imobiliárias, vale confirmar com seu contador.`;
  if (d.pj)
    return `Olá, ${n}! Aqui é a Elora. Sobre a reforma tributária (CBS e IBS): empresa que aluga imóvel é contribuinte. A lei dá redução de 70% na alíquota do aluguel. Sugerimos alinhar com seu contador; mandamos os relatórios que ele precisar.`;
  return `Olá, ${n}! Aqui é a Elora. Sobre a reforma tributária (CBS e IBS): ${regra}. Pelos imóveis que administramos para você (${d.imoveis} imóvel(is), cerca de ${reaisTxt(Math.round(d.anual))} por ano), você ${d.situacao === 'contribuinte' ? 'pode se enquadrar' : 'está perto desse limite'}. A lei dá redução de 70% no aluguel e, no residencial, um desconto de R$ 600 por imóvel por mês. Sugerimos conversar com seu contador; mandamos os relatórios que ele precisar.`;
}
