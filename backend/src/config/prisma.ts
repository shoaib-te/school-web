import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();
export const db = prisma;
export const connectDatabase = () => prisma.$connect();
export const disconnectDatabase = () => prisma.$disconnect();
