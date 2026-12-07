import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient; pool?: pg.Pool };

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL ?? process.env.DATABASE_URL_POOLED);
}

export function getPool(): pg.Pool {
  const connectionString = process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }
  if (!globalForPrisma.pool) {
    globalForPrisma.pool = new pg.Pool({ connectionString });
  }
  return globalForPrisma.pool;
}

export function getPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({ adapter: new PrismaPg(getPool()) });
  }
  return globalForPrisma.prisma;
}
