import { Decimal } from "../utils/decimal.js";
import { Request, Response } from "express";
import { z } from "zod";
import { db } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";
import { assertStudentAccess, decimalString, getTeacher, utcDateOnly } from "../utils/helpers.js";

const paperInclude = {
  classSubject: { include: { schoolClass: true, subject: true } },
  createdBy: { include: { user: { select: { id: true, fullName: true } } } },
  createdByAdmin: { select: { id: true, fullName: true } },
} as const;

const resultMarkInput = z.object({
  enrollmentId: z.string().uuid(),
  marksObtained: z.number().finite().min(0).max(99999999)
    .refine((value) => new Decimal(value).decimalPlaces() <= 2, "Marks may have at most two decimal places"),
  feedback: z.string().max(2000).default(""),
});

const getStudentPaperResults = async (studentId: string, teacherId?: string) => {
  const enrollments = await db.enrollment.findMany({
    where: { studentId, status: "active" },
    select: { id: true, classId: true },
  });
  if (!enrollments.length) return { data: [], summary: { marksObtained: 0, totalMarks: 0, percentage: null, papersMarked: 0 } };

  const enrollmentIds = enrollments.map(({ id }) => id);
  const papers = await db.paper.findMany({
    where: {
      classSubject: {
        classId: { in: enrollments.map(({ classId }) => classId) },
        ...(teacherId && { teacherId }),
      },
    },
    include: {
      ...paperInclude,
      marks: { where: { enrollmentId: { in: enrollmentIds } } },
    },
    orderBy: { examDate: "desc" },
  });
  const data: Array<Record<string, any> & { mark: Record<string, any> | null }> =
    papers.map((paper) => ({ ...paper, mark: paper.marks[0] ?? null }));
  const graded = data.filter(({ mark }) => mark !== null);
  const marksObtained = Number(graded.reduce(
    (total, { mark }) => total.plus(mark!.marksObtained),
    new Decimal(0),
  ).toFixed(2));
  const totalMarks = Number(graded.reduce<Decimal>(
    (total: Decimal, paper: Record<string, any>) => total.plus(paper.maxMarks),
    new Decimal(0),
  ).toFixed(2));

  return {
    data,
    summary: {
      marksObtained,
      totalMarks,
      percentage: totalMarks ? Math.round((marksObtained / totalMarks) * 10000) / 100 : null,
      papersMarked: graded.length,
    },
  };
};

const studentPapers = asyncHandler(async (req: Request, res: Response) => {
  const studentId = req.params.id!;
  await assertStudentAccess(req, studentId);
  const teacher = req.user!.role === "teacher" ? await getTeacher(req) : undefined;
  res.json(await getStudentPaperResults(studentId, teacher?.id));
});

export const listPapers = asyncHandler(async (req: Request, res: Response) => {
  const role = req.user!.role;
  if (role === "student") {
    const student = await db.studentAccount.findUnique({ where: { userId: req.user!.id } });
    if (!student) throw new HttpError(403, "Student account required");
    res.json(await getStudentPaperResults(student.id));
    return;
  }
  if (role === "parent") {
    const studentId = z.string().uuid().safeParse(req.query.studentId);
    if (!studentId.success) throw new HttpError(400, "A linked studentId is required");
    await assertStudentAccess(req, studentId.data);
    res.json(await getStudentPaperResults(studentId.data));
    return;
  }

  const teacher = role === "teacher" ? await getTeacher(req) : undefined;
  const studentId = req.query.studentId;
  if (typeof studentId === "string") {
    const parsedStudentId = z.string().uuid().safeParse(studentId);
    if (!parsedStudentId.success) throw new HttpError(400, "studentId must be a valid ID");
    res.json(await getStudentPaperResults(parsedStudentId.data, teacher?.id));
    return;
  }

  const papers = await db.paper.findMany({
    where: teacher ? { classSubject: { teacherId: teacher.id } } : {},
    include: {
      ...paperInclude,
      marks: {
        include: {
          enrollment: {
            include: { student: { select: { id: true, admissionNumber: true, user: { select: { id: true, fullName: true } } } } },
          },
        },
        orderBy: { markedAt: "desc" },
      },
    },
    orderBy: { examDate: "desc" },
  });
  res.json({ data: papers });
});

export const createPaper = asyncHandler(async (req: Request, res: Response) => {
  const input = z.object({
    classSubjectId: z.string().uuid(),
    title: z.string().trim().min(1).max(200),
    examDate: z.coerce.date(),
    maxMarks: z.coerce.number().finite().positive().max(99999999)
      .refine((value) => new Decimal(value).decimalPlaces() <= 2, "Maximum marks may have at most two decimal places"),
  }).parse(req.body);
  const classSubject = await db.classSubject.findUniqueOrThrow({ where: { id: input.classSubjectId } });
  const isTeacher = req.user!.role === "teacher";
  const teacher = isTeacher ? await getTeacher(req) : undefined;
  if (teacher && classSubject.teacherId !== teacher.id) {
    throw new HttpError(403, "You can only create papers for your assigned classes");
  }

  const paper = await db.paper.create({
    data: {
      ...input,
      examDate: utcDateOnly(input.examDate),
      maxMarks: decimalString(input.maxMarks),
      ...(teacher
        ? { createdByTeacherId: teacher.id }
        : { createdByAdminUserId: req.user!.id }),
    },
    include: paperInclude,
  });
  res.status(201).json(paper);
});

export const getPaperRoster = asyncHandler(async (req: Request, res: Response) => {
  const paper = await db.paper.findUniqueOrThrow({
    where: { id: req.params.id! },
    include: { ...paperInclude },
  });
  if (req.user!.role === "teacher") {
    const teacher = await getTeacher(req);
    if (paper.classSubject.teacherId !== teacher.id) throw new HttpError(403, "You can only view your class roster");
  } else if (req.user!.role !== "admin") {
    throw new HttpError(403, "Only teachers and administrators can view a paper roster");
  }

  const enrollments = await db.enrollment.findMany({
    where: { classId: paper.classSubject.classId, status: "active" },
    include: {
      student: {
        select: {
          id: true,
          admissionNumber: true,
          user: { select: { id: true, fullName: true } },
        },
      },
      paperMarks: { where: { paperId: paper.id } },
    },
    orderBy: { student: { user: { fullName: "asc" } } },
  });
  res.json({
    paper: { id: paper.id, title: paper.title, maxMarks: paper.maxMarks },
    data: enrollments.map(({ id, student, paperMarks }) => ({
      id,
      enrollmentId: id,
      student,
      mark: paperMarks[0] ?? null,
    })),
  });
});

export const savePaperMarks = asyncHandler(async (req: Request, res: Response) => {
  const input = z.object({ marks: z.array(resultMarkInput).min(1) }).parse(req.body);
  const isTeacher = req.user!.role === "teacher";
  const teacher = isTeacher ? await getTeacher(req) : undefined;
  const paper = await db.paper.findUniqueOrThrow({
    where: { id: req.params.id! },
    include: { classSubject: true },
  });
  if (teacher && paper.classSubject.teacherId !== teacher.id) {
    throw new HttpError(403, "You can only mark papers for your assigned classes");
  }
  if (input.marks.some(({ marksObtained }) => marksObtained > Number(paper.maxMarks))) {
    throw new HttpError(400, "A student's marks exceed the paper's maximum marks");
  }

  const enrollmentIds = input.marks.map(({ enrollmentId }) => enrollmentId);
  if (new Set(enrollmentIds).size !== enrollmentIds.length) {
    throw new HttpError(400, "Each student may appear only once in a marks request");
  }
  const enrollments = await db.enrollment.findMany({
    where: { id: { in: enrollmentIds }, classId: paper.classSubject.classId, status: "active" },
    select: { id: true },
  });
  if (enrollments.length !== enrollmentIds.length) {
    throw new HttpError(400, "Every student must be actively enrolled in this paper's class");
  }

  const marks = await db.$transaction(async (tx) => {
    const records = [];
    for (const entry of input.marks) records.push(await tx.paperMark.upsert({
      where: { paperId_enrollmentId: { paperId: paper.id, enrollmentId: entry.enrollmentId } },
      update: {
        marksObtained: decimalString(entry.marksObtained),
        feedback: entry.feedback,
        markedByTeacherId: teacher?.id ?? null,
        markedByAdminUserId: teacher ? null : req.user!.id,
        markedAt: new Date(),
      },
      create: {
        ...entry,
        marksObtained: decimalString(entry.marksObtained),
        paperId: paper.id,
        ...(teacher
          ? { markedByTeacherId: teacher.id }
          : { markedByAdminUserId: req.user!.id }),
      },
    }));
    return records;
  });
  res.status(201).json(marks);
});

export { studentPapers };
