import { NextRequest, NextResponse } from "next/server";
import { getSession, signJWT, AUTH_COOKIE_NAME } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { createPostSchema, updatePostStatusSchema } from "@/lib/validations/post";
import { allowRequest } from "@/lib/rate-limit";
import { getBadgeForXp } from "@/lib/badges";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const posts = await prisma.post.findMany({
      where: {
        userId: session.id,
        status: { not: "REMOVED" },
      },
      orderBy: { createdAt: "desc" },
      include: {
        bookings: {
          select: {
            id: true,
            status: true,
            scheduledAt: true,
            student: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ posts });
  } catch (error) {
    console.error("GET /api/mentor/posts error:", error);
    return NextResponse.json({ error: "Failed to fetch mentor posts" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
    }

    const body = await req.json();
    const parsed = createPostSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Validation error" },
        { status: 400 }
      );
    }

    const {
      skillName,
      category,
      title,
      description,
      pricingType,
      availability,
    } = parsed.data;

    // Check user
    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        xp: true,
        completedActivities: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const isStudent = user.role === "STUDENT";

    if (user.role !== "STUDENT" && user.role !== "MENTOR") return NextResponse.json({ error: "Use a mentor or student account to publish" }, { status: 403 });
    if (pricingType !== "FREE") return NextResponse.json({ error: "All sessions are free on this platform. Payments are not supported." }, { status: 400 });
    if (!(await allowRequest("offering-publish", user.id, 5, 3600000))) return NextResponse.json({ error: "Up to 5 offerings per hour" }, { status: 429 });
    const targetRole = user.role;
    const post = await prisma.post.create({ data: { userId: user.id, skillName, category, title, description, pricingType: "FREE", priceAmount: null, availability }, include: { bookings: true } });
    const xpAwarded = 0;
    const newTotalXp = user.xp;
    const userBadge = getBadgeForXp(newTotalXp);
    const response = NextResponse.json({
      success: true,
      post,
      xpAwarded,
      newXp: newTotalXp,
      badge: userBadge,
      isPeerAd: isStudent,
      message: isStudent
        ? "Free peer offering published. Add available time slots in your studio."
        : "Free offering published. Add time slots in your studio.",
    });

    // Re-issue JWT cookie only if role actually changed
    if (targetRole !== session.role) {
      const newToken = await signJWT({
        id: user.id,
        email: user.email,
        name: user.name,
        role: targetRole,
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
    console.error("POST /api/mentor/posts error:", error);
    return NextResponse.json({ error: "Failed to publish skill ad" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = updatePostStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Validation error" },
        { status: 400 }
      );
    }

    const { id, status, makeFree } = parsed.data;

    // Check ownership
    const existingPost = await prisma.post.findUnique({
      where: { id },
      select: { id: true, userId: true, pricingType: true, status: true },
    });

    if (!existingPost) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    if (existingPost.userId !== session.id && session.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: You do not own this post" }, { status: 403 });
    }

    if (existingPost.status === "REMOVED" && session.role !== "ADMIN") return NextResponse.json({ error: "Removed offerings cannot be reactivated. Contact an administrator." }, { status: 409 });
    if (status === "ACTIVE" && existingPost.pricingType === "PAID" && !makeFree) return NextResponse.json({ error: "Change this legacy paid offering to free before activating it." }, { status: 409 });
    const updated = await prisma.post.updateMany({
      where: { id, ...(session.role === "ADMIN" ? {} : { status: { not: "REMOVED" } }) },
      data: { status, ...(makeFree ? { pricingType: "FREE", priceAmount: null } : {}) },
    });
    if (!updated.count) return NextResponse.json({ error: "Removed offerings cannot be reactivated" }, { status: 409 });
    const updatedPost = await prisma.post.findUniqueOrThrow({ where: { id }, include: { bookings: true } });

    return NextResponse.json({
      success: true,
      post: updatedPost,
      message: `Post status changed to ${status.toLowerCase()}`,
    });
  } catch (error) {
    console.error("PATCH /api/mentor/posts error:", error);
    return NextResponse.json({ error: "Failed to update post status" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Post ID is required" }, { status: 400 });
    }

    const existingPost = await prisma.post.findUnique({
      where: { id },
      select: { id: true, userId: true, pricingType: true, status: true },
    });

    if (!existingPost) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    if (existingPost.userId !== session.id && session.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: You do not own this post" }, { status: 403 });
    }

    await prisma.post.update({
      where: { id },
      data: { status: "REMOVED" },
    });

    return NextResponse.json({
      success: true,
      message: "Post removed successfully",
    });
  } catch (error) {
    console.error("DELETE /api/mentor/posts error:", error);
    return NextResponse.json({ error: "Failed to delete post" }, { status: 500 });
  }
}
