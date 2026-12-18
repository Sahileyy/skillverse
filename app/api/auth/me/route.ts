import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ user: null }, { status: 200 });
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

    const passed = user && await prisma.skillAssessment.findFirst({ where: { userId: user.id, purpose: "MENTOR", serverGraded: true, isVerified: true }, orderBy: { createdAt: "desc" }, select: { score: true } });
    const safeUser = user ? { ...user, profile: user.profile ? { ...user.profile, mentorLevel: passed ? "Assessment passed" : null, mentorScore: passed?.score ?? null } : null } : null;
    return NextResponse.json({ user: safeUser }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Get current user error:", error);
    return NextResponse.json({ user: null }, { status: 500 });
  }
}
