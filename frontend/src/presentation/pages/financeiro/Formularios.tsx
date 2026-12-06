import { useState, type FormEvent } from 'react';
import {
  CATEGORIA,
  aluguelDe,
  totalCobranca,
  nomeMes,
  type Cobranca,
  type DadosDespesa,
  type CategoriaDespesa,
  type ProblemaFin,
} from '@/domain/financeiro/financeiro';
import { formatarData } from '@/domain/shared/datas';
import { formatarReais } from '@/domain/shared/dinheiro';
import { CampoLista, CampoMarcar, CampoNumero, CampoTexto } from '../../components/Campos';
import { leitor } from '../../components/leitorDeFormulario';
import { Botao, BotaoPrincipal } from '../../components/ui';

export function ListaProblemas({ itens }: { itens: readonly ProblemaFin[] }) {
  if (!itens.length) return null;
  return (
    <div className="erros" role="alert" style={{ marginTop: 14 }}>
      {itens.map((p) => (
        <div key={p.campo + p.msg}>{p.msg}</div>
      ))}
    </div>
  );
}

export function FormRecebimento({
  cobranca,
  hoje,
  problemas,
  ocupado,
  aoCancelar,
  aoEnviar,
}: {
  cobranca: Cobranca;
  hoje: string;
  problemas: readonly ProblemaFin[];
  ocupado: boolean;
  aoCancelar: () => void;
  aoEnviar: (d: { em: string; total: number }) => void;
}) {
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const l = leitor(new FormData(e.currentTarget));
    aoEnviar({ em: l.texto('em'), total: l.numero('total') ?? 0 });
  };
  return (
    <>
      <h2>Registrar recebimento</h2>
      <p className="sub">
        {cobranca.locatario.nome} · {cobranca.imovel.codigo} · {nomeMes(cobranca.competencia)}, vencimento em{' '}
        {formatarData(cobranca.vencimento)}. Aluguel de {formatarReais(aluguelDe(cobranca))}. Ao registrar, o repasse e
        a participação do corretor nascem na hora.
      </p>
      <form onSubmit={enviar} noValidate>
        <div className="fgrid">
          <CampoTexto nome="em" rotulo="Recebido em" tipo="date" valor={hoje} obrigatorio />
          <CampoNumero nome="total" rotulo="Valor recebido (R$)" valor={totalCobranca(cobranca)} obrigatorio />
        </div>
        <ListaProblemas itens={problemas} />
        <div className="acts" style={{ marginTop: 12 }}>
          <Botao onClick={aoCancelar}>Cancelar</Botao>
          <BotaoPrincipal type="submit" disabled={ocupado}>
            Registrar
          </BotaoPrincipal>
        </div>
      </form>
    </>
  );
}

export function FormDespesa({
  hoje,
  problemas,
  ocupado,
  aoCancelar,
  aoEnviar,
}: {
  hoje: string;
  problemas: readonly ProblemaFin[];
  ocupado: boolean;
  aoCancelar: () => void;
  aoEnviar: (d: DadosDespesa) => void;
}) {
  const [cat] = useState<CategoriaDespesa>('sede');
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const l = leitor(new FormData(e.currentTarget));
    aoEnviar({
      descricao: l.texto('descricao'),
      categoria: (l.texto('categoria') || 'outros') as CategoriaDespesa,
      valor: l.numero('valor') ?? 0,
      vencimento: l.texto('vencimento'),
      recorrente: l.marcado('recorrente'),
    });
  };
  return (
    <>
      <h2>Nova despesa da empresa</h2>
      <p className="sub">
        Aluguel da sede, sistemas, contabilidade, anúncios. Entram no fluxo de caixa e a Elora AI avisa antes de vencer.
      </p>
      <form onSubmit={enviar} noValidate>
        <div className="fgrid">
          <CampoTexto nome="descricao" rotulo="Descrição" obrigatorio largo />
          <CampoLista nome="categoria" rotulo="Categoria" valor={cat} opcoes={Object.entries(CATEGORIA)} />
          <CampoNumero nome="valor" rotulo="Valor (R$)" obrigatorio />
          <CampoTexto nome="vencimento" rotulo="Vencimento" tipo="date" valor={hoje} obrigatorio />
          <CampoMarcar nome="recorrente" rotulo="Repete todo mês" valor />
        </div>
        <ListaProblemas itens={problemas} />
        <div className="acts" style={{ marginTop: 12 }}>
          <Botao onClick={aoCancelar}>Cancelar</Botao>
          <BotaoPrincipal type="submit" disabled={ocupado}>
            Salvar
          </BotaoPrincipal>
        </div>
      </form>
    </>
  );
}
