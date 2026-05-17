import z from "zod";

export const OnrampSchema = z.object({
  amount: z.coerce.number().min(1),
});
export type TOnrampSchema = z.infer<typeof OnrampSchema>;
