import { Router } from "express";
import * as c from "../controllers/email.controller.js";
import { authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.post("/broadcast", authorize("admin"), c.sendRoleBroadcast);
export default r;
