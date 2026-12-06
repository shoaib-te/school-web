import type { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { assertStudentAccess, decimalString, paginate, utcDateOnly } from "../utils/helpers.js";

const statuses = ["pending", "partial", "paid", "overdue", "waived"] as const;
const assessSchema = z.object({
  studentId: z.string().trim().min(1),
  feeTypeId: z.string().uuid(),
  amount: z.number().positive(),
  dueDate: z.coerce.date(),
  status: z.enum(statuses).optional(),
});

export const listAssessments = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip, take } = paginate(req);
  const { studentId, status, feeTypeId } = req.query as Record<string, string | undefined>;
  if (studentId) await assertStudentAccess(req, studentId);
  else if (req.user!.role !== "admin") {
    res.status(400).json({ message: "studentId is required" });
    return;
  }
  const parsedStatus = status ? z.enum(statuses).parse(status) : undefined;
  const where = {
    ...(studentId && { studentId }),
    ...(parsedStatus && { status: parsedStatus }),
    ...(feeTypeId && { feeTypeId }),
  };
  const [data, total] = await Promise.all([
    prisma.feeAssessment.findMany({
      where,
      skip,
      take,
      include: { feeType: true, allocations: true },
      orderBy: { dueDate: "asc" },
    }),
    prisma.feeAssessment.count({ where }),
  ]);
  res.json({ data, meta: { page, limit, total } });
});

export const getStudentFees = asyncHandler(async (req: Request, res: Response) => {
  const studentId = req.params.id as string;
  await assertStudentAccess(req, studentId);
  const [assessments, payments] = await Promise.all([
    prisma.feeAssessment.findMany({
      where: { studentId },
      include: { feeType: true, allocations: true },
      orderBy: { dueDate: "asc" },
    }),
    prisma.payment.findMany({ where: { studentId }, orderBy: { paidAt: "desc" } }),
  ]);
  const totalDue = assessments.reduce(
    (sum, assessment) => sum.plus(assessment.amount),
    new Prisma.Decimal(0),
  );
  const totalPaid = assessments.reduce(
    (sum, assessment) =>
      sum.plus(assessment.allocations.reduce(
        (paid, allocation) => paid.plus(allocation.allocatedAmount),
        new Prisma.Decimal(0),
      )),
    new Prisma.Decimal(0),
  );
  res.json({
    assessments,
    payments,
    summary: {
      totalDue: Number(totalDue.toFixed(2)),
      totalPaid: Number(totalPaid.toFixed(2)),
      balance: Number(totalDue.minus(totalPaid).toFixed(2)),
    },
  });
});

export const getDashboardSummary = asyncHandler(async (_req: Request, res: Response) => {
  const [assessments, payments] = await Promise.all([
    prisma.feeAssessment.findMany({
      select: {
        amount: true,
        status: true,
        allocations: { select: { allocatedAmount: true } },
      },
    }),
    prisma.payment.aggregate({ _sum: { amount: true } }),
  ]);
  const activeAssessments = assessments.filter((assessment) => assessment.status !== "waived");
  const totalFees = activeAssessments.reduce(
    (sum, assessment) => sum.plus(assessment.amount),
    new Prisma.Decimal(0),
  );
  const outstandingFees = activeAssessments.reduce((sum, assessment) => {
    const allocated = assessment.allocations.reduce(
      (paid, allocation) => paid.plus(allocation.allocatedAmount),
      new Prisma.Decimal(0),
    );
    const balance = new Prisma.Decimal(assessment.amount).minus(allocated);
    return balance.gt(0) ? sum.plus(balance) : sum;
  }, new Prisma.Decimal(0));
  res.json({
    totalFees: totalFees.toFixed(2),
    paymentsReceived: (payments._sum.amount ?? new Prisma.Decimal(0)).toFixed(2),
    outstandingFees: outstandingFees.toFixed(2),
  });
});

export const getAssessment = asyncHandler(async (req: Request, res: Response) => {
  const assessment = await prisma.feeAssessment.findUniqueOrThrow({
    where: { id: req.params.id as string },
    include: { feeType: true, allocations: { include: { payment: true } } },
  });
  await assertStudentAccess(req, assessment.studentId);
  res.json(assessment);
});

export const createAssessment = asyncHandler(async (req: Request, res: Response) => {
  const data = assessSchema.parse(req.body);
  res.status(201).json(await prisma.feeAssessment.create({
    data: {
      studentId: data.studentId,
      feeTypeId: data.feeTypeId,
      amount: decimalString(data.amount),
      dueDate: utcDateOnly(data.dueDate),
      ...(data.status !== undefined && { status: data.status }),
    },
    include: { feeType: true },
  }));
});

export const createClassAssessments = asyncHandler(async (req: Request, res: Response) => {
  const data = z.object({
    classId: z.string().optional(),
    studentIds: z.array(z.string().trim().min(1)).min(1),
    feeTypeId: z.string().uuid(),
    amount: z.number().positive(),
    dueDate: z.coerce.date(),
  }).parse(req.body);
  const result = await prisma.feeAssessment.createMany({
    data: [...new Set(data.studentIds)].map((studentId) => ({
      studentId,
      feeTypeId: data.feeTypeId,
      amount: decimalString(data.amount),
      dueDate: utcDateOnly(data.dueDate),
    })),
  });
  res.status(201).json({ created: result.count });
});

export const updateAssessment = asyncHandler(async (req: Request, res: Response) => {
  const data = assessSchema.partial().parse(req.body);
  res.json(await prisma.feeAssessment.update({
    where: { id: req.params.id as string },
    data: {
      ...(data.studentId !== undefined && { studentId: data.studentId }),
      ...(data.feeTypeId !== undefined && { feeTypeId: data.feeTypeId }),
      ...(data.amount !== undefined && { amount: decimalString(data.amount) }),
      ...(data.dueDate !== undefined && { dueDate: utcDateOnly(data.dueDate) }),
      ...(data.status !== undefined && { status: data.status }),
    },
  }));
});

export const deleteAssessment = asyncHandler(async (req: Request, res: Response) => {
  await prisma.feeAssessment.delete({ where: { id: req.params.id as string } });
  res.status(204).send();
});
