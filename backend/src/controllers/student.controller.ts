import { Request, Response } from "express";
import bcrypt from "bcrypt";
import { z } from "zod";
import { db } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { assertStudentAccess, decimalString, paginate, stripUndefined, utcDateOnly, userSafe } from "../utils/helpers.js";
import { HttpError } from "../utils/httpError.js";
import { deleteStudentAccount } from "../services/account-deletion.service.js";

export const createStudentWithEnrollment = asyncHandler(async (req: Request, res: Response) => {
  const schema = z.object({
    fullName: z.string().trim().min(1),
    email: z.string().trim().email(),
    password: z.string().min(8),
    admissionNumber: z.string().trim().min(1),
    dateOfBirth: z.coerce.date(),
    classId: z.string().uuid(),
    parent: z.object({
      fullName: z.string().trim().min(1),
      email: z.string().trim().email(),
      password: z.string().min(8),
      phone: z.string().trim().min(1),
      relationship: z.string().trim().min(1).default("Parent"),
    }),
    fee: z.object({
      feeTypeId: z.string().uuid(),
      amount: z.coerce.number().finite().positive(),
      dueDate: z.coerce.date().optional(),
    }),
  });
  const d = schema.parse(req.body);
  const studentEmail = d.email.toLowerCase();
  const parentEmail = d.parent.email.toLowerCase();
  if (studentEmail === parentEmail) {
    throw new HttpError(400, "Student and parent must use different email addresses");
  }

  try {
    const [existingStudent, existingParent, classRecord, feeType] = await Promise.all([
      db.user.findUnique({ where: { email: studentEmail }, select: { id: true } }),
      db.user.findUnique({ where: { email: parentEmail }, select: { id: true } }),
      db.class.findUnique({ where: { id: d.classId }, select: { id: true } }),
      db.feeType.findUnique({ where: { id: d.fee.feeTypeId }, select: { id: true } }),
    ]);
    if (existingStudent) throw new HttpError(409, "A student account already uses this email address");
    if (existingParent) throw new HttpError(409, "A parent account already uses this email address");
    if (!classRecord) throw new HttpError(404, "The selected class was not found");
    if (!feeType) throw new HttpError(404, "The selected fee type was not found");

    const [studentPasswordHash, parentPasswordHash] = await Promise.all([
      bcrypt.hash(d.password, 10),
      bcrypt.hash(d.parent.password, 10),
    ]);
    const user = await db.user.create({
      data: {
        email: studentEmail,
        fullName: d.fullName,
        passwordHash: studentPasswordHash,
        role: "student",
        studentAccount: {
          create: {
            admissionNumber: d.admissionNumber,
            dateOfBirth: utcDateOnly(d.dateOfBirth),
            enrollments: {
              create: {
                schoolClass: { connect: { id: d.classId } },
                enrolledAt: utcDateOnly(new Date()),
              },
            },
            parents: {
              create: {
                relationship: d.parent.relationship,
                parent: {
                  create: {
                    phone: d.parent.phone,
                    user: {
                      create: {
                        email: parentEmail,
                        fullName: d.parent.fullName,
                        passwordHash: parentPasswordHash,
                        role: "parent",
                      },
                    },
                  },
                },
              },
            },
            feeAssessments: {
              create: {
                feeType: { connect: { id: d.fee.feeTypeId } },
                amount: decimalString(d.fee.amount),
                dueDate: utcDateOnly(d.fee.dueDate ?? new Date()),
              },
            },
          },
        },
      },
      select: {
        ...userSafe,
        studentAccount: {
          include: {
            enrollments: true,
            parents: {
              include: { parent: { include: { user: { select: userSafe } } } },
            },
            feeAssessments: { include: { feeType: true } },
          },
        },
      },
    });
    res.status(201).json(user);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      throw new HttpError(409, "Student or parent email, admission number, or linked record already exists");
    }
    throw error;
  }
});

export const listStudents = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip, take } = paginate(req);
  const classId = req.query.classId as string | undefined;
  const q = req.query.q as string | undefined;
  const where = {
    ...(classId && { enrollments: { some: { classId, status: "active" } } }),
    ...(q && { OR: [
      { admissionNumber: { contains: q, mode: "insensitive" as const } },
      { user: { fullName: { contains: q, mode: "insensitive" as const } } },
    ] }),
  };
  const [data, total] = await Promise.all([
    db.studentAccount.findMany({ where, skip, take, include: { user: { select: userSafe } } }),
    db.studentAccount.count({ where }),
  ]);
  res.json({ data, meta: { page, limit, total } });
});

export const getStudent = asyncHandler(async (req: Request, res: Response) => {
  await assertStudentAccess(req, req.params.id!);
  res.json(await db.studentAccount.findUniqueOrThrow({
    where: { id: req.params.id! },
    include: {
      user: { select: userSafe },
      parents: { include: { parent: { include: { user: { select: userSafe } } } } },
      enrollments: { include: { schoolClass: true } },
    },
  }));
});

export const updateStudent = asyncHandler(async (req: Request, res: Response) => {
  const d = z.object({ admissionNumber: z.string().optional(), dateOfBirth: z.coerce.date().optional() }).parse(req.body);
  const clean = stripUndefined({
    ...d,
    ...(d.dateOfBirth !== undefined && {
      dateOfBirth: utcDateOnly(d.dateOfBirth),
    }),
  });
  res.json(await db.studentAccount.update({ where: { id: req.params.id! }, data: clean }));
});

export const deleteStudent = asyncHandler(async (req: Request, res: Response) => {
  await deleteStudentAccount(req.params.id!);
  res.status(204).send();
});

export const linkParent = asyncHandler(async (req: Request, res: Response) => {
  const d = z.object({ parentId: z.string().uuid(), relationship: z.string() }).parse(req.body);
  res.status(201).json(await db.studentParent.create({ data: { studentId: req.params.id!, ...d } }));
});

export const unlinkParent = asyncHandler(async (req: Request, res: Response) => {
  await db.studentParent.delete({
    where: { studentId_parentId: { studentId: req.params.id!, parentId: req.params.parentId! } },
  });
  res.status(204).send();
});

export const studentGrades = asyncHandler(async (req: Request, res: Response) => {
  await assertStudentAccess(req, req.params.id!);
  res.json(await db.grade.findMany({
    where: { enrollment: { studentId: req.params.id! } },
    include: { assignment: { include: { classSubject: { include: { subject: true } } } } },
    orderBy: { gradedAt: "desc" },
  }));
});

export const studentAttendance = asyncHandler(async (req: Request, res: Response) => {
  await assertStudentAccess(req, req.params.id!);
  const from = req.query.from ? utcDateOnly(new Date(String(req.query.from))) : undefined;
  const to = req.query.to ? utcDateOnly(new Date(String(req.query.to))) : undefined;
  const attendanceDate = (() => {
    const range: { gte?: Date; lte?: Date } = {};
    if (from) range.gte = from;
    if (to) range.lte = to;
    return Object.keys(range).length ? range : undefined;
  })();
  res.json(await db.attendance.findMany({
    where: { enrollment: { studentId: req.params.id! }, ...(attendanceDate && { attendanceDate }) },
    include: { classSubject: { include: { subject: true } } },
    orderBy: { attendanceDate: "desc" },
  }));
});

export const studentFees = asyncHandler(async (req: Request, res: Response) => {
  await assertStudentAccess(req, req.params.id!);
  const [assessments, payments] = await Promise.all([
    db.feeAssessment.findMany({ where: { studentId: req.params.id! }, include: { feeType: true, allocations: true } }),
    db.payment.findMany({ where: { studentId: req.params.id! }, orderBy: { paidAt: "desc" } }),
  ]);
  const totalDue = assessments.reduce((s, a) => s + Number(a.amount), 0);
  const totalPaid = assessments.reduce(
    (sum, assessment) =>
      sum + assessment.allocations.reduce(
        (paid: number, allocation: Record<string, any>) => paid + Number(allocation.allocatedAmount),
        0,
      ),
    0,
  );
  res.json({ assessments, payments, summary: { totalDue, totalPaid, balance: totalDue - totalPaid } });
});
