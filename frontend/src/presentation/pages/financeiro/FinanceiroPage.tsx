import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router';
import { ProblemasFinanceiroError } from '@/application/financeiro/casosDeUso';
import { assistenteFinanceiro, resumoMes, type AcaoIA } from '@/domain/financeiro/analises';
import { mesDe, nomeMes, primeiroDia, type Cobranca, type ProblemaFin } from '@/domain/financeiro/financeiro';
import { formatarPct, formatarReais } from '@/domain/shared/dinheiro';
import { useAviso } from '../../components/Avisos';
import { Janela } from '../../components/Janela';
import { Cabecalho, Chips, Indicadores, Vazio } from '../../components/ui';
import type { ContextoDoLayout } from '../../layouts/TeamLayout';
import { AbaCaixa, AbaCobranca, AbaComissoes, AbaDimob } from './Abas';
import { AbaEloraAI } from './AbaEloraAI';
import { AbaTributos } from './AbaTributos';
import { FormDespesa, FormRecebimento } from './Formularios';
import { useAcaoFinanceiro, useDadosFinanceiro } from './useFinanceiro';

type Aba = 'ia' | 'cobranca' | 'comissoes' | 'caixa' | 'dimob' | 'tributos';
type JanelaAberta = { tipo: 'receber'; cobranca: Cobranca } | { tipo: 'despesa' } | null;

const comoProblemas = (e: unknown): ProblemaFin[] =>
  e instanceof ProblemasFinanceiroError
    ? [...e.problemas]
    : [{ campo: '', msg: e instanceof Error ? e.message : 'Não foi possível salvar. Tente de novo.' }];

/** Financeiro (equipe): Elora AI, cobrança e repasses, comissões, caixa, DIMOB e reforma tributária. Markup do protótipo (viewFinanceiro). */
export function FinanceiroPage() {
  const { referencia: hoje } = useOutletContext<ContextoDoLayout>();
  const avisar = useAviso();
  const dados = useDadosFinanceiro();
  const [aba, setAba] = useState<Aba>('ia');
  const [janela, setJanela] = useState<JanelaAberta>(null);
  const [problemas, setProblemas] = useState<ProblemaFin[]>([]);
  const cs = useMemo(() => dados.data?.cobrancas ?? [], [dados.data]);
  const ps = useMemo(() => dados.data?.participacoes ?? [], [dados.data]);
  const ds = useMemo(() => dados.data?.despesas ?? [], [dados.data]);
  const sugestoes = useMemo(() => assistenteFinanceiro(cs, ps, ds, hoje), [cs, ps, ds, hoje]);
  const resumo = useMemo(() => resumoMes(cs, mesDe(hoje), hoje), [cs, hoje]);

  const gerar = useAcaoFinanceiro((c, comp: string) => c.gerarCobrancas(comp));
  const receber = useAcaoFinanceiro((c, a: { cb: Cobranca; em: string; total: number }) =>
    c.receber(a.cb, a.em, a.total, hoje),
  );
  const repassar = useAcaoFinanceiro((c, cb: Cobranca) => c.repassar(cb, cs, hoje));
  const pagarPart = useAcaoFinanceiro((c, id: string) => c.pagarParticipacao(id, hoje));
  const salvarDesp = useAcaoFinanceiro((c, d: Parameters<typeof c.salvarDespesa>[0]) => c.salvarDespesa(d));
  const pagarConta = useAcaoFinanceiro((c, a: { id: string; mes: string }) => c.pagarDespesa(a.id, a.mes, hoje));

  const abrir = (j: JanelaAberta) => {
    setProblemas([]);
    setJanela(j);
  };
  const fechar = () => setJanela(null);
  const erro = (e: unknown) => avisar(comoProblemas(e)[0]?.msg ?? 'Não foi possível concluir.');

  const acoes = {
    gerar: (comp: string) =>
      gerar.mutate(comp, {
        onSuccess: (n) =>
          avisar(
            n ? `${String(n)} cobrança(s) gerada(s) para ${nomeMes(comp)}.` : 'Todas as cobranças do mês já existiam.',
          ),
        onError: erro,
      }),
    receber: (cb: Cobranca) => abrir({ tipo: 'receber', cobranca: cb }),
    repassar: (cb: Cobranca) =>
      repassar.mutate(cb, { onSuccess: () => avisar(`Repasse registrado para ${cb.locador.nome}.`), onError: erro }),
    pagarParticipacao: (id: string) =>
      pagarPart.mutate(id, { onSuccess: () => avisar('Participação marcada como paga.'), onError: erro }),
    pagarConta: (id: string, mes: string) =>
      pagarConta.mutate({ id, mes }, { onSuccess: () => avisar('Conta marcada como paga.'), onError: erro }),
    novaDespesa: () => abrir({ tipo: 'despesa' }),
  };
  const executarIA = (a: AcaoIA) => {
    if (a.tipo === 'gerar') acoes.gerar(a.competencia);
    else if (a.tipo === 'receber' || a.tipo === 'repassar') {
      const cb = cs.find((c) => c.id === a.cobrancaId);
      if (cb) (a.tipo === 'receber' ? acoes.receber : acoes.repassar)(cb);
    } else if (a.tipo === 'pagar-participacao') acoes.pagarParticipacao(a.id);
    else if (a.tipo === 'pagar-conta') acoes.pagarConta(a.despesaId, a.mes);
  };

  return (
    <>
      <Cabecalho
        titulo="Financeiro"
        subtitulo="Cobrança, repasse ao proprietário e participação do corretor nascem do mesmo recebimento. A Elora AI diz o que fazer primeiro."
      />
      <Chips<Aba>
        rotulo="Abas do Financeiro"
        atual={aba}
        aoEscolher={setAba}
        opcoes={[
          ['ia', `Elora AI${sugestoes.length ? ` · ${String(sugestoes.length)}` : ''}`],
          ['cobranca', 'Cobrança e repasses'],
          ['comissoes', 'Comissões'],
          ['caixa', 'Fluxo de caixa'],
          ['dimob', 'DIMOB'],
          ['tributos', 'Reforma tributária'],
        ]}
      />
      {dados.isError ? (
        <Vazio>Não foi possível carregar o Financeiro. Verifique a conexão e tente de novo.</Vazio>
      ) : !dados.data ? (
        <Vazio>Carregando os dados…</Vazio>
      ) : (
        <>
          <Indicadores
            itens={[
              {
                rotulo: `Emitido em ${nomeMes(primeiroDia(hoje))}`,
                valor: formatarReais(resumo.emitido),
                nota: `${formatarReais(resumo.recebido)} recebido`,
              },
              {
                rotulo: 'Vencido',
                valor: formatarReais(resumo.vencido),
                nota: `inadimplência de ${formatarPct(resumo.inadimplenciaPct)}`,
              },
              {
                rotulo: 'A repassar aos proprietários',
                valor: formatarReais(resumo.aRepassar),
                nota: 'dinheiro de terceiros na conta',
              },
              { rotulo: 'Taxa de administração', valor: formatarReais(resumo.taxaRecebida), nota: 'recebida no mês' },
            ]}
          />
          {aba === 'ia' ? (
            <AbaEloraAI sugestoes={sugestoes} executar={executarIA} />
          ) : aba === 'cobranca' ? (
            <AbaCobranca cobrancas={cs} hoje={hoje} acoes={acoes} />
          ) : aba === 'comissoes' ? (
            <AbaComissoes participacoes={ps} acoes={acoes} />
          ) : aba === 'caixa' ? (
            <AbaCaixa cobrancas={cs} participacoes={ps} despesas={ds} hoje={hoje} acoes={acoes} />
          ) : aba === 'dimob' ? (
            <AbaDimob cobrancas={cs} hoje={hoje} />
          ) : (
            <AbaTributos cobrancas={cs} hoje={hoje} />
          )}
        </>
      )}
      <Janela aberta={janela !== null} aoFechar={fechar}>
        {janela?.tipo === 'receber' ? (
          <FormRecebimento
            cobranca={janela.cobranca}
            hoje={hoje}
            problemas={problemas}
            ocupado={receber.isPending}
            aoCancelar={fechar}
            aoEnviar={(d) =>
              receber.mutate(
                { cb: janela.cobranca, ...d },
                {
                  onSuccess: () => {
                    fechar();
                    avisar('Recebimento registrado. Repasse e participação já foram calculados.');
                  },
                  onError: (e) => setProblemas(comoProblemas(e)),
                },
              )
            }
          />
        ) : janela?.tipo === 'despesa' ? (
          <FormDespesa
            hoje={hoje}
            problemas={problemas}
            ocupado={salvarDesp.isPending}
            aoCancelar={fechar}
            aoEnviar={(d) =>
              salvarDesp.mutate(d, {
                onSuccess: () => {
                  fechar();
                  avisar('Despesa salva.');
                },
                onError: (e) => setProblemas(comoProblemas(e)),
              })
            }
          />
        ) : null}
      </Janela>
    </>
  );
}

export type AcoesFinanceiro = {
  gerar: (comp: string) => void;
  receber: (cb: Cobranca) => void;
  repassar: (cb: Cobranca) => void;
  pagarParticipacao: (id: string) => void;
  pagarConta: (id: string, mes: string) => void;
  novaDespesa: () => void;
};
