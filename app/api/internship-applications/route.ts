import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import {
  applicationDecisionSchema,
  withdrawApplicationSchema,
} from "@/lib/validations/internship";
import {
  InternshipError,
  applicationSelect,
  internshipError,
  internshipUser,
  lockInternship,
  lockedCompany,
  pageNumber,
  privateJson,
  removeExpiredResumes,
} from "@/lib/internships";

export async function GET(request: Request) {
  try {
    const user = await internshipUser(["STUDENT", "MENTOR"]);
    const page = pageNumber(new URL(request.url));
    await removeExpiredResumes();
    const applications = await prisma.internshipApplication.findMany({
      where: { studentId: user.id },
      select: applicationSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * 20,
      take: 21,
    });
    return privateJson({
      applications: applications.slice(0, 20),
      hasMore: applications.length > 20,
    });
  } catch (error) {
    return internshipError(error);
  }
}
export async function PATCH(request: Request) {
  try {
    const user = await internshipUser(["STUDENT", "MENTOR", "COMPANY"]);
    const body = await request.json();
    const withdrawing = body?.status === "WITHDRAWN";
    const input = withdrawing
      ? withdrawApplicationSchema.parse(body)
      : applicationDecisionSchema.parse(body);
    const application = await prisma.$transaction(async (tx) => {
      const initial = await tx.internshipApplication.findUnique({
        where: { id: input.id },
        select: { internshipId: true, studentId: true },
      });
      if (!initial) throw new InternshipError("Application not found.", 404);
      if (withdrawing) {
        if (initial.studentId !== user.id)
          throw new InternshipError(
            "You can only withdraw your own application.",
            403,
          );
      } else {
        if (user.role !== "COMPANY")
          throw new InternshipError(
            "Only the receiving company can review applications.",
            403,
          );
        const company = await lockedCompany(tx, user.id);
        const listing = await lockInternship(tx, initial.internshipId);
        if (listing.companyId !== company.id)
          throw new InternshipError(
            "Application not found for this company.",
            403,
          );
        if (listing.status === "REMOVED")
          throw new InternshipError(
            "Reviews are disabled for removed listings.",
            403,
          );
      }
      await tx.$queryRaw`SELECT id FROM "InternshipApplication" WHERE id = ${input.id} FOR UPDATE`;
      const current = await tx.internshipApplication.findUniqueOrThrow({
        where: { id: input.id },
      });
      if (input.status === "WITHDRAWN") {
        if (current.status === "WITHDRAWN")
          return { id: current.id, status: current.status };
        await tx.applicationResume.deleteMany({
          where: { applicationId: current.id },
        });
        return tx.internshipApplication.update({
          where: { id: current.id },
          data: {
            status: "WITHDRAWN",
            profileSnapshot: Prisma.JsonNull,
            coverLetter: "",
            events: {
              create: {
                actorId: user.id,
                status: "WITHDRAWN",
                note: "Student withdrew. Shared profile snapshot and resume were deleted.",
              },
            },
          },
          select: { id: true, status: true },
        });
      }
      if (current.status === input.status) {
        const event = await tx.applicationEvent.findFirst({
          where: { applicationId: current.id, status: input.status },
          orderBy: { createdAt: "desc" },
        });
        if (event?.note !== input.note)
          throw new InternshipError(
            "This decision was already recorded with a different note. Refresh to see the saved history.",
            409,
          );
        return { id: current.id, status: current.status };
      }
      if (
        current.status !== input.expectedStatus ||
        !["APPLIED", "SHORTLISTED"].includes(current.status)
      )
        throw new InternshipError(
          "Application status changed. Refresh before making a decision.",
          409,
        );
      if (input.status === "SELECTED" && current.status !== "SHORTLISTED")
        throw new InternshipError(
          "Shortlist the applicant before selecting them.",
          409,
        );
      return tx.internshipApplication.update({
        where: { id: current.id },
        data: {
          status: input.status,
          events: {
            create: {
              actorId: user.id,
              status: input.status,
              note: input.note,
            },
          },
        },
        select: { id: true, status: true },
      });
    });
    return privateJson({ application });
  } catch (error) {
    return internshipError(error);
  }
}
