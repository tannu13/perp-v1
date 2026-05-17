import z from "zod";
export const UserSchema = z.object({
  username: z.string(),
  password: z.string(),
});
export type TUserSchema = z.infer<typeof UserSchema>;
