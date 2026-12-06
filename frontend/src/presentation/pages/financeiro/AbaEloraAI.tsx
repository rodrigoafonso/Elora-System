import { PRIORIDADE, type AcaoIA, type SugestaoIA } from '@/domain/financeiro/analises';
import { Botao, BotaoWhatsApp, Etiqueta, Painel, Vazio } from '../../components/ui';

/** Elora AI do Financeiro: o que fazer agora, em ordem, com a ação a um clique. */
export function AbaEloraAI({
  sugestoes,
  executar,
}: {
  sugestoes: readonly SugestaoIA[];
  executar: (a: AcaoIA) => void;
}) {
  return (
    <Painel titulo={`Elora AI · o que fazer agora · ${String(sugestoes.length)}`} id="fin-ia">
      <p className="sub">
        A Elora AI lê cobranças, repasses, comissões e contas e monta a fila do dia: primeiro o que custa dinheiro ou
        confiança (atraso, repasse vencido), depois o que vence nos próximos dias. Mensagens de WhatsApp já saem no tom
        certo; você revisa e envia.
      </p>
      <div className="list">
        {sugestoes.length ? (
          sugestoes.map((s) => (
            <div className="item" key={s.id}>
              <h3>{s.titulo}</h3>
              <p>{s.detalhe}</p>
              {s.acao ? (
                <div className="acts">
                  {s.acao.tipo === 'whatsapp' ? (
                    s.acao.telefone ? (
                      <BotaoWhatsApp
                        telefone={s.acao.telefone}
                        texto={s.acao.texto}
                        rotulo={s.rotuloAcao ?? 'WhatsApp'}
                      />
                    ) : (
                      <span className="sub">Sem WhatsApp cadastrado para esta pessoa.</span>
                    )
                  ) : (
                    <Botao variante="elora" onClick={() => s.acao && executar(s.acao)}>
                      {s.rotuloAcao ?? 'Fazer agora'}
                    </Botao>
                  )}
                </div>
              ) : null}
              <div className="side-r">
                <Etiqueta classe={PRIORIDADE[s.prioridade][0]}>{PRIORIDADE[s.prioridade][1]}</Etiqueta>
                {s.lei ? <span className="law">{s.lei}</span> : null}
              </div>
            </div>
          ))
        ) : (
          <Vazio>Tudo em dia: nenhuma cobrança vencida, repasse pendente ou conta a vencer.</Vazio>
        )}
      </div>
    </Painel>
  );
}
