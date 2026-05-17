import z from "zod";

export const OnrampSchema = z.object({
  amount: z.coerce.number().min(1),
});
export type TOnrampSchema = z.infer<typeof OnrampSchema>;

export const CreateOrderSchema = z.object({
  price: z.coerce.number().positive(),
  qty: z.coerce.number().positive(),
  equity: z.coerce.number().positive(),
  type: z.enum(["LONG", "SHORT"]),
  market: z.string().trim().min(1),
  orderType: z.enum(["market", "limit"]),
});
export type TCreateOrderSchema = z.infer<typeof CreateOrderSchema>;
