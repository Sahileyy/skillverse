import { z } from "zod";
import prisma from "@/lib/prisma";
import {
  InternshipError,
  internshipError,
  internshipSelect,
  internshipUser,
  lockInternship,
  pageNumber,
  privateJson,
} from "@/lib/internships";

export async function GET(request: Request) {
  try {
    await internshipUser(["ADMIN"]);
    const page = pageNumber(new URL(request.url));
    const internships = await prisma.internship.findMany({
      select: internshipSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * 20,
      take: 21,
    });
    return privateJson({
      internships: internships.slice(0, 20),
      hasMore: internships.length > 20,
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
        status: z.enum(["REMOVED", "CLOSED"]),
        reason: z.string().trim().min(10).max(1000),
        expectedUpdatedAt: z.iso.datetime({ offset: true }),
      })
      .strict()
      .parse(await request.json());
    const internship = await prisma.$transaction(async (tx) => {
      const current = await lockInternship(tx, input.id);
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt)
        throw new InternshipError(
          "Listing changed. Refresh before moderating.",
          409,
        );
      return tx.internship.update({
        where: { id: current.id },
        data: {
          status: input.status,
          moderationReason: `Admin ${admin.id}: ${input.reason}`,
        },
      });
    });
    return privateJson({ internship });
  } catch (error) {
    return internshipError(error);
  }
}
