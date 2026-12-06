import { Router } from "express";
import * as c from "../controllers/auth.controller.js";
import { authenticate, authorize } from "../middleware/auth.middleware.js";

const router = Router();
router.post("/login", c.login);
router.post("/forgot-password", c.forgotPassword);
router.post("/reset-password", c.resetPassword);
router.post("/register", authenticate, authorize("admin"), c.register);
router.get("/me", authenticate, c.me);
router.patch("/profile-image", authenticate, c.updateProfileImage);
router.post("/change-password", authenticate, c.changePassword);

export default router;
