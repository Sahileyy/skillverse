import type { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { allowRequest } from "@/lib/rate-limit";
import {
  createInternshipSchema,
  editInternshipSchema,
  internshipStatusSchema,
} from "@/lib/validations/internship";
import {
  InternshipError,
  futureDeadline,
  internshipError,
  internshipSelect,
  internshipUser,
  lockInternship,
  lockedCompany,
  pageNumber,
  privateJson,
} from "@/lib/internships";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url),
      page = pageNumber(url);
    const mine = url.searchParams.get("mine") === "1";
    const q = (url.searchParams.get("q") || "").trim();
    if (q.length > 100) throw new InternshipError("Search is too long.", 400);
    const user = mine ? await internshipUser(["COMPANY"]) : await getSession();
    const where: Prisma.InternshipWhereInput = {
      ...(mine
        ? { company: { userId: user!.id } }
        : {
            status: "OPEN",
            deadline: { gt: new Date() },
            company: { status: "APPROVED", user: { role: "COMPANY" } },
          }),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { company: { name: { contains: q, mode: "insensitive" } } },
              { skills: { has: q } },
            ],
          }
        : {}),
    };
    const internships = await prisma.internship.findMany({
      where,
      select: {
        ...internshipSelect,
        ...(mine ? { _count: { select: { applications: true } } } : {}),
      },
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
export async function POST(request: Request) {
  try {
    const user = await internshipUser(["COMPANY"]);
    const input = createInternshipSchema.parse(await request.json());
    if (!(await allowRequest("internship-post", user.id, 20, 3600000)))
      throw new InternshipError("Too many posts. Try again later.", 429);
    const internship = await prisma.$transaction(async (tx) => {
      const company = await lockedCompany(tx, user.id);
      const previous = await tx.internship.findUnique({
        where: { id: input.id },
      });
      if (previous) {
        const same = Object.entries(input).every(([key, value]) =>
          key === "deadline"
            ? previous.deadline.getTime() === new Date(String(value)).getTime()
            : JSON.stringify(previous[key as keyof typeof input]) ===
              JSON.stringify(value),
        );
        if (previous.companyId !== company.id || !same)
          throw new InternshipError("This posting ID is already in use.", 409);
        return previous;
      }
      if (
        (await tx.internship.count({
          where: { companyId: company.id, status: "OPEN" },
        })) >= 25
      )
        throw new InternshipError(
          "Close existing listings before publishing more than 25.",
          409,
        );
      return tx.internship.create({
        data: {
          ...input,
          deadline: futureDeadline(input.deadline),
          companyId: company.id,
        },
      });
    });
    return privateJson({ internship }, 201);
  } catch (error) {
    return internshipError(error);
  }
}
export async function PATCH(request: Request) {
  try {
    const user = await internshipUser(["COMPANY"]);
    const body = await request.json();
    const input =
      "status" in body
        ? internshipStatusSchema.parse(body)
        : editInternshipSchema.parse(body);
    const internship = await prisma.$transaction(async (tx) => {
      const company = await lockedCompany(tx, user.id, false);
      const current = await lockInternship(tx, input.id);
      if (current.companyId !== company.id)
        throw new InternshipError(
          "This listing belongs to another company.",
          403,
        );
      if (current.status === "REMOVED")
        throw new InternshipError(
          "Admin removed this listing. It cannot be edited or reopened.",
          403,
        );
      if ("status" in input && input.status === current.status) return current;
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt)
        throw new InternshipError(
          "Listing changed. Refresh before saving.",
          409,
        );
      if ("status" in input) {
        if (input.status === "OPEN") {
          if (company.status !== "APPROVED")
            throw new InternshipError(
              "Admin approval is required before reopening.",
              403,
            );
          futureDeadline(current.deadline.toISOString());
          if (
            (await tx.internship.count({
              where: { companyId: company.id, status: "OPEN" },
            })) >= 25
          )
            throw new InternshipError(
              "Only 25 listings may be open at once.",
              409,
            );
        }
        return tx.internship.update({
          where: { id: current.id },
          data: { status: input.status },
        });
      }
      if (company.status !== "APPROVED")
        throw new InternshipError(
          "Admin approval is required before editing listings.",
          403,
        );
      if (
        await tx.internshipApplication.count({
          where: { internshipId: current.id },
        })
      )
        throw new InternshipError(
          "This listing has applications. Close it and publish a new listing to change its terms.",
          409,
        );
      const fields = editInternshipSchema
        .omit({ id: true, expectedUpdatedAt: true })
        .strip()
        .parse(input);
      return tx.internship.update({
        where: { id: input.id },
        data: { ...fields, deadline: futureDeadline(fields.deadline) },
      });
    });
    return privateJson({ internship });
  } catch (error) {
    return internshipError(error);
  }
}
