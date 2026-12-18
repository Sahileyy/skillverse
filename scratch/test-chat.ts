// Run against the local dev server: node --env-file=.env --import tsx scratch/test-chat.ts
// Uses three isolated test accounts and deletes only those accounts in finally.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient, type PubSubClient } from "@ably/pubsub-device";
import prisma from "../lib/prisma";
import { AUTH_COOKIE_NAME, signJWT } from "../lib/auth";
import type {
  ChatConversation,
  ChatMessagePage,
} from "../lib/validations/chat";

const origin = process.env.CHAT_TEST_ORIGIN || "http://localhost:3000";
const run = randomUUID();
const users: {
  id: string;
  email: string;
  name: string;
  role: "STUDENT" | "MENTOR";
  cookie: string;
}[] = [];
const clients: PubSubClient[] = [];

async function request(
  path: string,
  userIndex: number | null,
  method = "GET",
  body?: unknown,
) {
  return fetch(`${origin}/api/chat${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(userIndex === null ? {} : { Cookie: users[userIndex].cookie }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(45_000),
  });
}

async function expectStatus(response: Response, status = 200) {
  assert.equal(
    response.status,
    status,
    `Expected ${status}, got ${response.status}: ${await response.clone().text()}`,
  );
  return response;
}

async function main() {
  for (let i = 0; i < 3; i++) {
    const user = await prisma.user.create({
      data: {
        name: `Chat Integration ${run.slice(0, 8)} ${i}`,
        email: `chat-test-${run}-${i}@example.invalid`,
        role: i === 1 ? "MENTOR" : "STUDENT",
      },
    });
    const token = await signJWT({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });
    users.push({
      ...user,
      role: i === 1 ? "MENTOR" : "STUDENT",
      cookie: `${AUTH_COOKIE_NAME}=${token}`,
    });
  }
  await expectStatus(await request("/conversations", null), 401);
  await expectStatus(await request("/token", null), 401);
  await expectStatus(await request("/users?q=Chat", null), 401);
  await expectStatus(
    await request("/conversations", 0, "POST", { userId: users[0].id }),
    400,
  );
  await expectStatus(
    await request("/conversations", 0, "POST", { userId: "missing-person" }),
    404,
  );
  const responses = await Promise.all([
    request("/conversations", 0, "POST", { userId: users[1].id }),
    request("/conversations", 1, "POST", { userId: users[0].id }),
  ]);
  const created: { conversationId: string }[] = [];
  for (const response of responses)
    created.push(await (await expectStatus(response)).json());
  assert.equal(
    created[0].conversationId,
    created[1].conversationId,
    "Concurrent reverse-pair creation must reuse the same conversation",
  );
  const id = created[0].conversationId;
  const path = `/conversations/${id}/messages`;
  for (const method of ["GET", "POST", "PATCH"]) {
    await expectStatus(
      await request(
        path,
        2,
        method,
        method === "GET"
          ? undefined
          : { id: randomUUID(), content: "Unauthorized", throughId: "missing" },
      ),
      404,
    );
  }
  await expectStatus(
    await request(path, 0, "POST", { id: randomUUID(), content: "   " }),
    400,
  );
  await expectStatus(
    await request(path, 0, "POST", {
      id: randomUUID(),
      content: "x".repeat(4001),
    }),
    400,
  );
  await expectStatus(
    await request(path, 0, "POST", { id: "not-a-uuid", content: "Hello" }),
    400,
  );
  console.log(
    "PASS authentication, membership, validation, concurrent conversation creation",
  );

  const search = await (
    await expectStatus(
      await request(`/users?q=${encodeURIComponent(run.slice(0, 8))}`, 0),
    )
  ).json();
  assert.equal(search.users.length, 2);
  assert.ok(
    search.users.every(
      (user: Record<string, unknown>) =>
        !("email" in user) && !("passwordHash" in user),
    ),
  );

  let client: PubSubClient | undefined;
  if (process.env.ABLY_API_KEY) {
    const response = await expectStatus(await request("/token", 1));
    client = createClient({
      token: await response.text(),
      clientId: users[1].id,
      logLevel: 0,
    });
    clients.push(client);
    const channel = client.channels.get(`chat:user:${users[1].id}`);
    await Promise.race([
      channel.attach(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Ably connect timeout")), 15_000),
      ),
    ]);
    await assert.rejects(
      channel.publish("chat.updated", { conversationId: id }),
      "Browser tokens must not publish",
    );
    await assert.rejects(
      client.channels.get(`chat:user:${users[0].id}`).attach(),
      "Another user's channel must be inaccessible",
    );
    console.log("PASS real Ably authentication and channel permissions");
  }

  const messageId = randomUUID();
  let notification: Promise<void> | null = null;
  if (client) {
    let received = () => {};
    notification = new Promise<void>((resolve) => { received = resolve; });
    // Subscribe before sending; start the delivery deadline only after persistence.
    await client.channels.get(`chat:user:${users[1].id}`).subscribe("chat.updated", (event) => {
      if (event.data.conversationId === id) received();
    });
  }
  const sentResponse = await request(path, 0, "POST", {
    id: messageId,
    content: "Hello in realtime",
    senderId: users[2].id,
  });
  const sent = await (await expectStatus(sentResponse)).json();
  assert.equal(
    sent.message.senderId,
    users[0].id,
    "Sender must come from session",
  );
  if (notification) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        notification,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("No realtime message notification received")), 15_000);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }
  const retried = await (
    await expectStatus(
      await request(path, 0, "POST", {
        id: messageId,
        content: "Hello in realtime",
      }),
    )
  ).json();
  assert.equal(retried.message.id, messageId);
  assert.equal(
    await prisma.message.count({ where: { conversationId: id } }),
    1,
  );
  await expectStatus(
    await request(path, 0, "POST", {
      id: messageId,
      content: "Changed content",
    }),
    409,
  );
  const inbox: { conversations: ChatConversation[] } = await (
    await expectStatus(await request("/conversations", 1))
  ).json();
  assert.equal(inbox.conversations[0].unreadCount, 1);
  const persisted: ChatMessagePage = await (
    await expectStatus(await request(path, 1))
  ).json();
  assert.equal(persisted.messages[0].content, "Hello in realtime");
  await expectStatus(await request(path, 1, "PATCH", { throughId: messageId }));
  assert.equal(
    (await prisma.message.findUniqueOrThrow({ where: { id: messageId } }))
      .isRead,
    true,
  );
  console.log(
    `PASS saved delivery${client ? ", real Ably push" : ""}, idempotent retries, sender integrity, unread counts and read receipts`,
  );

  const timestamp = new Date(Date.now() - 60_000);
  const history = Array.from({ length: 55 }, (_, index) => ({
    id: randomUUID(),
    conversationId: id,
    senderId: users[0].id,
    content: `History message ${index}`,
    createdAt: timestamp,
  }));
  await prisma.message.createMany({ data: history });
  const newest: ChatMessagePage = await (
    await expectStatus(await request(path, 1))
  ).json();
  assert.equal(newest.messages.length, 50);
  assert.ok(newest.nextCursor);
  const older: ChatMessagePage = await (
    await expectStatus(await request(`${path}?before=${newest.nextCursor}`, 1))
  ).json();
  assert.equal(older.messages.length, 6);
  assert.equal(older.nextCursor, null);
  assert.equal(
    new Set(
      [...newest.messages, ...older.messages].map((message) => message.id),
    ).size,
    56,
  );
  await expectStatus(await request(`${path}?before=not-in-this-chat`, 1), 400);
  const boundary = older.messages[2];
  await expectStatus(
    await request(path, 1, "PATCH", { throughId: boundary.id }),
  );
  const read = await prisma.message.findMany({
    where: { conversationId: id, createdAt: timestamp, isRead: true },
    orderBy: { id: "asc" },
  });
  assert.equal(
    read.length,
    3,
    "Read receipt must stop at the displayed message, including equal timestamps",
  );
  console.log(
    "PASS pagination without duplicates, cursor authorization and bounded read receipts",
  );

  // A third account has its own conversation and sender budget.
  const other = await (
    await expectStatus(
      await request("/conversations", 2, "POST", { userId: users[1].id }),
    )
  ).json();
  await prisma.message.createMany({
    data: Array.from({ length: 10 }, () => ({
      conversationId: other.conversationId,
      senderId: users[2].id,
      content: "Rate-limit test",
    })),
  });
  await expectStatus(
    await request(
      `/conversations/${other.conversationId}/messages`,
      2,
      "POST",
      { id: randomUUID(), content: "Too fast" },
    ),
    429,
  );
  await prisma.user.delete({ where: { id: users[2].id } });
  await expectStatus(await request("/token", 2), 401);
  console.log(
    "PASS database-backed send rate limit and deleted-account token denial",
  );
  if (!client)
    console.log("SKIP Ably transport: ABLY_API_KEY is not configured");
}

main()
  .catch((error: unknown) => {
    // Don't print SDK errors or response headers that could contain credentials.
    console.error(error instanceof Error ? error.message : "Chat test failed");
    process.exitCode = 1;
  })
  .finally(async () => {
    clients.forEach((client) => client.close());
    await prisma.user.deleteMany({
      where: { id: { in: users.map((user) => user.id) } },
    });
    await prisma.$disconnect();
  });
