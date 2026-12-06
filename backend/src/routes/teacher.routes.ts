import { Router } from "express";
import * as c from "../controllers/teacher.controller.js";
import { authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.get("/me/classes", authorize("teacher"), c.myClasses);
r.get("/", authorize("admin", "teacher"), c.listTeachers);
r.get("/:id", authorize("admin", "teacher", "parent"), c.getTeacherById);
r.patch("/:id", authorize("admin"), c.updateTeacher);
r.delete("/:id", authorize("admin"), c.deleteTeacher);
export default r;
