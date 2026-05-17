import type { Request, Response } from "express";
import type { TEngine } from "../services/exchange-engine";
import type { TCreateOrderSchema, TOnrampSchema } from "../types/engine-schema";

const engineController = (engine: TEngine) => {
  const onramp = (req: Request, res: Response) => {
    const userId = req.userId as number;
    const { amount } = req.body as TOnrampSchema;
    const newBalance = engine.onramp(userId, amount);

    return res.status(200).json({
      userId,
      amount: newBalance,
    });
  };

  const createOrder = (req: Request, res: Response) => {
    const userId = req.userId as number;
    const { price, qty, equity, type, market, orderType } =
      req.body as TCreateOrderSchema;
    console.log({ price, qty, equity, type, market, orderType });
    engine.placeOrder(userId, { price, qty, equity, type, market, orderType });

    return res.status(201).json({ price, qty, equity, type, market });
  };

  return {
    onramp,
    createOrder,
  };
};

export default engineController;
export { engineController };
