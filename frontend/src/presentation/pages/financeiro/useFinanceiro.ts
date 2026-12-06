import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDependencias } from '../../providers/ContainerContext';

export const chavesFinanceiro = { tudo: ['financeiro'] as const };

export function useDadosFinanceiro() {
  const { financeiro } = useDependencias();
  return useQuery({
    queryKey: chavesFinanceiro.tudo,
    queryFn: async () => {
      const [cobrancas, participacoes, despesas] = await Promise.all([
        financeiro.cobrancas(),
        financeiro.participacoes(),
        financeiro.despesas(),
      ]);
      return { cobrancas, participacoes, despesas };
    },
  });
}

export function useAcaoFinanceiro<A>(
  executar: (casos: ReturnType<typeof useDependencias>['casosFinanceiro'], args: A) => Promise<unknown>,
) {
  const { casosFinanceiro } = useDependencias();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (args: A) => executar(casosFinanceiro, args),
    onSuccess: () => cliente.invalidateQueries({ queryKey: chavesFinanceiro.tudo }),
  });
}

/** Baixa um arquivo gerado na tela (CSV, JSON). */
export function baixarArquivo(nome: string, conteudo: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
