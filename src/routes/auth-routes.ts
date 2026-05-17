import { Router } from "express";
import { validate } from "../middlewares/validate";
import type { TController } from "../controllers";
import { UserSchema } from "../types/auth-schema";

const createAuthRoutes = (controller: TController) => {
  const authRouter = Router();

  authRouter.post("/signup", validate("body", UserSchema), controller.signup);
  authRouter.post("/signin", validate("body", UserSchema), controller.signin);

  return {
    authRouter,
  };
};

export default createAuthRoutes;
export { createAuthRoutes };
