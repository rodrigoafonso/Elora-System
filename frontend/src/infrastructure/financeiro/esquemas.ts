import { z } from 'zod';

const data = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}/)
  .transform((s) => s.slice(0, 10));
const pessoa = z.object({
  id: z.string(),
  nome: z.string(),
  telefone: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  tipo: z
    .enum(['PF', 'PJ'])
    .nullish()
    .transform((v) => v ?? undefined),
});
export const cobrancaSchema = z.object({
  id: z.string(),
  contratoId: z.string(),
  competencia: data,
  vencimento: data,
  itens: z.array(
    z.object({
      tipo: z.enum(['aluguel', 'condominio_ordinario', 'iptu', 'seguro_incendio', 'outros']),
      descricao: z.string(),
      valor: z.number(),
    }),
  ),
  taxaAdmPct: z.number(),
  intermediacao: z
    .number()
    .nullish()
    .transform((v) => v ?? undefined),
  diaRepasse: z
    .number()
    .nullish()
    .transform((v) => v ?? undefined),
  imovel: z.object({
    id: z.string(),
    codigo: z.string(),
    descricao: z.string(),
    bairro: z.string(),
    cidade: z.string(),
    residencial: z.boolean(),
  }),
  locatario: pessoa,
  locador: pessoa,
  recebimento: z
    .object({ em: data, total: z.number(), aluguel: z.number() })
    .nullish()
    .transform((v) => v ?? undefined),
  repasse: z
    .object({ em: data, valor: z.number() })
    .nullish()
    .transform((v) => v ?? undefined),
});
export const participacaoSchema = z.object({
  id: z.string(),
  contratoId: z.string(),
  imovelCodigo: z.string(),
  corretor: z.object({ id: z.string(), nome: z.string() }),
  competencia: data,
  aluguelRecebido: z.number(),
  taxaAdmPct: z.number(),
  receitaBruta: z.number(),
  custoDiretoPct: z.number(),
  receitaElegivel: z.number(),
  participacaoPct: z.number(),
  valor: z.number(),
  status: z.enum(['a_pagar', 'pago', 'retido', 'estorno']),
  motivoRetencao: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  pagoEm: data.nullish().transform((v) => v ?? undefined),
});
export const despesaSchema = z.object({
  id: z.string(),
  descricao: z.string(),
  categoria: z.enum(['sede', 'sistemas', 'contabilidade', 'marketing', 'pessoal', 'impostos', 'outros']),
  valor: z.number(),
  vencimento: data,
  recorrente: z.boolean(),
  pagas: z.record(z.string(), data),
});
