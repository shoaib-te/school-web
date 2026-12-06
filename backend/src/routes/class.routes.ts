import { Router } from "express";
import * as c from "../controllers/class.controller.js";
import { authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.get("/", c.listClasses);
r.get("/:id", c.getClass);
r.get("/:id/students", authorize("admin", "teacher"), c.classStudents);
r.post("/", authorize("admin"), c.createClass);
r.patch("/:id", authorize("admin"), c.updateClass);
r.delete("/:id", authorize("admin"), c.deleteClass);
export default r;
