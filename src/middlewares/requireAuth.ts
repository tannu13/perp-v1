import type { NextFunction, Request, Response } from "express";
import { getUserPayload } from "../utils/auth";

export const requireAuth = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const authHeader = req.headers["authorization"];
  if (typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      message: "Auth token required",
    });
    return;
  }
  const token = authHeader.slice(7);

  try {
    const userPayload = getUserPayload(token);
    req.userId = Number(userPayload.userId);
    next();
  } catch {
    res.status(400).json({ message: "Invalid auth token" });
  }
};
