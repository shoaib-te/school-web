import { Router } from "express";
import * as c from "../controllers/assignment.controller.js";
import { authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.get("/", c.listAssignments);
r.get("/:id/roster", authorize("admin", "teacher"), c.getAssignmentRoster);
r.get("/:id", c.getAssignment);
r.post("/", authorize("teacher"), c.createAssignment);
r.patch("/:id", authorize("teacher"), c.updateAssignment);
r.delete("/:id", authorize("admin", "teacher"), c.deleteAssignment);
export default r;
