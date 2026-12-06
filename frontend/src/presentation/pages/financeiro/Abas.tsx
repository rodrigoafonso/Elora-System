import { useMemo, useState } from 'react';
import { contasDoMes, dimob, fluxoDeCaixa, mensagemCobranca, mensagemRepasse } from '@/domain/financeiro/analises';
import {
  CATEGORIA,
  SITUACAO,
  SITUACAO_REPASSE,
  STATUS_PART,
  diasDeAtraso,
  mesDe,
  nomeMes,
  prazoRepasse,
  repasseDevido,
  situacao,
  situacaoRepasse,
  taxaAdm,
  totalCobranca,
  type Cobranca,
  type Despesa,
  type Participacao,
} from '@/domain/financeiro/financeiro';
import { formatarData, somaMeses } from '@/domain/shared/datas';
import { formatarPct, formatarReais } from '@/domain/shared/dinheiro';
import { Aviso, Botao, BotaoWhatsApp, Chips, Etiqueta, Painel, Vazio } from '../../components/ui';
import type { AcoesFinanceiro } from './FinanceiroPage';
import { baixarArquivo } from './useFinanceiro';

// ---------------------------------------------------------------- Cobrança e repasses
export function AbaCobranca({
  cobrancas,
  hoje,
  acoes,
}: {
  cobrancas: readonly Cobranca[];
  hoje: string;
  acoes: AcoesFinanceiro;
}) {
  const atual = `${mesDe(hoje)}-01`;
  const meses = [somaMeses(atual, -1), atual, somaMeses(atual, 1)];
  const [mes, setMes] = useState(atual);
  const doMes = cobrancas
    .filter((c) => c.competencia === mes)
    .sort((a, b) => diasDeAtraso(b, hoje) - diasDeAtraso(a, hoje) || a.vencimento.localeCompare(b.vencimento));
  const repasses = cobrancas.filter((c) => c.recebimento && !c.repasse);
  return (
    <>
      <div className="acts" style={{ justifyContent: 'space-between' }}>
        <Chips
          rotulo="Competência"
          atual={mes}
          aoEscolher={setMes}
          opcoes={meses.map((m) => [m, nomeMes(m)] as const)}
        />
        <Botao variante="elora" onClick={() => acoes.gerar(mes)}>
          Gerar cobranças de {nomeMes(mes)}
        </Botao>
      </div>
      <Painel titulo={`Cobranças de ${nomeMes(mes)} · ${String(doMes.length)}`} id="fin-cobrancas">
        {doMes.length ? (
          <div className="tbl">
            <table>
              <thead>
                <tr>
                  <th>Imóvel</th>
                  <th>Locatário</th>
                  <th>Vencimento</th>
                  <th>Valor</th>
                  <th>Situação</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                {doMes.map((c) => {
                  const s = situacao(c, hoje);
                  return (
                    <tr key={c.id}>
                      <td>
                        {c.imovel.codigo}
                        <small>{c.imovel.descricao}</small>
                      </td>
                      <td>{c.locatario.nome}</td>
                      <td>{formatarData(c.vencimento)}</td>
                      <td className="num">
                        {formatarReais(totalCobranca(c))}
                        <small>{c.itens.map((i) => i.descricao).join(' + ')}</small>
                      </td>
                      <td>
                        <Etiqueta classe={SITUACAO[s][0]}>{SITUACAO[s][1]}</Etiqueta>
                        {s === 'vencida' ? <small>{diasDeAtraso(c, hoje)} dia(s)</small> : null}
                        {c.recebimento ? <small>em {formatarData(c.recebimento.em)}</small> : null}
                      </td>
                      <td>
                        <div className="acts">
                          {!c.recebimento ? (
                            <Botao onClick={() => acoes.receber(c)}>Registrar recebimento</Botao>
                          ) : null}
                          {s === 'vencida' ? (
                            <BotaoWhatsApp
                              telefone={c.locatario.telefone}
                              texto={mensagemCobranca(c, hoje)}
                              rotulo="Cobrar"
                            />
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Vazio>
            Nenhuma cobrança nesta competência. Use "Gerar cobranças" para criar a partir dos contratos ativos.
          </Vazio>
        )}
        <p className="sub">
          Recibo discriminado por item, sem quitação genérica (Lei 8.245/91, art. 22, VI). Taxa de administração e
          intermediação nunca são cobradas do locatário (art. 22, VII).
        </p>
      </Painel>
      <Painel titulo={`Repasses aos proprietários · ${String(repasses.length)}`} id="fin-repasses">
        <div className="list">
          {repasses.length ? (
            repasses.map((c) => {
              const s = situacaoRepasse(c, hoje);
              const v = repasseDevido(c, cobrancas);
              return (
                <div className="item" key={c.id}>
                  <h3>
                    {c.locador.nome} · {formatarReais(v)}
                  </h3>
                  <p>
                    {c.imovel.codigo}, {nomeMes(c.competencia)}: recebido {formatarReais(c.recebimento?.total ?? 0)},
                    menos a taxa de {formatarReais(taxaAdm(c))} ({formatarPct(c.taxaAdmPct)})
                    {v < (c.recebimento?.total ?? 0) - taxaAdm(c)
                      ? ` e a intermediação de ${formatarReais(c.intermediacao ?? 0)}`
                      : ''}
                    . Prazo: {formatarData(prazoRepasse(c))}.
                  </p>
                  <div className="acts">
                    <Botao variante="elora" onClick={() => acoes.repassar(c)}>
                      Registrar repasse
                    </Botao>
                    <BotaoWhatsApp
                      telefone={c.locador.telefone}
                      texto={mensagemRepasse(c, v)}
                      rotulo="Avisar o proprietário"
                    />
                  </div>
                  <div className="side-r">
                    <Etiqueta classe={SITUACAO_REPASSE[s][0]}>{SITUACAO_REPASSE[s][1]}</Etiqueta>
                  </div>
                </div>
              );
            })
          ) : (
            <Vazio>Nenhum repasse pendente. Todo aluguel recebido já foi repassado.</Vazio>
          )}
        </div>
      </Painel>
    </>
  );
}

// ---------------------------------------------------------------- Comissões
export function AbaComissoes({
  participacoes,
  acoes,
}: {
  participacoes: readonly Participacao[];
  acoes: AcoesFinanceiro;
}) {
  const lista = [...participacoes].sort(
    (a, b) =>
      (a.status === 'pago' ? 1 : 0) - (b.status === 'pago' ? 1 : 0) || b.competencia.localeCompare(a.competencia),
  );
  return (
    <Painel titulo={`Participações dos corretores · ${String(lista.length)}`} id="fin-comissoes">
      {lista.length ? (
        <div className="tbl">
          <table>
            <thead>
              <tr>
                <th>Corretor</th>
                <th>Competência</th>
                <th>Conta</th>
                <th>Valor</th>
                <th>Situação</th>
                <th>Ação</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((p) => (
                <tr key={p.id}>
                  <td>
                    {p.corretor.nome}
                    <small>{p.imovelCodigo}</small>
                  </td>
                  <td>{nomeMes(p.competencia)}</td>
                  <td>
                    <small>
                      {formatarReais(p.aluguelRecebido)} × {formatarPct(p.taxaAdmPct)} = {formatarReais(p.receitaBruta)}
                      ; menos {formatarPct(p.custoDiretoPct)} de custo = {formatarReais(p.receitaElegivel)}; ×{' '}
                      {formatarPct(p.participacaoPct)}
                    </small>
                  </td>
                  <td className="num">{formatarReais(p.valor)}</td>
                  <td>
                    <Etiqueta classe={STATUS_PART[p.status][0]}>{STATUS_PART[p.status][1]}</Etiqueta>
                    {p.motivoRetencao ? <small>{p.motivoRetencao}</small> : null}
                    {p.pagoEm ? <small>em {formatarData(p.pagoEm)}</small> : null}
                  </td>
                  <td>
                    {p.status === 'a_pagar' ? (
                      <Botao onClick={() => acoes.pagarParticipacao(p.id)}>Marcar como paga</Botao>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Vazio>Nenhuma participação ainda. Elas nascem quando um aluguel é recebido.</Vazio>
      )}
      <p className="sub">
        O livro de participações é imutável: correção só por estorno. Corretor sem CRECI ativo ou sem contrato de
        associação registrado tem a participação retida (Lei 6.530/78).
      </p>
    </Painel>
  );
}

// ---------------------------------------------------------------- Fluxo de caixa
export function AbaCaixa({
  cobrancas,
  participacoes,
  despesas,
  hoje,
  acoes,
}: {
  cobrancas: readonly Cobranca[];
  participacoes: readonly Participacao[];
  despesas: readonly Despesa[];
  hoje: string;
  acoes: AcoesFinanceiro;
}) {
  const fluxo = useMemo(
    () => fluxoDeCaixa(cobrancas, participacoes, despesas, hoje),
    [cobrancas, participacoes, despesas, hoje],
  );
  const contas = contasDoMes(despesas, mesDe(hoje));
  return (
    <>
      <Painel titulo="Fluxo de caixa da Elora" id="fin-caixa">
        <div className="tbl">
          <table>
            <thead>
              <tr>
                <th>Mês</th>
                <th>Taxa de administração</th>
                <th>Intermediação</th>
                <th>Participações</th>
                <th>Despesas</th>
                <th>Resultado</th>
              </tr>
            </thead>
            <tbody>
              {fluxo.map((m) => (
                <tr key={m.mes}>
                  <td>
                    {m.rotulo}
                    {m.previsto ? <small>previsão</small> : null}
                  </td>
                  <td className="num">{formatarReais(m.taxa)}</td>
                  <td className="num">{formatarReais(m.intermediacao)}</td>
                  <td className="num">− {formatarReais(m.participacoes)}</td>
                  <td className="num">− {formatarReais(m.despesas)}</td>
                  <td className="num">
                    <b>{formatarReais(m.resultado)}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="sub">
          Só o dinheiro da Elora. Aluguel dos proprietários passa pela conta mas não é receita: vai no repasse. A
          previsão repete o último aluguel de cada contrato ativo.
        </p>
      </Painel>
      <Painel titulo={`Contas de ${nomeMes(`${mesDe(hoje)}-01`)} · ${String(contas.length)}`} id="fin-contas">
        <div className="acts" style={{ marginBottom: 10 }}>
          <Botao variante="elora" onClick={acoes.novaDespesa}>
            Nova despesa
          </Botao>
        </div>
        <div className="list">
          {contas.length ? (
            contas.map((k) => (
              <div className="item" key={k.despesa.id}>
                <h3>
                  {k.despesa.descricao} · {formatarReais(k.despesa.valor)}
                </h3>
                <p>
                  {CATEGORIA[k.despesa.categoria]} · vence em {formatarData(k.vencimento)}
                  {k.despesa.recorrente ? ' · todo mês' : ''}
                </p>
                <div className="acts">
                  {k.paga ? null : (
                    <Botao onClick={() => acoes.pagarConta(k.despesa.id, k.mes)}>Marcar como paga</Botao>
                  )}
                </div>
                <div className="side-r">
                  <Etiqueta classe={k.paga ? 'ok' : k.vencimento < hoje ? 'bad' : 'gold'}>
                    {k.paga ? `Paga em ${formatarData(k.paga)}` : k.vencimento < hoje ? 'Vencida' : 'A pagar'}
                  </Etiqueta>
                </div>
              </div>
            ))
          ) : (
            <Vazio>Nenhuma conta neste mês. Cadastre as despesas fixas para ver o resultado completo.</Vazio>
          )}
        </div>
      </Painel>
    </>
  );
}

// ---------------------------------------------------------------- DIMOB
const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
export function AbaDimob({ cobrancas, hoje }: { cobrancas: readonly Cobranca[]; hoje: string }) {
  const anoAt = +hoje.slice(0, 4);
  const [ano, setAno] = useState(String(anoAt));
  const linhas = useMemo(() => dimob(cobrancas, +ano), [cobrancas, ano]);
  const csv = () => {
    const cab = [
      'Locador',
      'Locatário',
      'Imóvel',
      ...MESES.map((m) => `Aluguel ${m}`),
      ...MESES.map((m) => `Comissão ${m}`),
      'Aluguel total',
      'Comissão total',
    ];
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const fmt = (n: number) => n.toFixed(2).replace('.', ',');
    const corpo = linhas.map((l) =>
      [
        l.locador,
        l.locatario,
        l.imovel,
        ...l.aluguelMes.map(fmt),
        ...l.comissaoMes.map(fmt),
        fmt(l.aluguel),
        fmt(l.comissao),
      ]
        .map(esc)
        .join(';'),
    );
    baixarArquivo(
      `dimob-${ano}.csv`,
      `\uFEFF${[cab.map(esc).join(';'), ...corpo].join('\n')}`,
      'text/csv;charset=utf-8',
    );
  };
  return (
    <>
      <Chips
        rotulo="Ano-calendário"
        atual={ano}
        aoEscolher={setAno}
        opcoes={[String(anoAt - 1), String(anoAt)].map((a) => [a, `Ano-calendário ${a}`] as const)}
      />
      <Aviso>
        Relatório de apoio. A DIMOB é transmitida pelo contador no programa da Receita Federal, com CPF ou CNPJ de
        locadores e locatários. Valores pelo mês do pagamento.
      </Aviso>
      <Painel titulo={`DIMOB ${ano} · ${String(linhas.length)} contrato(s)`} id="fin-dimob">
        <div className="acts" style={{ marginBottom: 10 }}>
          <Botao variante="elora" onClick={csv} disabled={!linhas.length}>
            Baixar planilha
          </Botao>
        </div>
        {linhas.length ? (
          <div className="tbl">
            <table>
              <thead>
                <tr>
                  <th>Locador</th>
                  <th>Locatário</th>
                  <th>Imóvel</th>
                  <th>Aluguel no ano</th>
                  <th>Comissão no ano</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={`${l.contratoId}-${l.locador}`}>
                    <td>{l.locador}</td>
                    <td>{l.locatario}</td>
                    <td>{l.imovel}</td>
                    <td className="num">{formatarReais(l.aluguel)}</td>
                    <td className="num">{formatarReais(l.comissao)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Vazio>Nenhum aluguel recebido neste ano-calendário.</Vazio>
        )}
      </Painel>
    </>
  );
}
