import jwt from "jsonwebtoken";
import env from "./env";

type TPayload = {
  userId: number;
  username: string;
};
export const createToken = (payload: TPayload) => {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: "7d" });
};

export const getUserPayload = (token: string) => {
  return jwt.verify(token, env.JWT_SECRET) as TPayload;
};
