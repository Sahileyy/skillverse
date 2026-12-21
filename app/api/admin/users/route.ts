import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { z } from "zod";
import { awardOnce } from "@/lib/points";
import { Role } from "@prisma/client";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth(["ADMIN"]);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(req.url);
    const query = searchParams.get("query")?.trim() || "";
    const role = searchParams.get("role")?.trim() || "ALL";

    const whereClause: {
      role?: Role;
      OR?: Array<{
        name?: { contains: string; mode: "insensitive" };
        email?: { contains: string; mode: "insensitive" };
      }>;
    } = {};

    if (
      role !== "ALL" &&
      (role === "STUDENT" || role === "MENTOR" || role === "ADMIN" || role === "COMPANY")
    ) {
      whereClause.role = role as Role;
    }

    if (query) {
      whereClause.OR = [
        { name: { contains: query, mode: "insensitive" } },
        { email: { contains: query, mode: "insensitive" } },
      ];
    }

    const users = await prisma.user.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
        xp: true,
        completedActivities: true,
        createdAt: true,
        updatedAt: true,
        profile: {
          select: {
            headline: true,
            mentorLevel: true,
            mentorScore: true,
            skills: true,
          },
        },
        _count: {
          select: {
            posts: true,
            sentBookings: true,
            recvBookings: true,
            reviewsRecv: true,
            reportsReceived: true,
          },
        },
      },
    });

    return NextResponse.json(
      { users },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error: unknown) {
    console.error("Admin Users GET Error:", error);
    const message = "Unable to fetch users";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAuth(["ADMIN"]);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const parsed = z
      .object({
        userId: z.string().min(1).max(100),
        role: z.enum(["STUDENT", "MENTOR", "ADMIN"]).optional(),
        xpDelta: z.number().int().min(-10000).max(10000).optional(),
        requestId: z.string().uuid().optional(),
        reason: z.string().trim().min(5).max(500).optional(),
      })
      .strict()
      .safeParse(await req.json());
    if (
      !parsed.success ||
      (!parsed.data.role && parsed.data.xpDelta === undefined)
    )
      return NextResponse.json(
        { error: "Provide a valid role or integer XP adjustment" },
        { status: 400 },
      );
    const input = parsed.data;
    if (Boolean(input.role) === (input.xpDelta !== undefined))
      return NextResponse.json(
        { error: "Change a role or adjust XP in separate requests" },
        { status: 400 },
      );
    if (input.xpDelta !== undefined && (!input.requestId || !input.reason))
      return NextResponse.json(
        {
          error:
            "XP adjustments need a request ID and reason for the audit history",
        },
        { status: 400 },
      );
    const updatedUser = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(481723)::text`;
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${input.userId} FOR NO KEY UPDATE`;
      const existing = await tx.user.findUnique({
        where: { id: input.userId },
      });
      if (!existing) return null;
      if (existing.role === "COMPANY")
        return "company" as const;
      if (
        existing.role === "ADMIN" &&
        input.role &&
        input.role !== "ADMIN" &&
        (await tx.user.count({ where: { role: "ADMIN" } })) <= 1
      )
        return false;
      if (input.xpDelta !== undefined) {
        const key = `admin:${auth.session!.id}:${input.requestId}`;
        const reason = `Admin ${auth.session!.id}: ${input.reason}`;
        const previous = await tx.pointEntry.findUnique({
          where: { userId_key: { userId: existing.id, key } },
        });
        if (
          previous &&
          (previous.amount !== input.xpDelta || previous.reason !== reason)
        )
          return "conflict" as const;
        if (!previous && existing.xp + input.xpDelta < 0) return false;
        await awardOnce(tx, existing.id, key, input.xpDelta, reason);
      }
      return tx.user.update({
        where: { id: existing.id },
        data: { role: input.role },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          xp: true,
          updatedAt: true,
        },
      });
    });
    if (updatedUser === null)
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    if (updatedUser === "company")
      return NextResponse.json({ error: "Company accounts use company approval and suspension, not learning roles or XP adjustments." }, { status: 409 });
    if (updatedUser === "conflict")
      return NextResponse.json(
        { error: "This adjustment ID was already used for different details" },
        { status: 409 },
      );
    if (updatedUser === false)
      return NextResponse.json(
        {
          error: "Cannot remove the last admin or make an XP balance negative",
        },
        { status: 409 },
      );

    return NextResponse.json({
      message: `User ${updatedUser.name} updated successfully`,
      user: updatedUser,
    });
  } catch (error: unknown) {
    console.error("Admin Users PATCH Error:", error);
    const message = "Unable to update user";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAuth(["ADMIN"]);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json(
        { error: "userId is required" },
        { status: 400 },
      );
    }

    // Protect the admin from deleting themselves
    if (auth.session?.id === userId) {
      return NextResponse.json(
        { error: "You cannot delete your own admin account" },
        { status: 400 },
      );
    }

    const deleted = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(481723)::text`;
      const target = await tx.user.findUnique({ where: { id: userId } });
      if (!target) return false;
      if (
        target.role === "ADMIN" &&
        (await tx.user.count({ where: { role: "ADMIN" } })) <= 1
      )
        return false;
      await tx.user.delete({ where: { id: userId } });
      return true;
    });
    if (!deleted)
      return NextResponse.json(
        { error: "User not found or is the last admin" },
        { status: 409 },
      );

    return NextResponse.json({ message: "User deleted successfully" });
  } catch (error: unknown) {
    console.error("Admin Users DELETE Error:", error);
    const message = "Unable to delete user";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
