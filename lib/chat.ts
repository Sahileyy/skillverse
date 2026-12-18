import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import prisma from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export async function getOrCreateConversation(
  tx: Prisma.TransactionClient,
  firstId: string,
  secondId: string,
) {
  const [user1Id, user2Id] = [firstId, secondId].sort();
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user1Id} FOR NO KEY UPDATE`;
  const existing = await tx.conversation.findFirst({
    where: {
      OR: [
        { user1Id: firstId, user2Id: secondId },
        { user1Id: secondId, user2Id: firstId },
      ],
    },
  });
  return existing ?? tx.conversation.create({ data: { user1Id, user2Id } });
}

export const chatUserSelect = {
  id: true,
  name: true,
  image: true,
  role: true,
  profile: { select: { headline: true } },
} as const;

export class ChatError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function requireChatUser() {
  const session = await getSession();
  if (!session) throw new ChatError("Please sign in to use messages", 401);
  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { id: true },
  });
  if (!user) throw new ChatError("Please sign in again", 401);
  return user;
}

export async function requireConversation(id: string, userId: string) {
  const conversation = await prisma.conversation.findFirst({
    where: { id, OR: [{ user1Id: userId }, { user2Id: userId }] },
  });
  if (!conversation) throw new ChatError("Conversation not found", 404);
  return conversation;
}

export function chatErrorResponse(error: unknown) {
  if (error instanceof ChatError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status },
    );
  }
  if (error instanceof SyntaxError) {
    return NextResponse.json(
      { error: "Invalid JSON request" },
      { status: 400 },
    );
  }
  console.error("Chat request failed:", error);
  return NextResponse.json(
    { error: "Unable to update messages. Please try again." },
    { status: 500 },
  );
}
