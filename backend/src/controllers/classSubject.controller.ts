import { Request, Response } from "express";
import { z } from "zod";
import { db } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { stripUndefined } from "../utils/helpers.js";

const schema = z.object({ classId: z.string().uuid(), subjectId: z.string().uuid(), teacherId: z.string().uuid() });
const include = { schoolClass: true, subject: true, teacher: { include: { user: { select: { id: true, fullName: true, email: true } } } } };

export const listClassSubjects = asyncHandler(async (req: Request, res: Response) => {
  const { classId, subjectId, teacherId } = req.query as Record<string, string | undefined>;
  res.json(await db.classSubject.findMany({
    where: { ...(classId && { classId }), ...(subjectId && { subjectId }), ...(teacherId && { teacherId }) },
    include,
  }));
});
export const getClassSubject = asyncHandler(async (req: Request, res: Response) => {
  res.json(await db.classSubject.findUniqueOrThrow({ where: { id: req.params.id! }, include }));
});
export const createClassSubject = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await db.classSubject.create({ data: schema.parse(req.body), include }));
});
export const updateClassSubject = asyncHandler(async (req: Request, res: Response) => {
  const d = schema.partial().parse(req.body);
  const clean = stripUndefined(d);
  res.json(await db.classSubject.update({ where: { id: req.params.id! }, data: clean, include }));
});
export const deleteClassSubject = asyncHandler(async (req: Request, res: Response) => {
  await db.classSubject.delete({ where: { id: req.params.id! } });
  res.status(204).send();
});
