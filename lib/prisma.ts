import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const databaseUrl = process.env.DATABASE_URL
  ? new URL(process.env.DATABASE_URL)
  : null;
// Every server/test process owns a pool. Avoid CPU-derived pools overwhelming
// the shared database; an explicitly configured deployment limit takes priority.
if (databaseUrl && !databaseUrl.searchParams.has("connection_limit")) {
  databaseUrl.searchParams.set("connection_limit", "5");
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    // Include time waiting for another participant's transaction to release its lock.
    transactionOptions: { maxWait: 5000, timeout: 30000 },
    datasources: databaseUrl
      ? {
          db: {
            url: databaseUrl.toString(),
          },
        }
      : undefined,
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
