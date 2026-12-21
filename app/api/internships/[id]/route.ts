import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import {
  InternshipError,
  internshipError,
  internshipSelect,
  privateJson,
} from "@/lib/internships";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const user = await getSession();
    const internship = await prisma.internship.findUnique({
      where: { id },
      select: internshipSelect,
    });
    const applied =
      user?.role === "STUDENT" &&
      (await prisma.internshipApplication.findUnique({
        where: {
          internshipId_studentId: { internshipId: id, studentId: user.id },
        },
        select: { id: true, status: true },
      }));
    if (
      !internship ||
      (internship.company.userId !== user?.id &&
        user?.role !== "ADMIN" &&
        !applied &&
        (internship.status === "REMOVED" ||
          internship.company.status !== "APPROVED"))
    )
      throw new InternshipError("Internship is unavailable.", 404);
    return privateJson({ internship, application: applied || null });
  } catch (error) {
    return internshipError(error);
  }
}
