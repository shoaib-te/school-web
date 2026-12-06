import { Router } from "express";
import * as c from "../controllers/conversation.controller.js";
import { authorize } from "../middleware/auth.middleware.js";

const r = Router();
r.get("/contacts", c.listContacts);
r.get("/", c.listConversations);
r.post("/", c.createConversation);
r.get("/:id/messages", c.getMessages);
r.post("/:id/messages", c.sendMessage);
r.patch("/:id/read", c.markRead);
r.delete("/:id", authorize("admin"), c.deleteConversation);
export default r;
