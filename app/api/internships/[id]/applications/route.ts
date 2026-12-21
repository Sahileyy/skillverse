import prisma from "@/lib/prisma";
import { allowRequest } from "@/lib/rate-limit";
import {
  applyInternshipSchema,
  applicantProfileSchema,
} from "@/lib/validations/internship";
import {
  InternshipError,
  MAX_RESUME_BYTES,
  applicationForm,
  applicationSelect,
  internshipError,
  internshipUser,
  lockInternship,
  lockedCompany,
  pageNumber,
  privateJson,
  removeExpiredResumes,
} from "@/lib/internships";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await internshipUser(["COMPANY"]);
    const { id } = await context.params;
    const page = pageNumber(new URL(request.url));
    await removeExpiredResumes();
    const applications = await prisma.$transaction(async (tx) => {
      const company = await lockedCompany(tx, user.id);
      const listing = await lockInternship(tx, id);
      if (listing.companyId !== company.id)
        throw new InternshipError(
          "This listing belongs to another company.",
          403,
        );
      if (listing.status === "REMOVED")
        throw new InternshipError(
          "This listing is under moderation. Applicant access is disabled.",
          403,
        );
      return tx.internshipApplication.findMany({
        where: { internshipId: id },
        select: applicationSelect,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        skip: (page - 1) * 20,
        take: 21,
      });
    });
    return privateJson({
      applications: applications.slice(0, 20),
      hasMore: applications.length > 20,
    });
  } catch (error) {
    return internshipError(error);
  }
}
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await internshipUser(["STUDENT"]);
    const { id } = await context.params;
    if (!(await allowRequest("internship-apply", user.id, 20, 86400000)))
      throw new InternshipError(
        "Up to 20 application submissions per day. Try again tomorrow.",
        429,
      );
    const form = await applicationForm(request);
    const input = applyInternshipSchema.parse({
      coverLetter: form.get("coverLetter"),
      consent: form.get("consent"),
    });
    const resume = form.get("resume");
    if (
      !(resume instanceof File) ||
      !resume.size ||
      resume.size > MAX_RESUME_BYTES ||
      resume.type !== "application/pdf" ||
      !resume.name.toLowerCase().endsWith(".pdf")
    )
      throw new InternshipError("Attach one PDF resume, up to 1 MB.", 400);
    const bytes = Buffer.from(await resume.arrayBuffer());
    if (!bytes.subarray(0, 5).equals(Buffer.from("%PDF-")))
      throw new InternshipError("The uploaded file is not a PDF.", 400);
    await removeExpiredResumes();
    const application = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR NO KEY UPDATE`;
      const student = await tx.user.findUniqueOrThrow({
        where: { id: user.id },
        include: { profile: true },
      });
      if (student.role !== "STUDENT")
        throw new InternshipError(
          "A student account is required to apply.",
          403,
        );
      const existing = await tx.internshipApplication.findUnique({
        where: {
          internshipId_studentId: { internshipId: id, studentId: student.id },
        },
        select: { id: true, status: true },
      });
      if (existing) return existing;
      if (
        !student.profile?.education?.trim() ||
        !student.profile.skills.length ||
        !student.profile.headline?.trim()
      )
        throw new InternshipError(
          "Add your headline, education and skills in My Profile before applying.",
          400,
        );
      // Keep the initial database-backed upload feature within a small, explicit storage budget.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(672901)::text`;
      if (
        (await tx.applicationResume.count({
          where: { application: { studentId: student.id } },
        })) >= 10
      )
        throw new InternshipError(
          "You already have 10 stored resumes. Withdraw an old application or wait for its resume to expire before applying again.",
          409,
        );
      if ((await tx.applicationResume.count()) >= 100)
        throw new InternshipError(
          "Applications are temporarily at capacity. Please try again later.",
          503,
        );
      const listing = await tx.internship.findUnique({
        where: { id },
        select: { companyId: true },
      });
      if (!listing) throw new InternshipError("Internship not found.", 404);
      await tx.$queryRaw`SELECT id FROM "Company" WHERE id = ${listing.companyId} FOR UPDATE`;
      const company = await tx.company.findUniqueOrThrow({
        where: { id: listing.companyId },
        include: { user: { select: { role: true } } },
      });
      const internship = await lockInternship(tx, id);
      if (
        company.status !== "APPROVED" ||
        company.user.role !== "COMPANY" ||
        internship.status !== "OPEN" ||
        internship.deadline <= new Date()
      )
        throw new InternshipError(
          "This internship is no longer accepting applications.",
          409,
        );
      const snapshot = applicantProfileSchema.parse({
        name: student.name,
        email: student.email,
        headline: student.profile.headline,
        education: student.profile.education,
        skills: student.profile.skills,
        githubUrl: student.profile.githubUrl,
        linkedinUrl: student.profile.linkedinUrl,
      });
      return tx.internshipApplication.create({
        data: {
          internshipId: id,
          studentId: student.id,
          coverLetter: input.coverLetter,
          profileSnapshot: snapshot,
          resume: {
            create: {
              bytes,
              filename: "resume.pdf",
              expiresAt: new Date(Date.now() + 90 * 86400000),
            },
          },
          events: {
            create: {
              actorId: student.id,
              status: "APPLIED",
              note: "Application submitted. Waiting for company review.",
            },
          },
        },
        select: { id: true, status: true },
      });
    });
    return privateJson({ application }, 201);
  } catch (error) {
    return internshipError(error);
  }
}
