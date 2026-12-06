import { connectDatabase, disconnectDatabase, prisma } from "./prisma.js";

export { connectDatabase, disconnectDatabase, prisma as db };
export const connectToDatabase = connectDatabase;
