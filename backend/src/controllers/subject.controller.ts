import { Request, Response } from "express";
import { z } from "zod";
import { db } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { stripUndefined } from "../utils/helpers.js";

const schema = z.object({ name: z.string().min(1), code: z.string().min(1) });

export const listSubjects = asyncHandler(
  async (_req: Request, res: Response) => {
    res.json(await db.subject.findMany({ orderBy: { name: "asc" } }));
  },
);
export const getSubject = asyncHandler(async (req: Request, res: Response) => {
  res.json(
    await db.subject.findUniqueOrThrow({ where: { id: req.params.id! } }),
  );
});
export const createSubject = asyncHandler(
  async (req: Request, res: Response) => {
    res
      .status(201)
      .json(await db.subject.create({ data: schema.parse(req.body) }));
  },
);
export const updateSubject = asyncHandler(
  async (req: Request, res: Response) => {
    const d = schema.partial().parse(req.body);
    const clean = stripUndefined(d);
    res.json(
      await db.subject.update({
        where: { id: req.params.id! },
        data: clean,
      }),
    );
  },
);
export const deleteSubject = asyncHandler(
  async (req: Request, res: Response) => {
    await db.subject.delete({ where: { id: req.params.id! } });
    res.status(204).send();
  },
);
