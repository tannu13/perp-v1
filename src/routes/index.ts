import { Router } from "express";
import type { TController } from "../controllers";
import createAuthRoutes from "./auth-routes";

export const createRoutes = (controllers: TController) => {
  const auth = createAuthRoutes(controllers);
  return {
    auth,
  };
};
