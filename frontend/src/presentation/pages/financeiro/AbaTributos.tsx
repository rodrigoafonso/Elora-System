import { useMemo, useState, type FormEvent } from 'react';
import type { Cobranca } from '@/domain/financeiro/financeiro';
import {
  RTC_ALIQ,
  RTC_ANOS,
  RTC_FONTE,
  RTC_OP,
  SITUACAO_DONO,
  calcularRtc,
  carteiraRtc,
  impostoDono,
  mensagemDono,
  pedidoOficial,
  type CalculoRtc,
  type OperacaoRtc,
} from '@/domain/financeiro/tributos';
import { formatarPct, formatarReais } from '@/domain/shared/dinheiro';
import {
  Aviso,
  Botao,
  BotaoPrincipal,
  BotaoWhatsApp,
  Chips,
  Etiqueta,
  Indicadores,
  Painel,
  Vazio,
} from '../../components/ui';
import { baixarArquivo } from './useFinanceiro';

type Regime = 'simples' | 'regular' | '';
const lerRegime = (): Regime => {
  try {
    const v = localStorage.getItem('elora-regime-tributario');
    return v === 'simples' || v === 'regular' ? v : '';
  } catch {
    return '';
  }
};

/** Reforma tributária (CBS e IBS) com as regras e alíquotas da calculadora oficial da Receita. */
export function AbaTributos({ cobrancas, hoje }: { cobrancas: readonly Cobranca[]; hoje: string }) {
  const [ano, setAno] = useState(String(Math.min(2033, Math.max(2026, +hoje.slice(0, 4) + 1))));
  const [regime, setRegime] = useState<Regime>(lerRegime);
  const [calc, setCalc] = useState<CalculoRtc | null>(null);
  const k = useMemo(() => carteiraRtc(cobrancas), [cobrancas]);
  const a = +ano;
  const eA = calcularRtc('adm', k.admAno, a);
  const eI = calcularRtc('interm', k.intermAno, a);
  const avisar = k.donos.filter((d) => d.situacao !== 'livre');
  const escolherRegime = (r: Regime) => {
    setRegime(r);
    try {
      localStorage.setItem('elora-regime-tributario', r);
    } catch {
      /* navegador sem armazenamento: vale só nesta visita */
    }
  };
  const calcular = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = parseFloat(
      String(f.get('valor') ?? '')
        .replace(/\./g, '')
        .replace(',', '.'),
    );
    if (v > 0) setCalc(calcularRtc(String(f.get('op')) as OperacaoRtc, v, +String(f.get('ano'))));
  };
  return (
    <>
      <section className="panel faca" id="rtc">
        <span className="faca-tag">Reforma tributária</span>
        <div className="faca-row">
          <div>
            <h2>O que muda com a CBS e o IBS</h2>
            <p className="sub">
              Os novos impostos substituem PIS, Cofins, ISS e ICMS aos poucos, de 2026 a 2033. Para a imobiliária, a lei
              dá desconto: <b>50% na taxa de administração e na intermediação</b> e <b>70% no aluguel</b>. Proprietário
              pessoa física só paga se tiver mais de 3 imóveis alugados <b>e</b> mais de R$ 240 mil de aluguel no ano.
            </p>
          </div>
          <Chips
            rotulo="Ano do resumo"
            atual={ano}
            aoEscolher={setAno}
            opcoes={['2026', '2027', '2029', '2033'].map((x) => [x, x] as const)}
          />
        </div>
      </section>
      <div className="acts" style={{ justifyContent: 'flex-start', alignItems: 'center' }}>
        <span className="sub">Regime da Elora:</span>
        <Chips<Regime>
          rotulo="Regime da Elora"
          atual={regime}
          aoEscolher={escolherRegime}
          opcoes={[
            ['simples', 'Simples Nacional'],
            ['regular', 'Lucro presumido ou real'],
          ]}
        />
        {regime ? null : <span className="sub">confirme com o contador</span>}
      </div>
      {regime === 'simples' ? (
        <Aviso>
          No Simples Nacional, a CBS e o IBS entram dentro do DAS, como hoje acontece com o ISS. Os números abaixo
          mostram o regime regular, para comparar com o contador se vale pagar CBS e IBS por fora a partir de 2027 (isso
          dá crédito a clientes empresa).
        </Aviso>
      ) : null}
      <Indicadores
        itens={[
          {
            rotulo: 'Receita da Elora por ano',
            valor: formatarReais(Math.round(k.admAno + k.intermAno)),
            nota: `administração ${formatarReais(Math.round(k.admAno))} · intermediação ${formatarReais(Math.round(k.intermAno))}`,
          },
          {
            rotulo: `CBS + IBS em ${ano}`,
            valor: formatarReais(Math.round(eA.total + eI.total)),
            nota: `alíquota efetiva de ${formatarPct(eA.efetiva)} (já com a redução de 50%)`,
          },
          {
            rotulo: 'Proprietários para avisar',
            valor: String(avisar.length),
            nota: `de ${String(k.donos.length)} na carteira`,
          },
          {
            rotulo: a === 2026 ? 'Em 2026' : 'Ano de teste',
            valor: a === 2026 ? 'R$ 0' : '2026',
            nota:
              a === 2026
                ? 'só destaque na nota; sem pagar, se as obrigações estiverem em dia'
                : 'CBS 0,9% e IBS 0,1% só destacados na nota',
          },
        ]}
      />
      <div className="grid two">
        <Painel titulo="Ano a ano · receita atual da Elora">
          <div className="tbl">
            <table>
              <thead>
                <tr>
                  <th>Ano</th>
                  <th>CBS</th>
                  <th>IBS</th>
                  <th>Efetiva</th>
                  <th>Estimativa</th>
                </tr>
              </thead>
              <tbody>
                {RTC_ANOS.map((y) => {
                  const x = calcularRtc('adm', k.admAno, y);
                  const i = calcularRtc('interm', k.intermAno, y);
                  const al = RTC_ALIQ[y]!;
                  return (
                    <tr key={y} className={y === a ? 'sel' : undefined}>
                      <td>
                        {y}
                        {y === 2026 ? <small>teste</small> : y === 2033 ? <small>regra final</small> : null}
                      </td>
                      <td className="num">{formatarPct(al[0])}</td>
                      <td className="num">{formatarPct(al[1] + al[2])}</td>
                      <td className="num">{formatarPct(x.efetiva)}</td>
                      <td className="num">{formatarReais(Math.round(x.total + i.total))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="sub">
            Mesma receita de hoje em todos os anos, para mostrar só o efeito do imposto. PIS e Cofins acabam em 2027; o
            ISS cai de 2029 a 2032 e acaba em 2033.
          </p>
        </Painel>
        <Painel titulo="Calcular uma operação" id="rtc-calc">
          <form className="fgrid" onSubmit={calcular}>
            <div className="f w">
              <label htmlFor="rtc-op">Operação</label>
              <select id="rtc-op" name="op" defaultValue="adm">
                {Object.entries(RTC_OP).map(([v, o]) => (
                  <option key={v} value={v}>
                    {o.rotulo}
                  </option>
                ))}
              </select>
            </div>
            <div className="f">
              <label htmlFor="rtc-val">Valor (R$)</label>
              <input id="rtc-val" name="valor" type="text" inputMode="decimal" placeholder="ex.: 2.500" />
            </div>
            <div className="f">
              <label htmlFor="rtc-ano">Ano</label>
              <select id="rtc-ano" name="ano" defaultValue={ano}>
                {RTC_ANOS.map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
            </div>
            <div className="f w">
              <BotaoPrincipal type="submit">Calcular</BotaoPrincipal>
            </div>
          </form>
          {calc ? (
            <>
              <div className="facts" id="rtc-res" style={{ marginTop: 10 }}>
                <div>
                  <span>CBS (União)</span>
                  {formatarReais(calc.cbs)}
                </div>
                <div>
                  <span>IBS estadual</span>
                  {formatarReais(calc.ibsUf)}
                </div>
                <div>
                  <span>IBS municipal</span>
                  {formatarReais(calc.ibsMun)}
                </div>
                <div>
                  <span>Total</span>
                  <b>{formatarReais(calc.total)}</b>
                </div>
              </div>
              <p className="sub">{calc.memoria}</p>
              <div className="acts">
                <Botao
                  onClick={() =>
                    baixarArquivo(
                      `pedido-calculadora-cbs-ibs-${String(calc.ano)}.json`,
                      JSON.stringify(pedidoOficial(calc), null, 2),
                      'application/json',
                    )
                  }
                >
                  Baixar o pedido para a calculadora oficial
                </Botao>
              </div>
            </>
          ) : (
            <p className="sub">
              Escolha a operação, o valor e o ano. O resultado sai separado em CBS e IBS, com a explicação do cálculo.
            </p>
          )}
        </Painel>
      </div>
      <Painel titulo="Proprietários · quem pode passar a pagar" id="rtc-donos">
        <div className="list">
          {k.donos.length ? (
            k.donos.map((d) => {
              const im = d.situacao === 'livre' ? null : impostoDono(d, a);
              return (
                <div className="item" key={d.id}>
                  <h3>{d.nome}</h3>
                  <p>
                    {d.imoveis} imóvel(is) com a Elora · aluguel de {formatarReais(Math.round(d.anual))} por ano
                    {im
                      ? ` · CBS + IBS estimados em ${ano}: ${formatarReais(Math.round(im.total))} por ano (ou ${formatarReais(Math.round(im.transicao))} na opção de 3,65% para contratos antigos por prazo determinado, art. 487)`
                      : ''}
                  </p>
                  <div className="acts">
                    <BotaoWhatsApp telefone={d.telefone} texto={mensagemDono(d)} rotulo="Explicar pelo WhatsApp" />
                  </div>
                  <div className="side-r">
                    <Etiqueta classe={SITUACAO_DONO[d.situacao][0]}>{SITUACAO_DONO[d.situacao][1]}</Etiqueta>
                  </div>
                </div>
              );
            })
          ) : (
            <Vazio>Nenhum contrato ativo para analisar.</Vazio>
          )}
        </div>
        <p className="sub">
          A Elora só enxerga os imóveis que administra: quem tem imóveis com outras imobiliárias pode passar do limite.
          Proprietário empresa (CNPJ) já é contribuinte. O Imposto de Renda do aluguel não muda.
        </p>
      </Painel>
      <p className="sub law">
        Estimativa ilustrativa, não substitui o contador. Fonte: {RTC_FONTE}. As alíquotas de 2027 em diante são as de
        referência da calculadora; as definitivas serão fixadas pelo Senado.
      </p>
    </>
  );
}
