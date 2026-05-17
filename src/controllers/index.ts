import type { TEngine } from "../services/exchange-engine";
import authController from "./auth-controller";
import engineController from "./engine-controller";

export const createControllers = (engine: TEngine) => {
  const authC = authController(engine);
  const engineC = engineController(engine);
  return {
    signup: authC.signup,
    signin: authC.signin,
    onramp: engineC.onramp,
    createOrder: engineC.createOrder,
  };
};

export type TController = ReturnType<typeof createControllers>;
