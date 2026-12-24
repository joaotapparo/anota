import { z } from "zod";
import { IsoSchema, Uuidv7Schema } from "./schemas";

const TituloItemSchema = z.string().trim().min(1, { message: "é obrigatório" }).max(200, { message: "deve ter no máximo 200 caracteres" });
const QuantidadeSchema = z.string().trim().max(40, { message: "deve ter no máximo 40 caracteres" });

export const ItemCompraSchema = z.strictObject({
  id: Uuidv7Schema,
  title: TituloItemSchema,
  quantity: QuantidadeSchema,
  checked_at: IsoSchema.nullable(),
  closed_at: IsoSchema.nullable(),
  created_at: IsoSchema,
  updated_at: IsoSchema,
  deleted_at: IsoSchema.nullable(),
});
export type ItemCompra = z.infer<typeof ItemCompraSchema>;

export const ItemCompraCriacaoSchema = z.strictObject({ id: Uuidv7Schema, title: TituloItemSchema, quantity: QuantidadeSchema.default("") });

export const ItemCompraPatchSchema = z
  .strictObject({ title: TituloItemSchema.optional(), quantity: QuantidadeSchema.optional(), checked: z.boolean().optional(), closed: z.boolean().optional() })
  .refine((i) => Object.keys(i).length > 0, { message: "deve ter pelo menos um campo" });

export interface ItemDigitado {
  title: string;
  quantity: string;
}

const UNIDADE = "(?:kg|g|l|ml|un|cx|pct|dz)";
const QUANTIDADE_ANTES = new RegExp(`^(\\d+(?:[.,]\\d+)?\\s*${UNIDADE}?|\\d+x)\\s+(?:de\\s+)?(.+)$`, "i");

export function lerItens(texto: string): ItemDigitado[] {
  return texto
    .split(/[\n;]|,(?!\d)|\s+e\s+(?=\d)/)
    .map((parte) => parte.trim())
    .filter((parte) => parte !== "")
    .map((parte) => {
      const m = QUANTIDADE_ANTES.exec(parte);
      return m === null ? { title: parte.slice(0, 200), quantity: "" } : { title: (m[2] ?? "").slice(0, 200), quantity: (m[1] ?? "").replace(/\s+/g, " ").slice(0, 40) };
    });
}
