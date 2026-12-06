import { Request, Response } from "express";
import { z } from "zod";
import { userRoles } from "../types/auth.js";
import { db } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";

const broadcastSchema = z.object({
  roles: z.array(z.enum(userRoles)).min(1).max(4)
    .refine((roles) => new Set(roles).size === roles.length, "Each role can only be selected once"),
  subject: z.string().trim().min(1).max(200),
  message: z.string().trim().min(1).max(10_000),
});

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]!);

export const sendRoleBroadcast = asyncHandler(async (req: Request, res: Response) => {
  const { roles, subject, message } = broadcastSchema.parse(req.body);
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) {
    throw new HttpError(503, "Email delivery is not configured. Contact the school administrator.");
  }

  const recipients = await db.user.findMany({
    where: { role: { in: roles } },
    select: { email: true },
    orderBy: { email: "asc" },
  });
  if (recipients.length === 0) {
    res.json({ sent: 0, failed: 0, recipientCount: 0 });
    return;
  }

  const htmlMessage = escapeHtml(message).replace(/\r\n|\r|\n/g, "<br>");
  let sent = 0;
  for (let offset = 0; offset < recipients.length; offset += 100) {
    const batch = recipients.slice(offset, offset + 100);
    let delivery: globalThis.Response;
    try {
      delivery = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(batch.map(({ email }) => ({
          from,
          to: [email],
          subject,
          text: message,
          html: `<p>${htmlMessage}</p>`,
        }))),
      });
    } catch {
      throw new HttpError(
        502,
        sent > 0
          ? `Email delivery stopped after ${sent} messages. Some recipients may not have received the email; try again for the remaining accounts.`
          : "Unable to connect to the email service. Please try again later.",
      );
    }

    if (!delivery.ok) {
      throw new HttpError(
        502,
        sent > 0
          ? `Email delivery stopped after ${sent} messages. Some recipients may not have received the email; try again for the remaining accounts.`
          : "The email service rejected the message. Check the Resend sender configuration and try again.",
      );
    }
    sent += batch.length;
  }

  res.json({ sent, failed: 0, recipientCount: recipients.length });
});
