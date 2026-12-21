import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { getSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getOrCreateConversation } from "@/lib/chat";

export const projectPersonSelect = {
  id: true,
  name: true,
  image: true,
} as const;
export class ProjectError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function projectUser() {
  const session = await getSession();
  const user =
    session &&
    (await prisma.user.findUnique({
      where: { id: session.id },
      select: { id: true, role: true },
    }));
  if (!user) throw new ProjectError("Please sign in to continue.", 401);
  if (user.role !== "STUDENT" && user.role !== "MENTOR")
    throw new ProjectError(
      "Use a student or mentor account for community projects.",
      403,
    );
  return user;
}
export function projectErrorResponse(error: unknown) {
  if (error instanceof ProjectError)
    return NextResponse.json(
      { error: error.message },
      { status: error.status },
    );
  if (error instanceof SyntaxError)
    return NextResponse.json(
      { error: "Invalid JSON request." },
      { status: 400 },
    );
  console.error("Community project request failed:", error);
  return NextResponse.json(
    { error: "Unable to save your changes. Please try again." },
    { status: 500 },
  );
}

// The request, decision and its private notice commit together. Stable IDs prevent duplicate notices on retries.
export async function projectNotice(
  tx: Prisma.TransactionClient,
  project: { id: string; title: string; userId: string },
  request: {
    id: string;
    studentId: string;
    message: string | null;
    status: string;
  },
  kind: "requested" | "accepted" | "rejected",
) {
  const conversation = await getOrCreateConversation(
    tx,
    project.userId,
    request.studentId,
  );
  const content =
    kind === "requested"
      ? `Project join request: ${project.title}\n${request.message}\nAwaiting the project owner's decision.`
      : kind === "accepted"
        ? `Join request accepted: ${project.title}\nYou are now a project member. Open Community Projects to see the team's contact details.`
        : `Join request declined: ${project.title}\nThe project owner has reviewed your request.`;
  await tx.message.upsert({
    where: { id: `project:${request.id}:${kind}` },
    create: {
      id: `project:${request.id}:${kind}`,
      conversationId: conversation.id,
      senderId: kind === "requested" ? request.studentId : project.userId,
      content,
      isSystem: true,
    },
    update: {},
  });
  await tx.conversation.update({
    where: { id: conversation.id },
    data: { updatedAt: new Date() },
  });
  return conversation.id;
}
