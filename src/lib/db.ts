import { PrismaClient } from "@prisma/client";

/**
 * Singleton PrismaClient for the Event Organization Platform.
 * In development, we attach it to `globalThis` to survive HMR reloads.
 * In production, a fresh instance is created once.
 */

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

export const prisma = db;

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
