import { z } from "zod";
import prisma from "@/lib/prisma";
import {
  InternshipError,
  internshipError,
  internshipUser,
  pageNumber,
  privateJson,
} from "@/lib/internships";

export async function GET(request: Request) {
  try {
    await internshipUser(["ADMIN"]);
    const url = new URL(request.url),
      page = pageNumber(url);
    const status = z
      .enum(["ALL", "PENDING", "APPROVED", "REJECTED", "SUSPENDED"])
      .parse(url.searchParams.get("status") || "PENDING");
    const companies = await prisma.company.findMany({
      where: status === "ALL" ? {} : { status },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * 20,
      take: 21,
      include: {
        user: { select: { name: true, email: true } },
        reviews: { orderBy: { createdAt: "desc" }, take: 10 },
      },
    });
    return privateJson({
      companies: companies.slice(0, 20),
      hasMore: companies.length > 20,
    });
  } catch (error) {
    return internshipError(error);
  }
}
export async function PATCH(request: Request) {
  try {
    const admin = await internshipUser(["ADMIN"]);
    const input = z
      .object({
        id: z.string().min(1).max(100),
        expectedUpdatedAt: z.iso.datetime({ offset: true }),
        status: z.enum(["APPROVED", "REJECTED", "SUSPENDED", "PENDING"]),
        reason: z.string().trim().min(10).max(1000),
        verified: z.boolean().default(false),
      })
      .strict()
      .parse(await request.json());
    if (input.status === "APPROVED" && !input.verified)
      throw new InternshipError(
        "Confirm you verified the company details and contact authority before approving.",
        400,
      );
    const company = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Company" WHERE id = ${input.id} FOR UPDATE`;
      const current = await tx.company.findUnique({ where: { id: input.id } });
      if (!current) throw new InternshipError("Company not found.", 404);
      if (
        current.status === input.status &&
        current.reviewNotes === input.reason
      )
        return current;
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt)
        throw new InternshipError(
          "Company changed since you loaded it. Refresh and review again.",
          409,
        );
      if (input.status !== "APPROVED")
        await tx.internship.updateMany({
          where: { companyId: current.id, status: "OPEN" },
          data: { status: "CLOSED" },
        });
      return tx.company.update({
        where: { id: current.id },
        data: {
          status: input.status,
          reviewNotes: input.reason,
          reviews: {
            create: {
              actorId: admin.id,
              status: input.status,
              reason: input.reason,
            },
          },
        },
      });
    });
    return privateJson({ company });
  } catch (error) {
    return internshipError(error);
  }
}
