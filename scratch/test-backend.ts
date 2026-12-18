// Real account/auth API checks. Run: node --env-file=.env --import tsx scratch/test-backend.ts
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import prisma from "../lib/prisma";
const origin = process.env.CHAT_TEST_ORIGIN || "http://localhost:3000";
const email = `auth-${randomUUID()}@example.invalid`;
const password = `Test-${randomUUID()}`;
let userId = "";
let cookie = "";
const limitKeys: string[] = [];
async function request(
  path: string,
  method = "GET",
  body?: unknown,
  authenticated = true,
) {
  return fetch(origin + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(authenticated && cookie ? { Cookie: cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  });
}
async function main() {
  assert.equal((await request("/api/admin/stats", "GET", undefined, false)).status, 401);
  assert.equal((await request("/api/auth/register", "POST", {
    name: "Unauthorized admin registration", email, password, role: "ADMIN",
  }, false)).status, 400);
  const invalid = await request(
    "/api/auth/register",
    "POST",
    { name: "Test", email, password: "123456", role: "MENTOR" },
    false,
  );
  assert.equal(invalid.status, 400);
  const register = await request(
    "/api/auth/register",
    "POST",
    { name: "Auth workflow fixture", email, password, role: "MENTOR" },
    false,
  );
  assert.equal(register.status, 201);
  const data = await register.json();
  userId = data.user.id;
  assert.equal(data.user.passwordHash, undefined);
  cookie = register.headers.get("set-cookie")!.split(";")[0];
  assert.match(register.headers.get("set-cookie")!, /HttpOnly/i);
  assert.match(register.headers.get("set-cookie")!, /SameSite=lax/i);
  const record = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  assert(record.passwordHash);
  assert.notEqual(record.passwordHash, password);
  assert.equal((await request("/api/auth/me")).status, 200);
  assert.equal(
    (
      await request(
        "/api/auth/register",
        "POST",
        { name: "Duplicate", email, password, role: "STUDENT" },
        false,
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await request(
        "/api/auth/login",
        "POST",
        { email, password: "Incorrect-test-password" },
        false,
      )
    ).status,
    401,
  );
  const login = await request(
    "/api/auth/login",
    "POST",
    { email: email.toUpperCase(), password },
    false,
  );
  assert.equal(login.status, 200);
  cookie = login.headers.get("set-cookie")!.split(";")[0];
  assert.equal((await login.json()).user.passwordHash, undefined);
  if (process.env.RUN_AI_SMOKE === "1") {
    const assessment = await request("/api/ai/assessment", "POST", {
      skill: "React",
      difficulty: "SIMPLE",
      purpose: "SKILL",
      practice: false,
    });
    assert.equal(assessment.status, 200);
    const quiz = await assessment.json();
    assert(["AI", "PRACTICE"].includes(quiz.source));
    for (const question of quiz.quiz.questions)
      assert.equal(question.correctAnswer, undefined);
    console.log(`AI smoke: assessment source=${quiz.source}`);
    const guidance = await request("/api/ai/career-guidance", "POST", {
      targetRole: "Frontend developer",
    });
    assert([201, 503].includes(guidance.status));
    console.log(`AI smoke: saved career guidance HTTP ${guidance.status}`);
    const advice = await request("/api/ai/validate-skills", "POST", {
      targetRole: "Frontend developer",
      skills: ["React"],
    });
    assert([200, 503].includes(advice.status));
    console.log(`AI smoke: profile suggestions HTTP ${advice.status}`);
  }
  assert.equal((await request("/api/admin/stats")).status, 403);
  await prisma.user.update({ where: { id: userId }, data: { role: "ADMIN" } });
  assert.equal((await request("/api/admin/stats")).status, 200);
  await prisma.user.update({ where: { id: userId }, data: { role: "MENTOR" } });
  assert.equal((await request("/api/admin/stats")).status, 403);
  // An exhausted email bucket must block login before bcrypt, regardless of the password.
  const key = `login-email:${Math.floor(Date.now() / 900000)}:${createHash("sha256").update(email).digest("hex")}`;
  limitKeys.push(key);
  await prisma.requestLimit.upsert({
    where: { key },
    create: { key, count: 10, expiresAt: new Date(Date.now() + 900000) },
    update: { count: 10 },
  });
  assert.equal(
    (await request("/api/auth/login", "POST", { email, password }, false))
      .status,
    429,
  );
  assert.equal((await request("/api/auth/logout", "POST")).status, 200);
  const savedCookie = cookie;
  cookie += "tampered";
  assert.equal((await request("/api/bookings")).status, 401);
  cookie = savedCookie;
  await prisma.user.delete({ where: { id: userId } });
  assert.equal((await request("/api/bookings")).status, 401);
  console.log(
    "PASS real registration/login, password hashing, private HTTP-only cookies, immediate role revocation, shared rate limits and deleted-account rejection",
  );
}
main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await prisma.requestLimit.deleteMany({ where: { key: { in: limitKeys } } });
    await prisma.$disconnect();
  });
