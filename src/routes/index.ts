import { Router } from "express";
import type { TController } from "../controllers";
import createAuthRoutes from "./auth-routes";
import createEngineRoutes from "./engine-routes";

export const createRoutes = (controllers: TController) => {
  const auth = createAuthRoutes(controllers);
  const engine = createEngineRoutes(controllers);
  return {
    auth,
    engine,
  };
};
