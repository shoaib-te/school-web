import { Router } from "express";
import * as c from "../controllers/enrollment.controller.js";
import { authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.use(authorize("admin", "teacher"));
r.get("/", c.listEnrollments);
r.get("/:id", c.getEnrollment);
r.post("/bulk", authorize("admin"), c.bulkEnroll);
r.post("/", authorize("admin"), c.createEnrollment);
r.patch("/:id", authorize("admin"), c.updateEnrollment);
r.delete("/:id", authorize("admin"), c.deleteEnrollment);
export default r;
