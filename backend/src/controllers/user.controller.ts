import { Request, Response } from "express";
import bcrypt from "bcrypt";
import { z } from "zod";
import { db } from "../config/prisma.js";
import { userRoles, type UserRole } from "../types/auth.js";
import { deleteUserAccount } from "../services/account-deletion.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { paginate, stripUndefined, userSafe } from "../utils/helpers.js";
import { HttpError } from "../utils/httpError.js";

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip, take } = paginate(req);
  const role = req.query.role as UserRole | undefined;
  const q = req.query.q as string | undefined;
  const where = {
    ...(role && { role }),
    ...(q && {
      OR: [
        { email: { contains: q, mode: "insensitive" as const } },
        { fullName: { contains: q, mode: "insensitive" as const } },
      ],
    }),
  };
  const [data, total] = await Promise.all([
    db.user.findMany({
      where,
      skip,
      take,
      select: userSafe,
      orderBy: { createdAt: "desc" },
    }),
    db.user.count({ where }),
  ]);
  res.json({ data, meta: { page, limit, total } });
});

export const getUser = asyncHandler(async (req: Request, res: Response) => {
  res.json(
    await db.user.findUniqueOrThrow({
      where: { id: req.params.id! },
      select: {
        ...userSafe,
        studentAccount: true,
        teacherAccount: true,
        parentAccount: true,
      },
    }),
  );
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const d = z
    .object({
      email: z.string().email().optional(),
      fullName: z.string().optional(),
      role: z.enum(userRoles).optional(),
      password: z.string().min(8).optional(),
    })
    .parse(req.body);
  const { password, ...rest } = d;
  const data = stripUndefined({
    ...rest,
    ...(password ? {
      passwordHash: await bcrypt.hash(password, 10),
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
    } : {}),
  });
  res.json(
    await db.user.update({
      where: { id: req.params.id! },
      data,
      select: userSafe,
    }),
  );
});

export const deleteUser = asyncHandler(async (req: Request, res: Response) => {
  if (req.params.id === req.user!.id) {
    throw new HttpError(400, "You cannot delete your own account");
  }
  await deleteUserAccount(req.params.id!);
  res.status(204).send();
});
