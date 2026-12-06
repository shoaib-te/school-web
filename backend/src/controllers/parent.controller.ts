import { Request, Response } from "express";
import { z } from "zod";
import { db } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { getParent, paginate, stripUndefined, userSafe } from "../utils/helpers.js";

export const listParents = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip, take } = paginate(req);
  const [data, total] = await Promise.all([
    db.parentAccount.findMany({ skip, take, include: { user: { select: userSafe } } }),
    db.parentAccount.count(),
  ]);
  res.json({ data, meta: { page, limit, total } });
});

export const getParentById = asyncHandler(async (req: Request, res: Response) => {
  res.json(await db.parentAccount.findUniqueOrThrow({
    where: { id: req.params.id! },
    include: { user: { select: userSafe }, students: { include: { student: { include: { user: { select: userSafe } } } } } },
  }));
});

export const updateParent = asyncHandler(async (req: Request, res: Response) => {
  const d = z.object({ phone: z.string().optional() }).parse(req.body);
  const clean = stripUndefined(d);
  res.json(await db.parentAccount.update({ where: { id: req.params.id! }, data: clean }));
});

export const deleteParent = asyncHandler(async (req: Request, res: Response) => {
  await db.parentAccount.delete({ where: { id: req.params.id! } });
  res.status(204).send();
});

export const myChildren = asyncHandler(async (req: Request, res: Response) => {
  const p = await getParent(req);
  res.json(await db.studentParent.findMany({
    where: { parentId: p.id },
    include: { student: { include: { user: { select: userSafe }, enrollments: { include: { schoolClass: true } } } } },
  }));
});
