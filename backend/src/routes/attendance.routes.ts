import { Router } from "express";
import * as c from "../controllers/attendance.controller.js";
import { authorize } from "../middleware/auth.middleware.js";
import * as biometric from "../controllers/biometricAttendance.controller.js";

const r = Router();
r.get("/biometric/status", authorize("student", "teacher"), biometric.biometricStatus);
r.post("/biometric/register/options", authorize("student", "teacher"), biometric.registrationOptions);
r.post("/biometric/register/verify", authorize("student", "teacher"), biometric.verifyRegistration);
r.post("/biometric/check-in/options", authorize("student", "teacher"), biometric.checkInOptions);
r.post("/biometric/check-in/verify", authorize("student", "teacher"), biometric.verifyCheckIn);
r.use(authorize("admin", "teacher"));
r.get("/", c.listAttendance);
r.post("/", authorize("teacher"), c.markAttendance);
r.patch("/:id", authorize("teacher"), c.updateAttendance);
r.delete("/:id", authorize("admin"), c.deleteAttendance);
export default r;
