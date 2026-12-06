import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { stripUndefined } from "../utils/helpers.js";
import { HttpError } from "../utils/httpError.js";

const feeTypeSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim().default(""),
});

export const listFeeTypes = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await prisma.feeType.findMany({ orderBy: { name: "asc" } }));
});

export const createFeeType = asyncHandler(async (req: Request, res: Response) => {
  const data = feeTypeSchema.parse(req.body);
  const existing = await prisma.feeType.findFirst({
    where: { name: { equals: data.name, mode: "insensitive" } },
    select: { id: true },
  });
  if (existing) throw new HttpError(409, "A fee type with this name already exists");
  res.status(201).json(await prisma.feeType.create({ data }));
});

export const updateFeeType = asyncHandler(async (req: Request, res: Response) => {
  const data = stripUndefined(feeTypeSchema.partial().parse(req.body));
  if (data.name) {
    const existing = await prisma.feeType.findFirst({
      where: {
        name: { equals: data.name, mode: "insensitive" },
        id: { not: req.params.id as string },
      },
      select: { id: true },
    });
    if (existing) throw new HttpError(409, "A fee type with this name already exists");
  }
  res.json(await prisma.feeType.update({
    where: { id: req.params.id as string },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.description !== undefined && { description: data.description }),
    },
  }));
});

export const deleteFeeType = asyncHandler(async (req: Request, res: Response) => {
  const assessmentCount = await prisma.feeAssessment.count({
    where: { feeTypeId: req.params.id as string },
  });
  if (assessmentCount > 0) {
    throw new HttpError(409, "This fee type is assigned to student assessments and cannot be deleted.");
  }
  await prisma.feeType.delete({ where: { id: req.params.id as string } });
  res.status(204).send();
});
