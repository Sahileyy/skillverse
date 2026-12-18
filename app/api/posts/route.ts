import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim();
    const category = searchParams.get("category")?.trim();
    const pricingType = searchParams.get("pricingType")?.trim();
    const role = searchParams.get("role")?.trim()?.toUpperCase();

    // Build Prisma where clause
    const whereClause: Record<string, unknown> = {
      status: "ACTIVE",
      pricingType: "FREE",
    };

    if (category && category !== "All Categories") {
      whereClause.category = {
        equals: category,
        mode: "insensitive",
      };
    }

    if (pricingType === "PAID") return NextResponse.json({ posts: [] });

    if (role === "STUDENT" || role === "MENTOR") {
      whereClause.user = {
        role,
      };
    }

    if (q) {
      whereClause.OR = [
        { skillName: { contains: q, mode: "insensitive" } },
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { user: { name: { contains: q, mode: "insensitive" } } },
      ];
    }

    const posts = await prisma.post.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            image: true,
            role: true,
            xp: true,
            profile: {
              select: {
                headline: true,
                skills: true,
                bio: true,
              },
            },
            assessments: { where: { serverGraded: true, purpose: "MENTOR", isVerified: true }, take: 1, orderBy: { createdAt: "desc" }, select: { id: true } },
            reviewsRecv: {
              where: { booking: { status: "COMPLETED", mentorConfirmedAt: { not: null }, studentConfirmedAt: { not: null } } },
              select: {
                rating: true,
              },
            },
            _count: {
              select: {
                recvBookings: { where: { status: "COMPLETED", mentorConfirmedAt: { not: null }, studentConfirmedAt: { not: null } } },
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ posts: posts.map(post => ({ ...post, user: { ...post.user, profile: { ...post.user.profile, mentorLevel: post.user.assessments.length ? "Assessment passed" : null } } })) });
  } catch (error) {
    console.error("GET /api/posts error:", error);
    return NextResponse.json(
      { error: "Failed to fetch posts" },
      { status: 500 },
    );
  }
}
