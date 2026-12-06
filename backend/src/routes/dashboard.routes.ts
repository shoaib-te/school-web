import { Router } from "express";
import { getDashboard } from "../controllers/dashboard.controller.js";

const r = Router();
r.get("/", getDashboard);
export default r;
