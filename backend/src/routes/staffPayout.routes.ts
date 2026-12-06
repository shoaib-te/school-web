import { Router } from "express";
import * as c from "../controllers/staffPayout.controller.js";
import { authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.use(authorize("admin"));
r.get("/", c.listStaffPayouts);
r.get("/recipients", c.listPayoutRecipients);
r.get("/:id", c.getStaffPayout);
r.post("/", c.createStaffPayout);
export default r;
