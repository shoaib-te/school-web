import type { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { ProviderError, type PaymentResult, type WebhookEvent } from "pk-pay";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";
import { assertStudentAccess, decimalString, paginate } from "../utils/helpers.js";
import { createPaymentGateway, type PakistaniPaymentProvider } from "../services/paymentGateway.js";

const paymentSchema = z.object({
  studentId: z.string().trim().min(1),
  amount: z.number().positive(),
  paymentMethod: z.string().min(1),
  reference: z.string().min(1),
  paidAt: z.coerce.date().optional(),
  allocations: z.array(z.object({
    feeAssessmentId: z.string().uuid(),
    allocatedAmount: z.number().positive(),
  })).default([]),
});

const checkoutSchema = z.object({
  studentId: z.string().trim().min(1),
  provider: z.enum(["easypaisa"]),
  customerPhone: z.string().trim().regex(/^(?:\+92|0)3\d{9}$/, "Enter a valid Pakistani mobile number"),
});
const providerSchema = z.enum(["easypaisa"]);

export const createGatewayCheckout = asyncHandler(async (req: Request, res: Response) => {
  const data = checkoutSchema.parse(req.body);
  if (!["student", "parent", "admin"].includes(req.user!.role)) {
    throw new HttpError(403, "Only students, parents, and administrators can start a fee payment");
  }
  await assertStudentAccess(req, data.studentId);

  const apiPublicUrl = process.env.API_PUBLIC_URL;
  if (!apiPublicUrl) throw new HttpError(503, "Payment callback URL is not configured");
  let callbackUrl: URL;
  try {
    callbackUrl = new URL(`/api/payments/callback/${data.provider}`, apiPublicUrl);
  } catch {
    throw new HttpError(503, "Payment callback URL is invalid");
  }
  if (callbackUrl.protocol !== "https:" && callbackUrl.hostname !== "localhost") {
    throw new HttpError(503, "Payment callback URL must use HTTPS");
  }

  const assessments = await prisma.feeAssessment.findMany({
    where: { studentId: data.studentId, status: { notIn: ["paid", "waived"] } },
    include: { allocations: true },
    orderBy: { dueDate: "asc" },
  });
  const outstanding = assessments
    .map((assessment) => {
      const allocated = assessment.allocations.reduce(
        (sum, allocation) => sum.plus(allocation.allocatedAmount),
        new Prisma.Decimal(0),
      );
      return { assessment, remaining: new Prisma.Decimal(assessment.amount).minus(allocated) };
    })
    .filter(({ remaining }) => remaining.gt(0));
  if (outstanding.length === 0) throw new HttpError(400, "There are no outstanding fees to pay");

  const totalPaise = outstanding.reduce(
    (sum, item) => sum.plus(item.remaining.mul(100)),
    new Prisma.Decimal(0),
  );
  if (!totalPaise.isInteger() || !totalPaise.isPositive() || !totalPaise.isFinite()) {
    throw new HttpError(400, "Outstanding fee total must be a positive amount in whole paisas");
  }
  if (totalPaise.gt(Number.MAX_SAFE_INTEGER)) {
    throw new HttpError(400, "Outstanding fee total is too large");
  }

  const intent = await prisma.paymentIntent.create({
    data: {
      studentId: data.studentId,
      feeAssessmentIds: outstanding.map(({ assessment }) => assessment.id),
      amountPaise: totalPaise.toNumber(),
      provider: data.provider,
    },
  });

  let payment: PaymentResult;
  try {
    payment = await createPaymentGateway().createPayment({
      provider: data.provider,
      amount: intent.amountPaise,
      currency: "PKR",
      description: `School fees ${intent.id}`,
      orderId: intent.id,
      returnUrl: callbackUrl.toString(),
      customerPhone: data.customerPhone,
    });
  } catch (error) {
    await prisma.paymentIntent.update({
      where: { id: intent.id },
      data: { status: "failed" },
    });
    throw error;
  }
  if (!payment.transactionId || (!payment.redirectForm && !payment.redirectUrl)) {
    await prisma.paymentIntent.update({
      where: { id: intent.id },
      data: { status: "failed" },
    });
    throw new HttpError(502, "The payment provider did not return a valid checkout session");
  }
  await prisma.paymentIntent.update({
    where: { id: intent.id },
    data: { providerTransactionId: payment.transactionId },
  });
  res.status(201).json({
    id: intent.id,
    provider: data.provider,
    amountPaise: intent.amountPaise,
    redirectUrl: payment.redirectUrl,
    redirectMethod: payment.redirectMethod,
    redirectForm: payment.redirectForm,
  });
});

export const getGatewayCheckout = asyncHandler(async (req: Request, res: Response) => {
  const intent = await prisma.paymentIntent.findUniqueOrThrow({ where: { id: req.params.id as string } });
  await assertStudentAccess(req, intent.studentId);
  res.json({
    id: intent.id,
    provider: intent.provider,
    amountPaise: intent.amountPaise,
    status: intent.status,
    paymentId: intent.paymentId,
  });
});

export const handleGatewayCallback = asyncHandler(async (req: Request, res: Response) => {
  const provider: PakistaniPaymentProvider = providerSchema.parse(req.params.provider);
  const payload = req.body as Record<string, unknown>;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new HttpError(400, "Invalid payment callback payload");
  }

  let event: WebhookEvent;
  try {
    event = await createPaymentGateway().verifyWebhook(provider, payload);
  } catch (error) {
    if (error instanceof ProviderError) {
      throw new HttpError(400, "Payment provider callback signature is invalid");
    }
    throw error;
  }
  if (event.provider !== provider || !event.transactionId) {
    throw new HttpError(400, "Payment callback does not match the selected provider");
  }

  const raw = event.raw && typeof event.raw === "object"
    ? event.raw as Record<string, unknown>
    : {};
  const orderReference = typeof raw.orderRefNum === "string" ? raw.orderRefNum : undefined;
  const intent = await prisma.paymentIntent.findFirst({
    where: {
      provider,
      OR: [
        { providerTransactionId: event.transactionId },
        ...(orderReference ? [{ providerTransactionId: orderReference }] : []),
      ],
    },
  });
  if (!intent) throw new HttpError(404, "Payment checkout was not found");
  if (event.currency && event.currency !== "PKR") {
    throw new HttpError(400, "Payment currency does not match the checkout");
  }
  if (event.amount === undefined || event.amount !== intent.amountPaise) {
    throw new HttpError(400, "Payment amount does not match the checkout");
  }

  if (event.status === "succeeded") {
    await prisma.$transaction(async (tx) => {
      const current = await tx.paymentIntent.findUniqueOrThrow({ where: { id: intent.id } });
      if (current.status === "paid") return;
      const claimed = await tx.paymentIntent.updateMany({
        where: { id: intent.id, status: { in: ["pending", "failed", "cancelled"] } },
        data: { status: "processing" },
      });
      if (claimed.count !== 1) {
        throw new HttpError(409, "Payment checkout is already being processed");
      }

      const currentAssessments = await tx.feeAssessment.findMany({
        where: { id: { in: current.feeAssessmentIds }, studentId: current.studentId },
        include: { allocations: true },
      });
      const payment = await tx.payment.create({
        data: {
          studentId: current.studentId,
          amount: new Prisma.Decimal(current.amountPaise).div(100).toFixed(2),
          paymentMethod: provider,
          reference: `${provider}:${current.providerTransactionId}`,
        },
      });
      let amountLeft = new Prisma.Decimal(current.amountPaise).div(100);
      for (const assessment of currentAssessments) {
        const alreadyPaid = assessment.allocations.reduce(
          (sum, allocation) => sum.plus(allocation.allocatedAmount),
          new Prisma.Decimal(0),
        );
        const remaining = new Prisma.Decimal(assessment.amount).minus(alreadyPaid);
        if (remaining.lte(0) || amountLeft.lte(0)) continue;
        const allocatedAmount = Prisma.Decimal.min(remaining, amountLeft);
        await tx.paymentAllocation.create({
          data: {
            paymentId: payment.id,
            feeAssessmentId: assessment.id,
            allocatedAmount: allocatedAmount.toFixed(2),
          },
        });
        const paid = alreadyPaid.plus(allocatedAmount);
        await tx.feeAssessment.update({
          where: { id: assessment.id },
          data: { status: paid.gte(assessment.amount) ? "paid" : "partial" },
        });
        amountLeft = amountLeft.minus(allocatedAmount);
      }
      await tx.paymentIntent.update({
        where: { id: current.id },
        data: { status: "paid", paymentId: payment.id },
      });
    });
  } else if (event.status === "failed" || event.status === "cancelled") {
    await prisma.paymentIntent.updateMany({
      where: { id: intent.id, status: "pending" },
      data: { status: event.status },
    });
  }

  const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";
  const status = event.status === "succeeded" ? "success" : event.status;
  res.redirect(303, `${clientUrl.replace(/\/$/, "")}/fees?gatewayPayment=${encodeURIComponent(status)}`);
});

export const listPayments = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip, take } = paginate(req);
  const { studentId } = req.query as Record<string, string | undefined>;
  if (studentId) await assertStudentAccess(req, studentId);
  else if (req.user!.role !== "admin") throw new HttpError(400, "studentId is required");
  const where = studentId ? { studentId } : {};
  const [data, total] = await Promise.all([
    prisma.payment.findMany({
      where, skip, take, orderBy: { paidAt: "desc" }, include: { allocations: true },
    }),
    prisma.payment.count({ where }),
  ]);
  res.json({ data, meta: { page, limit, total } });
});

export const getPayment = asyncHandler(async (req: Request, res: Response) => {
  const payment = await prisma.payment.findUniqueOrThrow({
    where: { id: req.params.id as string },
    include: { allocations: { include: { feeAssessment: { include: { feeType: true } } } } },
  });
  await assertStudentAccess(req, payment.studentId);
  res.json(payment);
});

export const createPayment = asyncHandler(async (req: Request, res: Response) => {
  const data = paymentSchema.parse(req.body);
  const allocationTotal = data.allocations.reduce(
    (sum, allocation) => sum.plus(allocation.allocatedAmount),
    new Prisma.Decimal(0),
  );
  if (allocationTotal.gt(data.amount)) throw new HttpError(400, "Allocations exceed payment amount");

  const payment = await prisma.$transaction(async (tx) => {
    const assessments = await tx.feeAssessment.findMany({
      where: {
        id: { in: data.allocations.map((allocation) => allocation.feeAssessmentId) },
        studentId: data.studentId,
      },
      include: { allocations: true },
    });
    if (assessments.length !== data.allocations.length) {
      throw new HttpError(400, "Invalid fee assessment for this student");
    }
    for (const allocation of data.allocations) {
      const assessment = assessments.find((item) => item.id === allocation.feeAssessmentId)!;
      const alreadyPaid = assessment.allocations.reduce(
        (sum, item) => sum.plus(item.allocatedAmount),
        new Prisma.Decimal(0),
      );
      if (alreadyPaid.plus(allocation.allocatedAmount).gt(assessment.amount)) {
        throw new HttpError(400, `Over-allocation on assessment ${assessment.id}`);
      }
    }
    const created = await tx.payment.create({
      data: {
        studentId: data.studentId,
        amount: decimalString(data.amount),
        paymentMethod: data.paymentMethod,
        reference: data.reference,
        ...(data.paidAt && { paidAt: data.paidAt }),
        allocations: {
          create: data.allocations.map((allocation) => ({
            ...allocation,
            allocatedAmount: decimalString(allocation.allocatedAmount),
          })),
        },
      },
      include: { allocations: true },
    });
    for (const allocation of data.allocations) {
      const assessment = assessments.find((item) => item.id === allocation.feeAssessmentId)!;
      const paid = assessment.allocations.reduce(
        (sum, item) => sum.plus(item.allocatedAmount),
        new Prisma.Decimal(allocation.allocatedAmount),
      );
      await tx.feeAssessment.update({
        where: { id: assessment.id },
        data: { status: paid.gte(assessment.amount) ? "paid" : "partial" },
      });
    }
    return created;
  });
  res.status(201).json(payment);
});

export const allocatePayment = asyncHandler(async (req: Request, res: Response) => {
  const data = z.object({
    feeAssessmentId: z.string().uuid(),
    allocatedAmount: z.number().positive(),
  }).parse(req.body);
  const allocation = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUniqueOrThrow({
      where: { id: req.params.id as string }, include: { allocations: true },
    });
    const assessment = await tx.feeAssessment.findUniqueOrThrow({
      where: { id: data.feeAssessmentId }, include: { allocations: true },
    });
    if (assessment.studentId !== payment.studentId) {
      throw new HttpError(400, "Assessment belongs to a different student");
    }
    const used = payment.allocations.reduce(
      (sum, item) => sum.plus(item.allocatedAmount), new Prisma.Decimal(0),
    );
    if (used.plus(data.allocatedAmount).gt(payment.amount)) {
      throw new HttpError(400, "Exceeds unallocated payment balance");
    }
    const paid = assessment.allocations.reduce(
      (sum, item) => sum.plus(item.allocatedAmount), new Prisma.Decimal(0),
    ).plus(data.allocatedAmount);
    if (paid.gt(assessment.amount)) throw new HttpError(400, "Exceeds assessment amount");

    const created = await tx.paymentAllocation.create({
      data: {
        paymentId: payment.id,
        feeAssessmentId: data.feeAssessmentId,
        allocatedAmount: decimalString(data.allocatedAmount),
      },
    });
    await tx.feeAssessment.update({
      where: { id: assessment.id },
      data: { status: paid.gte(assessment.amount) ? "paid" : "partial" },
    });
    return created;
  });
  res.status(201).json(allocation);
});

export const deletePayment = asyncHandler(async (req: Request, res: Response) => {
  await prisma.$transaction(async (tx) => {
    const allocations = await tx.paymentAllocation.findMany({ where: { paymentId: req.params.id as string } });
    await tx.paymentAllocation.deleteMany({ where: { paymentId: req.params.id as string } });
    await tx.payment.delete({ where: { id: req.params.id as string } });
    for (const allocation of allocations) {
      const assessment = await tx.feeAssessment.findUnique({
        where: { id: allocation.feeAssessmentId },
        include: { allocations: true },
      });
      if (!assessment) continue;
      const paid = assessment.allocations.reduce(
        (sum, item) => sum.plus(item.allocatedAmount), new Prisma.Decimal(0),
      );
      await tx.feeAssessment.update({
        where: { id: assessment.id },
        data: {
          status: paid.isZero() ? "pending" : paid.gte(assessment.amount) ? "paid" : "partial",
        },
      });
    }
  });
  res.status(204).send();
});
