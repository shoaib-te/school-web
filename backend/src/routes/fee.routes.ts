import { Router } from "express";
import * as fees from "../controllers/fee.controller.js";
import * as feeTypes from "../controllers/feeType.controller.js";
import { authorize } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/types", authorize("admin"), feeTypes.listFeeTypes);
router.post("/types", authorize("admin"), feeTypes.createFeeType);
router.patch("/types/:id", authorize("admin"), feeTypes.updateFeeType);
router.delete("/types/:id", authorize("admin"), feeTypes.deleteFeeType);
router.get("/students/:id", fees.getStudentFees);
router.get("/dashboard-summary", authorize("admin"), fees.getDashboardSummary);
router.get("/assessments", fees.listAssessments);
router.get("/assessments/:id", fees.getAssessment);
router.post("/assessments/class", authorize("admin"), fees.createClassAssessments);
router.post("/assessments", authorize("admin"), fees.createAssessment);
router.patch("/assessments/:id", authorize("admin"), fees.updateAssessment);
router.delete("/assessments/:id", authorize("admin"), fees.deleteAssessment);

export default router;
