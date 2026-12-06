import { Decimal } from "../utils/decimal.js";
import { Request, Response } from "express";
import { z } from "zod";
import { db } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";
import { assertStudentAccess, decimalString, getTeacher } from "../utils/helpers.js";

const gradeInput = z.object({
  enrollmentId: z.string().uuid(),
  pointsEarned: z.number().finite().min(0).max(99999999)
    .refine((value) => new Decimal(value).decimalPlaces() <= 2, "Score may have at most two decimal places"),
  feedback: z.string().max(2000).default(""),
});

export const listGrades = asyncHandler(async (req: Request, res: Response) => {
  const { assignmentId, enrollmentId, studentId } = req.query as Record<string, string | undefined>;
  if (studentId) await assertStudentAccess(req, studentId);
  else if (req.user!.role === "student" || req.user!.role === "parent") throw new HttpError(400, "studentId is required");
  const teacher = req.user!.role === "teacher" ? await getTeacher(req) : undefined;
  res.json(await db.grade.findMany({
    where: {
      ...(assignmentId && { assignmentId }),
      ...(enrollmentId && { enrollmentId }),
      ...(studentId && { enrollment: { studentId } }),
      ...(teacher && { assignment: { classSubject: { teacherId: teacher.id } } }),
    },
    include: { assignment: true, enrollment: { include: { student: { include: { user: { select: { fullName: true } } } } } } },
  }));
});

export const getGrade = asyncHandler(async (req: Request, res: Response) => {
  const g = await db.grade.findUniqueOrThrow({
    where: { id: req.params.id! },
    include: { assignment: { include: { classSubject: true } }, enrollment: true },
  });
  if (req.user!.role === "teacher") {
    const teacher = await getTeacher(req);
    if (g.assignment.classSubject.teacherId !== teacher.id) throw new HttpError(403, "Not your grade");
  }
  await assertStudentAccess(req, g.enrollment.studentId);
  res.json(g);
});

/** Create or update a single grade (upsert on assignment + enrollment) */
export const upsertGrade = asyncHandler(async (req: Request, res: Response) => {
  const d = gradeInput.extend({ assignmentId: z.string().uuid() }).parse(req.body);
  const teacher = await getTeacher(req);
  const assignment = await db.assignment.findUniqueOrThrow({ where: { id: d.assignmentId }, include: { classSubject: true } });
  if (assignment.classSubject.teacherId !== teacher.id) throw new HttpError(403, "Not your assignment");
  if (d.pointsEarned > Number(assignment.maxPoints)) throw new HttpError(400, `pointsEarned exceeds maxPoints (${assignment.maxPoints})`);
  const enrollment = await db.enrollment.findUniqueOrThrow({ where: { id: d.enrollmentId } });
  if (enrollment.classId !== assignment.classSubject.classId) {
    throw new HttpError(400, "The student is not enrolled in this assignment's class");
  }

  const grade = await db.grade.upsert({
    where: { assignmentId_enrollmentId: { assignmentId: d.assignmentId, enrollmentId: d.enrollmentId } },
    update: { pointsEarned: decimalString(d.pointsEarned), feedback: d.feedback, gradedByTeacherId: teacher.id, gradedAt: new Date() },
    create: { ...d, pointsEarned: decimalString(d.pointsEarned), gradedByTeacherId: teacher.id },
  });
  res.status(201).json(grade);
});

/** Grade a whole assignment at once */
export const bulkGrade = asyncHandler(async (req: Request, res: Response) => {
  const d = z.object({ assignmentId: z.string().uuid(), grades: z.array(gradeInput).min(1) }).parse(req.body);
  const teacher = await getTeacher(req);
  const assignment = await db.assignment.findUniqueOrThrow({ where: { id: d.assignmentId }, include: { classSubject: true } });
  if (assignment.classSubject.teacherId !== teacher.id) throw new HttpError(403, "Not your assignment");
  if (d.grades.some((g) => g.pointsEarned > Number(assignment.maxPoints))) throw new HttpError(400, "A grade exceeds maxPoints");
  const enrollmentIds = d.grades.map((grade) => grade.enrollmentId);
  if (new Set(enrollmentIds).size !== enrollmentIds.length) {
    throw new HttpError(400, "Each student may appear only once in a grading request");
  }
  const enrollments = await db.enrollment.findMany({
    where: { id: { in: enrollmentIds }, classId: assignment.classSubject.classId },
    select: { id: true },
  });
  if (enrollments.length !== enrollmentIds.length) {
    throw new HttpError(400, "Every student must be enrolled in this assignment's class");
  }

  const grades = await db.$transaction(async (tx) => {
    const records = [];
    for (const g of d.grades) records.push(await tx.grade.upsert({
      where: { assignmentId_enrollmentId: { assignmentId: d.assignmentId, enrollmentId: g.enrollmentId } },
      update: { pointsEarned: decimalString(g.pointsEarned), feedback: g.feedback, gradedByTeacherId: teacher.id, gradedAt: new Date() },
      create: { ...g, pointsEarned: decimalString(g.pointsEarned), assignmentId: d.assignmentId, gradedByTeacherId: teacher.id },
    }));
    return records;
  });
  res.status(201).json(grades);
});

export const deleteGrade = asyncHandler(async (req: Request, res: Response) => {
  const grade = await db.grade.findUniqueOrThrow({
    where: { id: req.params.id! },
    include: { assignment: { include: { classSubject: true } } },
  });
  if (req.user!.role === "teacher") {
    const teacher = await getTeacher(req);
    if (grade.assignment.classSubject.teacherId !== teacher.id) {
      throw new HttpError(403, "Not your grade");
    }
  }
  await db.grade.delete({ where: { id: req.params.id! } });
  res.status(204).send();
});
