import { Router } from "express";
import * as c from "../controllers/grade.controller.js";
import { authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.get("/", c.listGrades);
r.get("/:id", c.getGrade);
r.post("/bulk", authorize("teacher"), c.bulkGrade);
r.post("/", authorize("teacher"), c.upsertGrade);
r.delete("/:id", authorize("admin", "teacher"), c.deleteGrade);
export default r;
