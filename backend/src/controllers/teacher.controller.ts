import { Request, Response } from "express";
import { z } from "zod";
import { db } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { getTeacher, paginate, stripUndefined, utcDateOnly, userSafe } from "../utils/helpers.js";

export const listTeachers = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip, take } = paginate(req);
  const [data, total] = await Promise.all([
    db.teacherAccount.findMany({ skip, take, include: { user: { select: userSafe } } }),
    db.teacherAccount.count(),
  ]);
  res.json({ data, meta: { page, limit, total } });
});

export const getTeacherById = asyncHandler(async (req: Request, res: Response) => {
  res.json(await db.teacherAccount.findUniqueOrThrow({
    where: { id: req.params.id! },
    include: { user: { select: userSafe }, classSubjects: { include: { schoolClass: true, subject: true } } },
  }));
});

export const updateTeacher = asyncHandler(async (req: Request, res: Response) => {
  const d = z.object({ employeeNumber: z.string().optional(), hireDate: z.coerce.date().optional() }).parse(req.body);
  const clean = stripUndefined({
    ...d,
    ...(d.hireDate !== undefined && { hireDate: utcDateOnly(d.hireDate) }),
  });
  res.json(await db.teacherAccount.update({ where: { id: req.params.id! }, data: clean }));
});

export const deleteTeacher = asyncHandler(async (req: Request, res: Response) => {
  await db.teacherAccount.delete({ where: { id: req.params.id! } });
  res.status(204).send();
});

export const myClasses = asyncHandler(async (req: Request, res: Response) => {
  const t = await getTeacher(req);
  res.json(await db.classSubject.findMany({
    where: { teacherId: t.id },
    include: { schoolClass: true, subject: true },
  }));
});
