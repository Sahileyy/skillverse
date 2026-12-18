import { after, NextResponse } from "next/server";
import {
  ChatError,
  chatUserSelect,
  requireChatUser,
  chatErrorResponse,
  getOrCreateConversation,
} from "@/lib/chat";
import { notifyChatUsers } from "@/lib/chat-realtime";
import prisma from "@/lib/prisma";
import { startConversationSchema } from "@/lib/validations/chat";

export async function GET() {
  try {
    const user = await requireChatUser();
    const rows = await prisma.conversation.findMany({
      where: { OR: [{ user1Id: user.id }, { user2Id: user.id }] },
      include: {
        user1: { select: chatUserSelect },
        user2: { select: chatUserSelect },
        messages: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 1 },
        _count: {
          select: {
            messages: { where: { senderId: { not: user.id }, isRead: false } },
          },
        },
      },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    });
    const conversations = rows.map((row) => ({
      id: row.id,
      user: row.user1Id === user.id ? row.user2 : row.user1,
      updatedAt: row.updatedAt,
      lastMessage: row.messages[0] ?? null,
      unreadCount: row._count.messages,
    }));
    return NextResponse.json(
      { conversations, realtimeEnabled: Boolean(process.env.ABLY_API_KEY) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return chatErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireChatUser();
    const input = startConversationSchema.safeParse(await request.json());
    if (!input.success)
      throw new ChatError("Please choose a valid recipient", 400);
    const recipientId = input.data.userId;
    if (recipientId === user.id)
      throw new ChatError("Choose another person to message", 400);
    const recipient = await prisma.user.findUnique({
      where: { id: recipientId },
      select: { id: true },
    });
    if (!recipient) throw new ChatError("This person could not be found", 404);
    const conversation = await prisma.$transaction((tx) =>
      getOrCreateConversation(tx, user.id, recipientId),
    );
    after(() => notifyChatUsers([user.id, recipientId], conversation.id));
    return NextResponse.json({ conversationId: conversation.id });
  } catch (error) {
    return chatErrorResponse(error);
  }
}
