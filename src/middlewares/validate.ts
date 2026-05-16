import type { NextFunction, Request, Response } from "express";
import z, { type ZodType, ZodError } from "zod";

export const validate = (
  target: "body" | "params" | "query",
  schema: ZodType,
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsedData = schema.parse(req[target]);
      req[target] = parsedData;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          error: `Invalid ${target}`,
          details: error.issues.map((err) => ({
            field: err.path.join("."),
            message: err.message,
          })),
        });
      }
      next(error);
    }
  };
};
