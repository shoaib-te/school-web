import { Request, Response } from "express";
import { z } from "zod";
import { db } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { stripUndefined, utcDateOnly } from "../utils/helpers.js";

const include = { student: { include: { user: { select: { id: true, fullName: true, email: true } } } }, schoolClass: true };

export const listEnrollments = asyncHandler(async (req: Request, res: Response) => {
  const { classId, studentId, status } = req.query as Record<string, string | undefined>;
  res.json(await db.enrollment.findMany({
    where: { ...(classId && { classId }), ...(studentId && { studentId }), ...(status && { status }) },
    include,
  }));
});
export const getEnrollment = asyncHandler(async (req: Request, res: Response) => {
  res.json(await db.enrollment.findUniqueOrThrow({ where: { id: req.params.id! }, include }));
});
export const createEnrollment = asyncHandler(async (req: Request, res: Response) => {
  const d = z.object({ studentId: z.string().uuid(), classId: z.string().uuid(), status: z.string().optional() }).parse(req.body);
  const clean = stripUndefined(d);
  res.status(201).json(await db.enrollment.create({
    data: { ...clean, enrolledAt: utcDateOnly(new Date()) },
    include,
  }));
});
export const bulkEnroll = asyncHandler(async (req: Request, res: Response) => {
  const d = z.object({ classId: z.string().uuid(), studentIds: z.array(z.string().uuid()).min(1) }).parse(req.body);
  const studentIds = [...new Set(d.studentIds)];
  const existing = await db.enrollment.findMany({
    where: { classId: d.classId, studentId: { in: studentIds } },
    select: { studentId: true },
  });
  const existingIds = new Set(existing.map((enrollment) => enrollment.studentId));
  const missingIds = studentIds.filter((studentId) => !existingIds.has(studentId));
  if (missingIds.length > 0) {
    await db.enrollment.createMany({
      data: missingIds.map((studentId) => ({
        studentId,
        classId: d.classId,
        enrolledAt: utcDateOnly(new Date()),
      })),
    });
  }
  res.status(201).json({ created: missingIds.length });
});
export const updateEnrollment = asyncHandler(async (req: Request, res: Response) => {
  const d = z.object({ classId: z.string().uuid().optional(), status: z.string().optional() }).parse(req.body);
  const clean = stripUndefined(d);
  res.json(await db.enrollment.update({ where: { id: req.params.id! }, data: clean, include }));
});
export const deleteEnrollment = asyncHandler(async (req: Request, res: Response) => {
  await db.enrollment.delete({ where: { id: req.params.id! } });
  res.status(204).send();
});
