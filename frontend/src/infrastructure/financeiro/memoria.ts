import type { FinanceiroRepository } from '@/application/ports/financeiro';
import {
  aluguelDe,
  mesDe,
  primeiroDia,
  r2,
  repasseDevido,
  taxaAdm,
  type Cobranca,
  type Despesa,
  type ImovelFin,
  type ItemCobranca,
  type Participacao,
  type PessoaFin,
} from '@/domain/financeiro/financeiro';
import { hojeISO, somaDias, somaMeses } from '@/domain/shared/datas';

/** Dados FICTÍCIOS para desenvolver sem o back-end (VITE_DATA_SOURCE=mock) e para os testes. */
interface ContratoFin {
  id: string;
  imovel: ImovelFin;
  locatario: PessoaFin;
  locador: PessoaFin;
  aluguel: number;
  taxa: number;
  venc: number;
  extras: ItemCobranca[];
  intermediacao?: number;
  diaRepasse?: number;
  corretor: { id: string; nome: string };
  participacaoPct: number;
  retida?: string;
}
const CONTRATOS: ContratoFin[] = [
  {
    id: 'ct-1',
    imovel: {
      id: 'im-101',
      codigo: 'EL-0101',
      descricao: 'Apartamento 2 dormitórios',
      bairro: 'Jardim Aquarius',
      cidade: 'São José dos Campos',
      residencial: true,
    },
    locatario: { id: 'pe-1', nome: 'Bruna Teles', telefone: '12991110001' },
    locador: { id: 'pr-1', nome: 'Marta Ribeiro', telefone: '12992220001', tipo: 'PF' },
    aluguel: 2400,
    taxa: 8,
    venc: 5,
    extras: [{ tipo: 'condominio_ordinario', descricao: 'Condomínio', valor: 520 }],
    intermediacao: 2400,
    diaRepasse: 10,
    corretor: { id: 'caio', nome: 'Caio Bittencourt' },
    participacaoPct: 40,
  },
  {
    id: 'ct-2',
    imovel: {
      id: 'im-107',
      codigo: 'EL-0107',
      descricao: 'Galpão logístico 1.200 m²',
      bairro: 'Eugênio de Melo',
      cidade: 'São José dos Campos',
      residencial: false,
    },
    locatario: { id: 'pe-2', nome: 'Componentes Mantiqueira S.A.', telefone: '12993330002' },
    locador: { id: 'pr-2', nome: 'Vale Patrimonial Ltda.', telefone: '12994440002', tipo: 'PJ' },
    aluguel: 18500,
    taxa: 6,
    venc: 10,
    extras: [{ tipo: 'iptu', descricao: 'IPTU (parcela)', valor: 980 }],
    corretor: { id: 'helena', nome: 'Helena Sakamoto' },
    participacaoPct: 30,
    retida: 'Inscrição no CRECI não está ativa.',
  },
  {
    id: 'ct-3',
    imovel: {
      id: 'im-112',
      codigo: 'EL-0112',
      descricao: 'Casa 3 dormitórios',
      bairro: 'Centro',
      cidade: 'Pindamonhangaba',
      residencial: true,
    },
    locatario: { id: 'pe-3', nome: 'Rafael Nogueira', telefone: '12995550003' },
    locador: { id: 'pr-1', nome: 'Marta Ribeiro', telefone: '12992220001', tipo: 'PF' },
    aluguel: 1850,
    taxa: 10,
    venc: 8,
    extras: [],
    corretor: { id: 'caio', nome: 'Caio Bittencourt' },
    participacaoPct: 40,
  },
];

const dia = (mes: string, d: number) => {
  const ultimo = new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5, 7), 0)).getUTCDate();
  return `${mes}-${String(Math.min(d, ultimo)).padStart(2, '0')}`;
};

function cobrancaDe(k: ContratoFin, competencia: string): Cobranca {
  const mes = mesDe(competencia);
  return {
    id: `cb-${k.id}-${mes}`,
    contratoId: k.id,
    competencia,
    vencimento: dia(mes, k.venc),
    itens: [{ tipo: 'aluguel', descricao: 'Aluguel', valor: k.aluguel }, ...k.extras],
    taxaAdmPct: k.taxa,
    intermediacao: k.intermediacao,
    diaRepasse: k.diaRepasse,
    imovel: k.imovel,
    locatario: k.locatario,
    locador: k.locador,
  };
}

export function criarFinanceiroMemoria(hoje: string = hojeISO()): FinanceiroRepository {
  const atual = primeiroDia(hoje);
  const cobs: Cobranca[] = [];
  const parts: Participacao[] = [];
  const participar = (c: Cobranca) => {
    const k = CONTRATOS.find((x) => x.id === c.contratoId)!;
    const bruta = taxaAdm(c);
    const elegivel = r2(bruta * 0.9);
    parts.push({
      id: `pt-${c.id}`,
      contratoId: c.contratoId,
      imovelCodigo: c.imovel.codigo,
      corretor: k.corretor,
      competencia: c.competencia,
      aluguelRecebido: c.recebimento?.aluguel ?? 0,
      taxaAdmPct: c.taxaAdmPct,
      receitaBruta: bruta,
      custoDiretoPct: 10,
      receitaElegivel: elegivel,
      participacaoPct: k.participacaoPct,
      valor: r2((elegivel * k.participacaoPct) / 100),
      status: k.retida ? 'retido' : 'a_pagar',
      motivoRetencao: k.retida,
    });
  };
  // Dois meses anteriores recebidos e repassados; o atual: um recebido sem repasse, um vencido, um em aberto.
  for (const n of [-2, -1]) {
    const comp = somaMeses(atual, n);
    for (const k of CONTRATOS) {
      if (k.id === 'ct-3' && n === -2) continue; // contrato novo: começou no mês passado
      const base = cobrancaDe(k, comp);
      if (k.id === 'ct-2' && n === -1) {
        cobs.push(base); // inadimplente: o aluguel do mês passado ficou em aberto
        continue;
      }
      const em = somaDias(base.vencimento, -1);
      const c: Cobranca = {
        ...base,
        recebimento: { em, total: r2(base.itens.reduce((s, i) => s + i.valor, 0)), aluguel: aluguelDe(base) },
      };
      cobs.push({ ...c, repasse: { em: somaDias(em, 3), valor: 0 } });
      participar(c);
    }
  }
  for (let i = 0; i < cobs.length; i++) {
    const c = cobs[i]!;
    if (c.repasse) cobs[i] = { ...c, repasse: { em: c.repasse.em, valor: repasseDevido(c, cobs) } };
  }
  for (const p of parts)
    if (p.status === 'a_pagar' && p.competencia < somaMeses(atual, -1))
      Object.assign(p, { status: 'pago', pagoEm: somaDias(p.competencia, 20) });
  const c1 = cobrancaDe(CONTRATOS[0]!, atual);
  const recebidoEm = somaDias(c1.vencimento, 0) <= hoje ? c1.vencimento : hoje;
  const c1r: Cobranca = {
    ...c1,
    recebimento: { em: recebidoEm, total: r2(c1.itens.reduce((s, i) => s + i.valor, 0)), aluguel: aluguelDe(c1) },
  };
  cobs.push(c1r);
  participar(c1r);
  cobs.push(cobrancaDe(CONTRATOS[1]!, atual), cobrancaDe(CONTRATOS[2]!, atual));

  const desp: Despesa[] = [
    {
      id: 'dp-1',
      descricao: 'Aluguel da sede',
      categoria: 'sede',
      valor: 3200,
      vencimento: dia(mesDe(somaMeses(atual, -3)), 10),
      recorrente: true,
      pagas: {},
    },
    {
      id: 'dp-2',
      descricao: 'Contabilidade',
      categoria: 'contabilidade',
      valor: 890,
      vencimento: dia(mesDe(somaMeses(atual, -3)), 15),
      recorrente: true,
      pagas: {},
    },
    {
      id: 'dp-3',
      descricao: 'Anúncios (Meta e Google)',
      categoria: 'marketing',
      valor: 1500,
      vencimento: somaDias(hoje, 2),
      recorrente: false,
      pagas: {},
    },
  ];
  for (const d of desp)
    if (d.recorrente)
      for (const n of [-3, -2, -1])
        (d.pagas as Record<string, string>)[mesDe(somaMeses(atual, n))] = dia(mesDe(somaMeses(atual, n)), 9);

  const copia = <T>(x: T): T => structuredClone(x);
  const achar = (id: string) => {
    const i = cobs.findIndex((c) => c.id === id);
    if (i < 0) throw new Error('Cobrança não encontrada.');
    return i;
  };
  return {
    cobrancas: async () => copia(cobs),
    async gerarCobrancas(competencia) {
      let n = 0;
      for (const k of CONTRATOS)
        if (!cobs.some((c) => c.contratoId === k.id && c.competencia === competencia)) {
          cobs.push(cobrancaDe(k, competencia));
          n++;
        }
      return n;
    },
    async registrarRecebimento(id, em, total) {
      const i = achar(id);
      const c = cobs[i]!;
      if (c.recebimento) throw new Error('Esta cobrança já foi recebida.');
      const novo: Cobranca = { ...c, recebimento: { em, total, aluguel: Math.min(total, aluguelDe(c)) } };
      cobs[i] = novo;
      participar(novo);
    },
    async registrarRepasse(id, em, valor) {
      const i = achar(id);
      cobs[i] = { ...cobs[i]!, repasse: { em, valor } };
    },
    participacoes: async () => copia(parts),
    async pagarParticipacao(id, em) {
      const p = parts.find((x) => x.id === id);
      if (!p || p.status !== 'a_pagar') throw new Error('Só participações a pagar podem ser pagas.');
      Object.assign(p, { status: 'pago', pagoEm: em });
    },
    despesas: async () => copia(desp),
    async salvarDespesa(d, id) {
      if (id) {
        const i = desp.findIndex((x) => x.id === id);
        desp[i] = { ...desp[i]!, ...d };
        return copia(desp[i]!);
      }
      const nova: Despesa = { ...d, id: `dp-${Date.now().toString(36)}${desp.length}`, pagas: {} };
      desp.push(nova);
      return copia(nova);
    },
    async pagarDespesa(id, mes, em) {
      const d = desp.find((x) => x.id === id);
      if (d) (d.pagas as Record<string, string>)[mes] = em;
    },
  };
}
