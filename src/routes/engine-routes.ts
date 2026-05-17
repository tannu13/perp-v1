import { Router } from "express";
import { validate } from "../middlewares/validate";
import type { TController } from "../controllers";
import { UserSchema } from "../types/auth-schema";
import { OnrampSchema } from "../types/engine-schema";
import { requireAuth } from "../middlewares/requireAuth";

const createEngineRoutes = (controller: TController) => {
  const engineRouter = Router();

  engineRouter.post(
    "/onramp",
    requireAuth,
    validate("body", OnrampSchema),
    controller.onramp,
  );

  return {
    engineRouter,
  };
};

export default createEngineRoutes;
export { createEngineRoutes };
