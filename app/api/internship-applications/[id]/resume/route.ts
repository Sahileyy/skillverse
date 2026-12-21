import prisma from "@/lib/prisma";
import {
  InternshipError,
  internshipError,
  internshipUser,
} from "@/lib/internships";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await internshipUser(["STUDENT", "MENTOR", "COMPANY"]);
    const { id } = await context.params;
    // Ownership and current approval are checked in the same query that reads the bytes.
    const resume = await prisma.applicationResume.findFirst({
      where: {
        applicationId: id,
        expiresAt: { gt: new Date() },
        application: {
          status: { not: "WITHDRAWN" },
          OR: [
            { studentId: user.id },
            ...(user.role === "COMPANY"
              ? [
                  {
                    internship: {
                      status: { not: "REMOVED" as const },
                      company: { userId: user.id, status: "APPROVED" as const },
                    },
                  },
                ]
              : []),
          ],
        },
      },
      select: { bytes: true },
    });
    if (!resume)
      throw new InternshipError(
        "Resume is unavailable, expired, or you do not have access.",
        404,
      );
    return new Response(new Uint8Array(resume.bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="resume.pdf"',
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox; default-src 'none'",
      },
    });
  } catch (error) {
    return internshipError(error);
  }
}
