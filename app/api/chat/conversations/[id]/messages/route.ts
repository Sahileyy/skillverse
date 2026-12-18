import { after, NextRequest, NextResponse } from "next/server";
import {
  ChatError,
  requireChatUser,
  requireConversation,
  chatErrorResponse,
} from "@/lib/chat";
import { notifyChatUsers } from "@/lib/chat-realtime";
import prisma from "@/lib/prisma";
import { readMessagesSchema, sendMessageSchema } from "@/lib/validations/chat";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: Context) {
  try {
    const user = await requireChatUser();
    const { id } = await context.params;
    await requireConversation(id, user.id);
    const cursorId = request.nextUrl.searchParams.get("before");
    const cursor = cursorId
      ? await prisma.message.findFirst({
          where: { id: cursorId, conversationId: id },
        })
      : null;
    if (cursorId && !cursor) throw new ChatError("Invalid message cursor", 400);
    const rows = await prisma.message.findMany({
      where: {
        conversationId: id,
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: cursor.createdAt } },
                { createdAt: cursor.createdAt, id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 51,
    });
    const messages = rows.slice(0, 50).reverse();
    return NextResponse.json(
      { messages, nextCursor: rows.length > 50 ? messages[0].id : null },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return chatErrorResponse(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const user = await requireChatUser();
    const { id } = await context.params;
    const conversation = await requireConversation(id, user.id);
    const input = sendMessageSchema.safeParse(await request.json());
    if (!input.success)
      throw new ChatError(
        input.error.issues[0]?.message ?? "Invalid message",
        400,
      );
    const message = await prisma.$transaction(async (tx) => {
      // Serialize sends by this user across Vercel instances, including retries with the same ID.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR NO KEY UPDATE`;
      const existing = await tx.message.findUnique({
        where: { id: input.data.id },
      });
      if (existing) {
        if (
          existing.senderId !== user.id ||
          existing.conversationId !== id ||
          existing.content !== input.data.content
        ) {
          throw new ChatError("This message ID is already in use", 409);
        }
        return existing;
      }
      const recent = await tx.message.count({
        where: {
          senderId: user.id,
          createdAt: { gte: new Date(Date.now() - 10_000) },
        },
      });
      if (recent >= 10)
        throw new ChatError(
          "Please wait a few seconds before sending more messages",
          429,
        );
      const saved = await tx.message.create({
        data: { ...input.data, conversationId: id, senderId: user.id },
      });
      await tx.conversation.update({
        where: { id },
        data: { updatedAt: new Date() },
      });
      return saved;
    });
    after(() =>
      notifyChatUsers([conversation.user1Id, conversation.user2Id], id),
    );
    return NextResponse.json({ message });
  } catch (error) {
    return chatErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const user = await requireChatUser();
    const { id } = await context.params;
    const conversation = await requireConversation(id, user.id);
    const input = readMessagesSchema.safeParse(await request.json());
    if (!input.success) throw new ChatError("Invalid read receipt", 400);
    const through = await prisma.message.findFirst({
      where: { id: input.data.throughId, conversationId: id },
    });
    if (!through) throw new ChatError("Message not found", 404);
    const result = await prisma.message.updateMany({
      where: {
        conversationId: id,
        senderId: { not: user.id },
        isRead: false,
        OR: [
          { createdAt: { lt: through.createdAt } },
          { createdAt: through.createdAt, id: { lte: through.id } },
        ],
      },
      data: { isRead: true },
    });
    if (result.count)
      after(() =>
        notifyChatUsers([conversation.user1Id, conversation.user2Id], id),
      );
    return NextResponse.json({ success: true });
  } catch (error) {
    return chatErrorResponse(error);
  }
}
