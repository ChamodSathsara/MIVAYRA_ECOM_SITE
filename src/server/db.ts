import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const make = () => new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: process.env.VERCEL ? 3 : 10 }) });
const g = globalThis as unknown as { prisma?: ReturnType<typeof make> };
export const db = (g.prisma ??= make());
