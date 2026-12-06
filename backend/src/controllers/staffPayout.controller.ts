import { Decimal } from "../utils/decimal.js";
import { Request, Response } from "express";
import { z } from "zod";
import { db } from "../config/prisma.js";
import { userSafe, paginate } from "../utils/helpers.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";

const createSchema = z.object({
  recipientUserId: z.string().uuid(),
  recipientRole: z.enum(["teacher", "parent"]),
  amount: z.coerce.number().finite().positive().max(9_999_999_999)
    .refine((value) => new Decimal(value).decimalPlaces() <= 2, "Amount may have at most two decimal places"),
  paymentMethod: z.enum(["cash", "bank_transfer", "cheque", "other"]),
  reference: z.string().trim().min(1).max(100),
  paidAt: z.coerce.date().optional(),
  note: z.string().trim().max(500).optional(),
});

export const listStaffPayouts = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip, take } = paginate(req);
  const filterSchema = z.object({
    recipientRole: z.enum(["teacher", "parent"]).optional(),
    recipientUserId: z.string().uuid().optional(),
  });
  const filters = filterSchema.parse(req.query);
  const where = {
    ...(filters.recipientRole && { recipientRole: filters.recipientRole }),
    ...(filters.recipientUserId && { recipientUserId: filters.recipientUserId }),
  };
  const [data, total] = await Promise.all([
    db.staffPayout.findMany({
      where,
      skip,
      take,
      orderBy: { paidAt: "desc" },
      include: { recipient: { select: userSafe }, createdBy: { select: userSafe } },
    }),
    db.staffPayout.count({ where }),
  ]);
  res.json({ data, meta: { page, limit, total } });
});

export const listPayoutRecipients = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip, take } = paginate(req);
  const query = z.object({
    recipientRole: z.enum(["teacher", "parent"]),
    q: z.string().trim().max(100).optional(),
  }).parse(req.query);
  const where: Record<string, any> = {
    role: query.recipientRole,
    ...(query.recipientRole === "teacher"
      ? { teacherAccount: { isNot: null } }
      : { parentAccount: { isNot: null } }),
    ...(query.q && {
      OR: [
        { fullName: { contains: query.q, mode: "insensitive" } },
        { email: { contains: query.q, mode: "insensitive" } },
      ],
    }),
  };
  const [data, total] = await Promise.all([
    db.user.findMany({
      where,
      skip,
      take,
      orderBy: { fullName: "asc" },
      select: userSafe,
    }),
    db.user.count({ where }),
  ]);
  res.json({ data, meta: { page, limit, total } });
});

export const getStaffPayout = asyncHandler(async (req: Request, res: Response) => {
  const payout = await db.staffPayout.findUniqueOrThrow({
    where: { id: req.params.id! },
    include: { recipient: { select: userSafe }, createdBy: { select: userSafe } },
  });
  res.json(payout);
});

/** Records an externally completed transfer; this endpoint does not initiate a payout. */
export const createStaffPayout = asyncHandler(async (req: Request, res: Response) => {
  const data = createSchema.parse(req.body);
  const recipient = await db.user.findFirst({
    where: { id: data.recipientUserId, role: data.recipientRole },
    select: {
      id: true,
      teacherAccount: { select: { id: true } },
      parentAccount: { select: { id: true } },
    },
  });
  if (!recipient) throw new HttpError(404, "Teacher or parent account was not found");
  if (data.recipientRole === "teacher" && !recipient.teacherAccount) {
    throw new HttpError(400, "Selected user does not have a teacher account");
  }
  if (data.recipientRole === "parent" && !recipient.parentAccount) {
    throw new HttpError(400, "Selected user does not have a parent account");
  }

  const payout = await db.staffPayout.create({
    data: {
      recipientUserId: data.recipientUserId,
      recipientRole: data.recipientRole,
      amount: new Decimal(data.amount).toFixed(2),
      paymentMethod: data.paymentMethod,
      reference: data.reference,
      ...(data.paidAt && { paidAt: data.paidAt }),
      ...(data.note && { note: data.note }),
      createdByUserId: req.user!.id,
    },
    include: { recipient: { select: userSafe }, createdBy: { select: userSafe } },
  });
  res.status(201).json(payout);
});
