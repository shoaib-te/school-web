import type { NextFunction, Request, Response } from "express";
import { MongoServerError } from "mongodb";
import { ZodError } from "zod";
import { HttpError } from "../utils/httpError.js";

export const notFound = (_req: Request, res: Response) =>
  res.status(404).json({ message: "Route not found" });

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  if (err instanceof ZodError) {
    return res.status(400).json({ message: "Validation failed", errors: err.flatten() });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message, details: err.details });
  }
  if (err instanceof MongoServerError && err.code === 11000) {
    const fields = Object.keys(err.keyPattern ?? {});
    return res.status(409).json({ message: "Duplicate value", fields });
  }
  if (
    err instanceof Error &&
    (err.name === "MongoServerSelectionError" || err.name === "MongoNetworkError")
  ) {
    console.error("Database connection unavailable:", err.message);
    return res.status(503).json({
      message: "The school database is temporarily unavailable. Please try again shortly.",
    });
  }
  console.error(err);
  return res.status(500).json({ message: "Internal server error" });
};
