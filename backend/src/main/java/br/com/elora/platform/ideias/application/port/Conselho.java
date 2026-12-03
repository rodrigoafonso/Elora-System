package br.com.elora.platform.ideias.application.port;

import java.util.List;
import java.util.Map;

/**
 * Conselho de IA (LLM Council): a mesma pergunta vai a vários modelos; cada um avalia, sem saber de quem
 * são, as respostas dos outros; um modelo presidente sintetiza a resposta final.
 * A pergunta pede resposta em JSON; o adaptador devolve esse JSON já lido.
 */
public interface Conselho {

    /** Há chave e modelos configurados. */
    boolean configurado();

    /** @throws ConselhoIndisponivelException quando nenhum modelo responde. */
    Deliberacao deliberar(String pergunta);

    /** Resposta de um membro no estágio 1 (null quando não veio JSON legível). */
    record Voto(String modelo, Map<String, Object> resposta) {}

    /** Posição média do membro nas avaliações anônimas (menor = melhor). */
    record Posicao(String modelo, double posicaoMedia, int avaliacoes) {}

    record Deliberacao(List<Voto> votos, List<Posicao> ranking, String presidente, Map<String, Object> respostaFinal) {}

    final class ConselhoIndisponivelException extends RuntimeException {
        private static final long serialVersionUID = 1L;

        public ConselhoIndisponivelException(String mensagem) {
            super(mensagem);
        }
    }
}
