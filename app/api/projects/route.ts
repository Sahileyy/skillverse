import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { getSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  createProjectSchema,
  updateProjectSchema,
} from "@/lib/validations/project";
import {
  ProjectError,
  projectErrorResponse,
  projectPersonSelect,
  projectUser,
} from "@/lib/projects";

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    const view = req.nextUrl.searchParams.get("view") || "all";
    if (!["all", "mine", "joined"].includes(view))
      throw new ProjectError("Invalid project view.", 400);
    if (view !== "all" && !session)
      throw new ProjectError("Please sign in to see your projects.", 401);
    const q = (req.nextUrl.searchParams.get("q") || "").trim();
    const cursor = req.nextUrl.searchParams.get("cursor");
    if (q.length > 100 || (cursor && cursor.length > 100))
      throw new ProjectError("Invalid search.", 400);
    const where: Prisma.ProjectPostWhereInput = {
      status: { not: "REMOVED" },
      ...(view === "mine" ? { userId: session!.id } : {}),
      ...(view === "joined"
        ? {
            joinRequests: {
              some: { studentId: session!.id, status: "ACCEPTED" },
            },
          }
        : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { description: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    if (cursor) {
      const boundary = await prisma.projectPost.findUnique({
        where: { id: cursor },
        select: { id: true, createdAt: true },
      });
      if (!boundary)
        throw new ProjectError("Page expired. Refresh the project list.", 400);
      where.AND = [
        {
          OR: [
            { createdAt: { lt: boundary.createdAt } },
            { createdAt: boundary.createdAt, id: { lt: boundary.id } },
          ],
        },
      ];
    }
    const posts = await prisma.projectPost.findMany({
      where,
      take: 21,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        status: true,
        title: true,
        description: true,
        skillsNeeded: true,
        contactInfo: true,
        createdAt: true,
        userId: true,
        user: { select: projectPersonSelect },
        _count: { select: { joinRequests: { where: { status: "ACCEPTED" } } } },
        joinRequests: {
          where: {
            OR: [
              { studentId: session?.id || "" },
              { project: { userId: session?.id || "" }, status: "PENDING" },
            ],
          },
          select: { id: true, studentId: true, status: true },
        },
      },
    });
    const projects = posts.slice(0, 20).map((post) => {
      const mine = post.joinRequests.find(
        (request) => request.studentId === session?.id,
      );
      const owns = post.userId === session?.id;
      return {
        id: post.id,
        status: post.status,
        title: post.title,
        description: post.description,
        skillsNeeded: post.skillsNeeded,
        createdAt: post.createdAt,
        user: post.user,
        memberCount: 1 + post._count.joinRequests,
        pendingCount: owns
          ? post.joinRequests.filter((request) => request.status === "PENDING")
              .length
          : null,
        contactInfo:
          owns || mine?.status === "ACCEPTED" ? post.contactInfo : null,
        myRequest: mine ? { id: mine.id, status: mine.status } : null,
      };
    });
    return NextResponse.json(
      { projects, nextCursor: posts.length > 20 ? projects.at(-1)?.id : null },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return projectErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await projectUser();
    const parsed = createProjectSchema.safeParse(await req.json());
    if (!parsed.success)
      throw new ProjectError(
        parsed.error.issues[0]?.message || "Check the project details.",
        400,
      );
    const input = parsed.data;
    const project = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR NO KEY UPDATE`;
      const existing = await tx.projectPost.findUnique({
        where: { id: input.id },
      });
      if (existing) {
        if (
          existing.userId !== user.id ||
          existing.title !== input.title ||
          existing.description !== input.description ||
          existing.contactInfo !== input.contactInfo ||
          JSON.stringify(existing.skillsNeeded) !==
            JSON.stringify(input.skillsNeeded)
        )
          throw new ProjectError("This project ID is already in use.", 409);
        return existing;
      }
      const recent = await tx.projectPost.count({
        where: {
          userId: user.id,
          createdAt: { gte: new Date(Date.now() - 3600_000) },
        },
      });
      if (recent >= 5)
        throw new ProjectError(
          "You can post up to 5 projects per hour. Please try later.",
          429,
        );
      return tx.projectPost.create({ data: { ...input, userId: user.id } });
    });
    return NextResponse.json({ project: { id: project.id } });
  } catch (error) {
    return projectErrorResponse(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await projectUser();
    const parsed = updateProjectSchema.safeParse(await req.json());
    if (!parsed.success)
      throw new ProjectError("Check the project details", 400);
    const { id, ...data } = parsed.data;
    const project = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR NO KEY UPDATE`;
      await tx.$queryRaw`SELECT id FROM "ProjectPost" WHERE id = ${id} FOR UPDATE`;
      const owned = await tx.projectPost.findFirst({
        where: { id, userId: user.id, status: { not: "REMOVED" } },
      });
      if (!owned)
        throw new ProjectError(
          "Project not found or removed by moderation",
          404,
        );
      return tx.projectPost.update({ where: { id }, data });
    });
    return NextResponse.json({
      project: { id: project.id },
      message: "Project updated",
    });
  } catch (error) {
    return projectErrorResponse(error);
  }
}
