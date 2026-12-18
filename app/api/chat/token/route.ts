import { requireChatUser, chatErrorResponse } from "@/lib/chat";
import { createChatToken } from "@/lib/chat-realtime";

export async function GET() {
  try {
    const user = await requireChatUser();
    const token = await createChatToken(user.id);
    if (!token)
      return Response.json(
        { error: "Live updates are not configured" },
        { status: 503 },
      );
    return new Response(token, {
      headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" },
    });
  } catch (error) {
    return chatErrorResponse(error);
  }
}
