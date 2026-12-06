import { Router } from "express";
import * as payments from "../controllers/payment.controller.js";
import { authenticate, authorize } from "../middleware/auth.middleware.js";

const router = Router();

router.post("/callback/:provider", payments.handleGatewayCallback);
router.use(authenticate);
router.post("/checkout", payments.createGatewayCheckout);
router.get("/checkout/:id", payments.getGatewayCheckout);
router.get("/", payments.listPayments);
router.get("/:id", payments.getPayment);
router.post("/", authorize("admin"), payments.createPayment);
router.post("/:id/allocations", authorize("admin"), payments.allocatePayment);
router.delete("/:id", authorize("admin"), payments.deletePayment);

export default router;
