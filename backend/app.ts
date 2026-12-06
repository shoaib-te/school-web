import "dotenv/config";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import apiRouter from "./src/routes/index.js";
import { errorHandler, notFound } from "./src/middleware/errorHandler.js";
import authRouter from "./src/routes/auth.routes.js";
import feeRouter from "./src/routes/fee.routes.js";
import paymentRouter from "./src/routes/payment.routes.js";
import { authenticate } from "./src/middleware/auth.middleware.js";

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use("/api/auth", authRouter);
app.use("/api/fees", authenticate, feeRouter);
app.use("/api/payments", paymentRouter);
app.use("/api", apiRouter);

app.get("/", (_req, res) => {
  res.status(200).json({ message: "Little Oak School API is running." });
});

app.use(notFound);
app.use(errorHandler);

export default app;
