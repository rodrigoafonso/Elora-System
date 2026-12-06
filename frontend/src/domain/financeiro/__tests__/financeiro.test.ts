import { describe, expect, it } from 'vitest';
import { assistenteFinanceiro, dimob, fluxoDeCaixa, mensagemCobranca, resumoMes } from '../analises';
import { prazoRepasse, repasseDevido, situacao, taxaAdm, type Cobranca } from '../financeiro';
import { calcularRtc, carteiraRtc, pedidoOficial } from '../tributos';

const base = (x: Partial<Cobranca> = {}): Cobranca => ({
  id: 'cb-1',
  contratoId: 'ct-1',
  competencia: '2026-11-01',
  vencimento: '2026-11-05',
  itens: [
    { tipo: 'aluguel', descricao: 'Aluguel', valor: 2400 },
    { tipo: 'condominio_ordinario', descricao: 'Condomínio', valor: 520 },
  ],
  taxaAdmPct: 8,
  intermediacao: 2400,
  diaRepasse: 10,
  imovel: { id: 'im', codigo: 'EL-1', descricao: 'Apto', bairro: 'B', cidade: 'SJC', residencial: true },
  locatario: { id: 'l', nome: 'Bruna Teles', telefone: '12991110001' },
  locador: { id: 'p', nome: 'Marta Ribeiro', telefone: '12992220001', tipo: 'PF' },
  ...x,
});

describe('Financeiro: cobrança e repasse', () => {
  it('vence no dia seguinte ao vencimento, não antes', () => {
    expect(situacao(base(), '2026-11-05')).toBe('aberta');
    expect(situacao(base(), '2026-11-06')).toBe('vencida');
  });
  it('taxa sobre o aluguel recebido; repasse desconta taxa e, no 1º mês, a intermediação', () => {
    const c = base({ recebimento: { em: '2026-11-04', total: 2920, aluguel: 2400 } });
    expect(taxaAdm(c)).toBe(192);
    expect(repasseDevido(c, [c])).toBe(2920 - 192 - 2400);
    const seg = { ...c, id: 'cb-2', competencia: '2026-12-01' };
    expect(repasseDevido(seg, [c, seg])).toBe(2920 - 192);
  });
  it('prazo do repasse: dia combinado, no mesmo mês ou no seguinte', () => {
    expect(prazoRepasse(base({ recebimento: { em: '2026-11-04', total: 1, aluguel: 1 } }))).toBe('2026-11-10');
    expect(prazoRepasse(base({ recebimento: { em: '2026-11-12', total: 1, aluguel: 1 } }))).toBe('2026-12-10');
    expect(prazoRepasse(base({ diaRepasse: undefined, recebimento: { em: '2026-11-12', total: 1, aluguel: 1 } }))).toBe(
      '2026-11-17',
    );
  });
  it('resumo, DIMOB por mês de pagamento e fluxo sem o dinheiro do proprietário', () => {
    const c = base({ recebimento: { em: '2026-11-04', total: 2920, aluguel: 2400 } });
    const v = base({ id: 'cb-3', contratoId: 'ct-2', vencimento: '2026-11-01' });
    const r = resumoMes([c, v], '2026-11', '2026-11-20');
    expect(r.emitido).toBe(5840);
    expect(r.vencido).toBe(2920);
    expect(r.inadimplenciaPct).toBe(50);
    const d = dimob([c], 2026);
    expect(d[0]?.aluguelMes[10]).toBe(2400);
    expect(d[0]?.comissao).toBe(192 + 2400);
    const f = fluxoDeCaixa([c], [], [], '2026-11-20', 0, 1);
    expect(f[0]).toMatchObject({ taxa: 192, intermediacao: 2400, resultado: 2592 });
    expect(f[1]?.previsto).toBe(true);
  });
});

describe('Elora AI do Financeiro', () => {
  it('põe atraso e repasse vencido primeiro, com a mensagem no tom do atraso', () => {
    const vencida = base({ vencimento: '2026-11-01' });
    const paraRepassar = base({
      id: 'cb-9',
      contratoId: 'ct-9',
      recebimento: { em: '2026-11-02', total: 2920, aluguel: 2400 },
    });
    const s = assistenteFinanceiro([vencida, paraRepassar], [], [], '2026-11-20');
    expect(s[0]?.prioridade).toBe('agora');
    expect(s.map((x) => x.id)).toEqual(expect.arrayContaining(['cobrar-cb-1', 'repassar-cb-9']));
    expect(mensagemCobranca(vencida, '2026-11-03')).toContain('venceu há 2 dia(s)');
    expect(mensagemCobranca(vencida, '2026-12-15')).toContain('Lei 8.245/91');
  });
  it('lembra de gerar as cobranças do mês que faltam', () => {
    const s = assistenteFinanceiro([base()], [], [], '2026-12-02');
    expect(s.some((x) => x.acao?.tipo === 'gerar')).toBe(true);
  });
});

describe('Reforma tributária (regras da calculadora oficial)', () => {
  it('aluguel residencial 2033: redutor de R$ 600 e 70% de redução', () => {
    const c = calcularRtc('alugRes', 3000, 2033);
    expect(c.base).toBe(2400);
    expect(c.total).toBe(194.4);
    expect(c.efetiva).toBe(8.1);
  });
  it('taxa de administração 2033: 50% de redução, CBS e IBS separados', () => {
    expect(calcularRtc('adm', 1000, 2033)).toMatchObject({ cbs: 42.5, ibsUf: 80, ibsMun: 12.5, total: 135 });
    expect(calcularRtc('adm', 1000, 2026).total).toBe(5);
  });
  it('pedido no formato da API oficial', () => {
    const p = pedidoOficial(calcularRtc('alugRes', 3000, 2033));
    expect(p.itens[0]).toMatchObject({ cClassTrib: '200027', nbs: '110021000', cst: '200', baseCalculo: 2400 });
  });
  it('proprietário PJ é contribuinte; PF pequeno não paga', () => {
    const pf = base();
    const pj = base({ id: 'x', contratoId: 'ct-x', locador: { id: 'pj', nome: 'Vale Ltda.', tipo: 'PJ' } });
    const k = carteiraRtc([pf, pj]);
    expect(k.donos.find((d) => d.id === 'pj')?.situacao).toBe('contribuinte');
    expect(k.donos.find((d) => d.id === 'p')?.situacao).toBe('livre');
  });
});
