import { NextResponse } from "next/server";
import { Prisma, type Role } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import prisma from "@/lib/prisma";

export class InternshipError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export function internshipError(error: unknown) {
  if (error instanceof InternshipError)
    return NextResponse.json(
      { error: error.message },
      { status: error.status },
    );
  if (error instanceof z.ZodError)
    return NextResponse.json(
      { error: error.issues[0]?.message || "Check your details" },
      { status: 400 },
    );
  if (error instanceof SyntaxError || error instanceof TypeError)
    return NextResponse.json(
      { error: "Invalid request. Check the submitted fields." },
      { status: 400 },
    );
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  )
    return NextResponse.json(
      {
        error:
          "This account or application already exists. Refresh before retrying.",
      },
      { status: 409 },
    );
  console.error("Internship request failed", error);
  return NextResponse.json(
    { error: "Unable to complete this request. Please retry." },
    { status: 500 },
  );
}
export function privateJson(value: unknown, status = 200) {
  return NextResponse.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function internshipUser(roles: Role[]) {
  const user = await getSession();
  if (!user) throw new InternshipError("Please sign in to continue.", 401);
  if (!roles.includes(user.role))
    throw new InternshipError(
      "This action is not available for your account type.",
      403,
    );
  return user;
}
export async function lockedCompany(
  tx: Prisma.TransactionClient,
  userId: string,
  approved = true,
) {
  const company = await tx.company.findUnique({ where: { userId } });
  if (!company) throw new InternshipError("Company profile not found.", 404);
  await tx.$queryRaw`SELECT id FROM "Company" WHERE id = ${company.id} FOR UPDATE`;
  const current = await tx.company.findUniqueOrThrow({
    where: { id: company.id },
  });
  if (approved && current.status !== "APPROVED")
    throw new InternshipError(
      "An approved company account is required. Check your review status.",
      403,
    );
  return current;
}
export async function lockInternship(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT id FROM "Internship" WHERE id = ${id} FOR UPDATE`;
  const internship = await tx.internship.findUnique({ where: { id } });
  if (!internship) throw new InternshipError("Internship not found.", 404);
  return internship;
}
export function futureDeadline(deadline: string) {
  const value = new Date(deadline);
  if (
    value.getTime() <= Date.now() ||
    value.getTime() > Date.now() + 366 * 86400000
  )
    throw new InternshipError("Choose a deadline in the next year.", 400);
  return value;
}
export function pageNumber(url: URL) {
  return z.coerce
    .number()
    .int()
    .min(1)
    .max(10000)
    .parse(url.searchParams.get("page") || "1");
}
export const publicCompanySelect = {
  id: true,
  userId: true,
  name: true,
  website: true,
  description: true,
  location: true,
  status: true,
} as const;
export const internshipSelect = {
  id: true,
  title: true,
  description: true,
  skills: true,
  eligibility: true,
  durationWeeks: true,
  workMode: true,
  location: true,
  stipendMonthly: true,
  currency: true,
  deadline: true,
  status: true,
  moderationReason: true,
  createdAt: true,
  updatedAt: true,
  company: { select: publicCompanySelect },
} as const;
export const applicationSelect = {
  id: true,
  studentId: true,
  profileSnapshot: true,
  coverLetter: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  internship: { select: internshipSelect },
  resume: { select: { expiresAt: true } },
  events: {
    orderBy: { createdAt: "asc" as const },
    select: { id: true, status: true, note: true, createdAt: true },
  },
} as const;
export async function removeExpiredResumes() {
  await prisma.applicationResume.deleteMany({
    where: { expiresAt: { lte: new Date() } },
  });
}

export const MAX_RESUME_BYTES = 1024 * 1024;
// Bound the multipart body even when Content-Length is missing or incorrect.
export async function applicationForm(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new InternshipError("Attach a PDF resume.", 400);
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_RESUME_BYTES + 65536) {
      await reader.cancel();
      throw new InternshipError("Resume must be a PDF of 1 MB or less.", 413);
    }
    chunks.push(value);
  }
  const body = Buffer.concat(chunks);
  return new Response(body, {
    headers: { "Content-Type": request.headers.get("content-type") || "" },
  }).formData();
}
