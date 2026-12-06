import { Router } from "express";
import * as c from "../controllers/classSubject.controller.js";
import { authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.get("/", c.listClassSubjects);
r.get("/:id", c.getClassSubject);
r.post("/", authorize("admin"), c.createClassSubject);
r.patch("/:id", authorize("admin"), c.updateClassSubject);
r.delete("/:id", authorize("admin"), c.deleteClassSubject);
export default r;
