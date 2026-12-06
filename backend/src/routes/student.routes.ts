import { Router } from "express";
import * as c from "../controllers/student.controller.js";
import { studentPapers } from "../controllers/paper.controller.js";
import { authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.get("/", authorize("admin", "teacher"), c.listStudents);
r.post("/onboard", authorize("admin"), c.createStudentWithEnrollment);
r.get("/:id", c.getStudent);
r.patch("/:id", authorize("admin"), c.updateStudent);
r.delete("/:id", authorize("admin"), c.deleteStudent);
r.post("/:id/parents", authorize("admin"), c.linkParent);
r.delete("/:id/parents/:parentId", authorize("admin"), c.unlinkParent);
r.get("/:id/papers", studentPapers);
r.get("/:id/grades", c.studentGrades);
r.get("/:id/attendance", c.studentAttendance);
r.get("/:id/fees", c.studentFees);
export default r;
