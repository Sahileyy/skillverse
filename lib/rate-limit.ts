import { createHash } from "node:crypto";
import prisma from "@/lib/prisma";

/** A shared, fixed-window limit. Never stores the input (email, IP or user ID). */
export async function allowRequest(
  scope: string,
  identity: string,
  limit: number,
  windowMs: number,
) {
  const now = Date.now();
  const window = Math.floor(now / windowMs);
  const key = `${scope}:${window}:${createHash("sha256").update(identity).digest("hex")}`;
  const bucket = await prisma.requestLimit.upsert({
    where: { key },
    create: { key, count: 1, expiresAt: new Date((window + 1) * windowMs) },
    update: { count: { increment: 1 } },
  });
  await prisma.requestLimit.deleteMany({
    where: { expiresAt: { lt: new Date(now) } },
  });
  return bucket.count <= limit;
}

export function requestAddress(request: Request) {
  // Vercel sets x-forwarded-for at the deployment edge. Local development shares a bucket.
  return process.env.VERCEL
    ? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"
    : "local";
}
