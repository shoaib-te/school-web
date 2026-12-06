import { Router } from "express";
import * as c from "../controllers/parent.controller.js";
import { authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.get("/me/children", authorize("parent"), c.myChildren);
r.get("/", authorize("admin", "teacher"), c.listParents);
r.get("/:id", authorize("admin", "teacher"), c.getParentById);
r.patch("/:id", authorize("admin"), c.updateParent);
r.delete("/:id", authorize("admin"), c.deleteParent);
export default r;
