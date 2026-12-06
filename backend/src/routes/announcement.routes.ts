import { Router } from "express";
import * as c from "../controllers/announcement.controller.js";
import { authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.get("/", c.listAnnouncements);
r.get("/:id", c.getAnnouncement);
r.post("/", authorize("admin", "teacher"), c.createAnnouncement);
r.patch("/:id", authorize("admin", "teacher"), c.updateAnnouncement);
r.delete("/:id", authorize("admin", "teacher"), c.deleteAnnouncement);
export default r;
