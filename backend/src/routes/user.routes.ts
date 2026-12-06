import { Router } from "express";
import * as c from "../controllers/user.controller.js";
import { authorize } from "../middleware/auth.middleware.js";

const route = Router();
route.use(authorize("admin"));
route.get("/", c.listUsers);
route.get("/:id", c.getUser);
route.patch("/:id", c.updateUser);
route.delete("/:id", c.deleteUser);
export default route;
