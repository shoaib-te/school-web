import { Router } from "express";
import * as c from "../controllers/paper.controller.js";
import { authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.get("/", c.listPapers);
r.get("/:id/roster", authorize("admin", "teacher"), c.getPaperRoster);
r.post("/", authorize("admin", "teacher"), c.createPaper);
r.put("/:id/marks", authorize("admin", "teacher"), c.savePaperMarks);
export default r;
