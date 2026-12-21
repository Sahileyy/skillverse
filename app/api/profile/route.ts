import { NextRequest, NextResponse } from "next/server";
import { getSession, signJWT, AUTH_COOKIE_NAME, ownUserSelect } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { awardOnce } from "@/lib/points";
import { profileUpdateSchema } from "@/lib/validations/profile";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        image: true,
        xp: true,
        completedActivities: true,
        profile: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const passed = user && await prisma.skillAssessment.findFirst({ where: { userId: user.id, purpose: "MENTOR", serverGraded: true, isVerified: true }, orderBy: { createdAt: "desc" }, select: { score: true } });
    const safeUser = user ? { ...user, profile: user.profile ? { ...user.profile, mentorLevel: passed ? "Assessment passed" : null, mentorScore: passed?.score ?? null } : null } : null;
    const points = await prisma.pointEntry.findMany({ where: { userId: session.id }, orderBy: { createdAt: "desc" }, take: 30 });
    return NextResponse.json({ user: safeUser, points }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET /api/profile error:", error);
    return NextResponse.json({ error: "Failed to fetch profile" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    if (session.role === "COMPANY")
      return NextResponse.json({ error: "Manage your company profile in the company workspace." }, { status: 403 });
    const parsed = profileUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Validation failed" },
        { status: 400 }
      );
    }

    const {
      name,
      education,
      bio,
      headline,
      skills,
      interests,
      careerGoal,
      image,
      githubUrl,
      linkedinUrl,
    } = parsed.data;

    const result = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${session.id} FOR NO KEY UPDATE`;
      const current = await tx.user.findUniqueOrThrow({ where: { id: session.id }, include: { profile: true } });
      const targetRole = current.role === "ADMIN" ? current.role : parsed.data.role || current.role;
      const profileData = { education, bio, headline, skills, interests, careerGoal, githubUrl, linkedinUrl };
      const user = await tx.user.update({ where: { id: session.id }, data: {
        name: name.trim(), role: targetRole, ...(image !== undefined ? { image: image || null } : {}),
        profile: { upsert: { create: profileData, update: profileData } },
      }, include: { profile: true } });
      const profile = user.profile;
      const complete = Boolean(profile?.education?.trim() && profile.skills.length && profile.interests.length && (targetRole === "MENTOR" ? profile.bio?.trim() : profile.careerGoal?.trim()));
      // Existing awards are recorded as legacy, rather than silently granting them again.
      let xpToAdd = 0;
      if (complete && !current.completedActivities.includes("profile_completed")) {
        xpToAdd = await awardOnce(tx, session.id, "profile-completed", 20, "Required profile details completed once");
        await tx.user.update({ where: { id: session.id }, data: { completedActivities: { push: "profile_completed" } } });
      }
      const updatedUser = await tx.user.findUniqueOrThrow({ where: { id: session.id }, select: ownUserSelect });
      return { updatedUser, xpToAdd, targetRole };
    });
    const { updatedUser, xpToAdd, targetRole } = result;
    const response = NextResponse.json({
      success: true,
      user: updatedUser,
      xpAwarded: xpToAdd,
      message: xpToAdd > 0 ? "Profile completed! +20 XP awarded." : "Profile updated successfully.",
    });

    // Re-issue JWT cookie if role or critical fields changed
    if (targetRole !== session.role || updatedUser.name !== session.name) {
      const newToken = await signJWT({
        id: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.name,
        role: updatedUser.role,
      });

      response.cookies.set(AUTH_COOKIE_NAME, newToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 7,
        path: "/",
      });
    }

    return response;
  } catch (error) {
    console.error("PUT /api/profile error:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
