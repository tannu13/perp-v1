import type { Request, Response } from "express";
import type { TEngine } from "../services/exchange-engine";
import type { TOnrampSchema } from "../types/engine-schema";

const engineController = (engine: TEngine) => {
  const onramp = async (req: Request, res: Response) => {
    const userId = req.userId as number;
    const { amount } = req.body as TOnrampSchema;
    const newBalance = engine.onramp(userId, amount);

    return res.status(200).json({
      userId,
      amount: newBalance,
    });
  };

  return {
    onramp,
  };
};

export default engineController;
export { engineController };
