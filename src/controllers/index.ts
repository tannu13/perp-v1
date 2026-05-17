import type { TEngine } from "../services/exchange-engine";
import authController from "./auth-controller";

export const createControllers = (engine: TEngine) => {
  const auth = authController(engine);
  return {
    signup: auth.signup,
    signin: auth.signin,
  };
};

export type TController = ReturnType<typeof createControllers>;
