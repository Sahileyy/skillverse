import { SignJWT } from "jose";

export function chatChannel(userId: string) {
  return `chat:user:${userId}`;
}

export async function createChatToken(userId: string) {
  const key = process.env.ABLY_API_KEY;
  if (!key) return null;
  const separator = key.indexOf(":");
  if (separator < 1 || separator === key.length - 1)
    throw new Error("Invalid ABLY_API_KEY format");
  return new SignJWT({
    "x-ably-clientId": userId,
    "x-ably-capability": JSON.stringify({
      [chatChannel(userId)]: ["subscribe"],
    }),
  })
    .setProtectedHeader({
      alg: "HS256",
      typ: "JWT",
      kid: key.slice(0, separator),
    })
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(new TextEncoder().encode(key.slice(separator + 1)));
}

// Only invalidations leave our server; chat text stays in PostgreSQL and authenticated API responses.
// Publishing happens after the database commits. A failed notification must never undo a saved message.
export async function notifyChatUsers(
  userIds: string[],
  conversationId: string,
) {
  const key = process.env.ABLY_API_KEY;
  if (!key) return;
  await Promise.all(
    [...new Set(userIds)].map(async (userId) => {
      try {
        const response = await fetch(
          `https://rest.ably.io/channels/${encodeURIComponent(chatChannel(userId))}/messages?clientType=server`,
          {
            method: "POST",
            headers: {
              Authorization: `Basic ${Buffer.from(key).toString("base64")}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              name: "chat.updated",
              data: { conversationId },
            }),
            signal: AbortSignal.timeout(5000),
            cache: "no-store",
          },
        );
        if (!response.ok)
          console.error(
            `Chat notification failed (HTTP ${response.status}) for conversation ${conversationId}`,
          );
      } catch {
        console.error("Chat notification unavailable", { conversationId });
      }
    }),
  );
}
