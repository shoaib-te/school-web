import { Request, Response } from "express";
import { z } from "zod";
import { db } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { paginate, stripUndefined, userSafe } from "../utils/helpers.js";

const schema = z.object({ name: z.string().min(1), gradeLevel: z.string().min(1), academicYear: z.string().min(1) });

export const listClasses = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip, take } = paginate(req);
  const where = {
    ...(req.query.academicYear && { academicYear: String(req.query.academicYear) }),
    ...(req.query.gradeLevel && { gradeLevel: String(req.query.gradeLevel) }),
  };
  const [data, total] = await Promise.all([
    db.class.findMany({ where, skip, take, orderBy: { name: "asc" }, include: { _count: { select: { enrollments: true } } } }),
    db.class.count({ where }),
  ]);
  res.json({ data, meta: { page, limit, total } });
});

export const getClass = asyncHandler(async (req: Request, res: Response) => {
  res.json(await db.class.findUniqueOrThrow({
    where: { id: req.params.id! },
    include: { classSubjects: { include: { subject: true, teacher: { include: { user: { select: userSafe } } } } } },
  }));
});

export const createClass = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await db.class.create({ data: schema.parse(req.body) }));
});

export const updateClass = asyncHandler(async (req: Request, res: Response) => {
  const d = schema.partial().parse(req.body);
  const clean = stripUndefined(d);
  res.json(await db.class.update({ where: { id: req.params.id! }, data: clean }));
});

export const deleteClass = asyncHandler(async (req: Request, res: Response) => {
  await db.class.delete({ where: { id: req.params.id! } });
  res.status(204).send();
});

export const classStudents = asyncHandler(async (req: Request, res: Response) => {
  res.json(await db.enrollment.findMany({
    where: { classId: req.params.id!, status: String(req.query.status || "active") },
    include: { student: { include: { user: { select: userSafe } } } },
  }));
});
