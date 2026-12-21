import { z } from "zod";
import prisma from "@/lib/prisma";
import {
  AUTH_COOKIE_NAME,
  getSession,
  hashPassword,
  signJWT,
} from "@/lib/auth";
import { allowRequest, requestAddress } from "@/lib/rate-limit";
import {
  companyProfileSchema,
  companyRegistrationSchema,
} from "@/lib/validations/internship";
import {
  InternshipError,
  internshipError,
  internshipUser,
  lockedCompany,
  privateJson,
} from "@/lib/internships";

export async function GET() {
  try {
    const user = await internshipUser(["COMPANY"]);
    const company = await prisma.company.findUnique({
      where: { userId: user.id },
      include: {
        reviews: {
          orderBy: { createdAt: "desc" },
          take: 20,
          select: { id: true, status: true, reason: true, createdAt: true },
        },
      },
    });
    return privateJson({ company });
  } catch (error) {
    return internshipError(error);
  }
}
export async function POST(request: Request) {
  try {
    if (await getSession())
      throw new InternshipError(
        "Sign out before creating a separate company account.",
        409,
      );
    const input = companyRegistrationSchema.parse(await request.json());
    if (
      !(await allowRequest(
        "register-ip",
        requestAddress(request),
        10,
        3600000,
      )) ||
      !(await allowRequest("register-global", "registration", 100, 3600000))
    )
      throw new InternshipError(
        "Too many registrations. Try again later.",
        429,
      );
    const passwordHash = await hashPassword(input.password);
    const user = await prisma.user.create({
      data: {
        name: input.contactName,
        email: input.email.toLowerCase(),
        passwordHash,
        role: "COMPANY",
        company: { create: input.company },
      },
      select: { id: true, name: true, email: true, role: true },
    });
    const token = await signJWT(user);
    const response = privateJson({ user }, 201);
    response.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 604800,
      path: "/",
    });
    return response;
  } catch (error) {
    return internshipError(error);
  }
}
export async function PUT(request: Request) {
  try {
    const user = await internshipUser(["COMPANY"]);
    const { expectedUpdatedAt, ...input } = companyProfileSchema
      .extend({ expectedUpdatedAt: z.iso.datetime({ offset: true }) })
      .parse(await request.json());
    if (!(await allowRequest("company-edit", user.id, 10, 86400000)))
      throw new InternshipError("Up to 10 profile submissions per day.", 429);
    const company = await prisma.$transaction(async (tx) => {
      const current = await lockedCompany(tx, user.id, false);
      if (current.status === "SUSPENDED")
        throw new InternshipError(
          "This company is suspended. Contact the moderation team through your review notes.",
          403,
        );
      if (current.updatedAt.toISOString() !== expectedUpdatedAt)
        throw new InternshipError(
          "Profile changed. Refresh before editing.",
          409,
        );
      const unchanged = Object.entries(input).every(
        ([key, value]) => current[key as keyof typeof input] === value,
      );
      if (unchanged) return current;
      await tx.internship.updateMany({
        where: { companyId: current.id, status: "OPEN" },
        data: { status: "CLOSED" },
      });
      return tx.company.update({
        where: { id: current.id },
        data: {
          ...input,
          status: "PENDING",
          reviewNotes: null,
          reviews: {
            create: {
              actorId: user.id,
              status: "PENDING",
              reason:
                "Company details updated; a fresh admin review is required. Open listings were closed.",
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
