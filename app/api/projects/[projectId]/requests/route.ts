import { after, NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { lockParticipants } from "@/lib/points";
import {
  joinProjectSchema,
  decideProjectRequestSchema,
} from "@/lib/validations/project";
import {
  ProjectError,
  projectErrorResponse,
  projectPersonSelect,
  projectUser,
  projectNotice,
} from "@/lib/projects";
import { notifyChatUsers } from "@/lib/chat-realtime";
import { getOrCreateConversation } from "@/lib/chat";

type Context = { params: Promise<{ projectId: string }> };

export async function GET(_req: NextRequest, context: Context) {
  try {
    const user = await projectUser();
    const { projectId } = await context.params;
    const project = await prisma.projectPost.findFirst({
      where: { id: projectId, userId: user.id },
      select: { id: true },
    });
    if (!project) throw new ProjectError("Project not found.", 404);
    const requests = await prisma.projectJoinRequest.findMany({
      where: { projectId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        message: true,
        status: true,
        createdAt: true,
        student: { select: projectPersonSelect },
      },
    });
    return NextResponse.json(
      { requests },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return projectErrorResponse(error);
  }
}

export async function POST(req: NextRequest, context: Context) {
  try {
    const user = await projectUser();
    const { projectId } = await context.params;
    const parsed = joinProjectSchema.safeParse(await req.json());
    if (!parsed.success)
      throw new ProjectError(
        "Explain how you can contribute (10–1500 characters).",
        400,
      );
    const project = await prisma.projectPost.findUnique({
      where: { id: projectId },
      select: { id: true, title: true, userId: true },
    });
    if (!project) throw new ProjectError("Project not found.", 404);
    if (project.userId === user.id)
      throw new ProjectError("You already own this project.", 400);
    const result = await prisma.$transaction(async (tx) => {
      // Use the shared, canonical conversation lock before writing requests or decisions.
      await lockParticipants(tx, [project.userId, user.id]);
      const live = await tx.projectPost.findUniqueOrThrow({
        where: { id: projectId },
      });
      if (live.status !== "OPEN")
        throw new ProjectError(
          "This project is not accepting new requests",
          409,
        );
      await getOrCreateConversation(tx, project.userId, user.id);
      const existing = await tx.projectJoinRequest.findUnique({
        where: { projectId_studentId: { projectId, studentId: user.id } },
      });
      if (existing) return { request: existing, conversationId: null };
      const recent = await tx.projectJoinRequest.count({
        where: {
          studentId: user.id,
          createdAt: { gte: new Date(Date.now() - 3600_000) },
        },
      });
      if (recent >= 20)
        throw new ProjectError(
          "You can send up to 20 project requests per hour. Please try later.",
          429,
        );
      const request = await tx.projectJoinRequest.create({
        data: { projectId, studentId: user.id, message: parsed.data.message },
      });
      const conversationId = await projectNotice(
        tx,
        project,
        request,
        "requested",
      );
      return { request, conversationId };
    });
    if (result.conversationId)
      after(() =>
        notifyChatUsers([user.id, project.userId], result.conversationId!),
      );
    return NextResponse.json({
      request: { id: result.request.id, status: result.request.status },
    });
  } catch (error) {
    return projectErrorResponse(error);
  }
}

export async function PATCH(req: NextRequest, context: Context) {
  try {
    const user = await projectUser();
    const { projectId } = await context.params;
    const parsed = decideProjectRequestSchema.safeParse(await req.json());
    if (!parsed.success)
      throw new ProjectError("Choose a valid request and decision.", 400);
    const project = await prisma.projectPost.findFirst({
      where: { id: projectId, userId: user.id },
      select: { id: true, title: true, userId: true },
    });
    const request =
      project &&
      (await prisma.projectJoinRequest.findFirst({
        where: { id: parsed.data.requestId, projectId },
      }));
    if (!project || !request) throw new ProjectError("Request not found.", 404);
    const result = await prisma.$transaction(async (tx) => {
      await lockParticipants(tx, [project.userId, request.studentId]);
      const live = await tx.projectPost.findUniqueOrThrow({
        where: { id: projectId },
      });
      if (live.status === "REMOVED")
        throw new ProjectError("Project removed by moderation", 409);
      await getOrCreateConversation(tx, project.userId, request.studentId);
      await tx.$queryRaw`SELECT id FROM "ProjectJoinRequest" WHERE id = ${request.id} FOR UPDATE`;
      const current = await tx.projectJoinRequest.findUniqueOrThrow({
        where: { id: request.id },
      });
      if (current.status !== "PENDING") {
        if (current.status !== parsed.data.status)
          throw new ProjectError(
            "This request has already been decided. Refresh to see its status.",
            409,
          );
        return { request: current, conversationId: null };
      }
      const updated = await tx.projectJoinRequest.update({
        where: { id: request.id },
        data: { status: parsed.data.status },
      });
      const conversationId = await projectNotice(
        tx,
        project,
        updated,
        updated.status === "ACCEPTED" ? "accepted" : "rejected",
      );
      return { request: updated, conversationId };
    });
    if (result.conversationId)
      after(() =>
        notifyChatUsers([user.id, request.studentId], result.conversationId!),
      );
    return NextResponse.json({
      request: { id: result.request.id, status: result.request.status },
    });
  } catch (error) {
    return projectErrorResponse(error);
  }
}
