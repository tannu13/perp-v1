import type { Request, Response } from "express";
import type { TEngine } from "../services/exchange-engine";
import type { TUserSchema } from "../types/auth-schema";

const authController = (engine: TEngine) => {
  const signup = async (req: Request, res: Response) => {
    const { username, password } = req.body as TUserSchema;

    const { user, token } = await engine.registerUser(username, password);

    return res.status(200).json({
      token,
      userId: user.userId,
      username,
    });
  };

  const signin = async (req: Request, res: Response) => {
    const { username, password } = req.body as TUserSchema;

    const { user, token } = await engine.loginUser(username, password);

    return res.status(200).json({
      token: token,
      userId: user.userId,
      username,
    });
  };

  return {
    signup,
    signin,
  };
};

export default authController;
export { authController };
