import { Router } from "express";
import * as c from "../controllers/subject.controller.js";
import { authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.get("/", c.listSubjects);
r.get("/:id", c.getSubject);
r.post("/", authorize("admin"), c.createSubject);
r.patch("/:id", authorize("admin"), c.updateSubject);
r.delete("/:id", authorize("admin"), c.deleteSubject);
export default r;
