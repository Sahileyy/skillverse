// Run with a local server: node --env-file=.env --import tsx scratch/test-bookings.ts
// Isolated fixtures exercise authorization, concurrency, grading, points and learning state.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import prisma from "../lib/prisma";
import { AUTH_COOKIE_NAME, signJWT } from "../lib/auth";
import type { BookingItem, SessionSlotItem } from "../lib/validations/booking";
import type { GroqCareerGuidance } from "../lib/groq";
const origin = process.env.CHAT_TEST_ORIGIN || "http://localhost:3000";
const run = randomUUID();
const users: { id: string; cookie: string }[] = [];
async function request(
  path: string,
  who: number | null,
  method = "GET",
  data?: unknown,
) {
  return fetch(origin + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(who === null ? {} : { Cookie: users[who].cookie }),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
    signal: AbortSignal.timeout(45000),
  });
}
async function json<T = Record<string, unknown>>(
  response: Response,
  status = 200,
): Promise<T> {
  assert.equal(
    response.status,
    status,
    `HTTP ${response.status}: ${await response.clone().text()}`,
  );
  return response.json() as Promise<T>;
}
const url = "https://meet.google.com/abc-defg-hij"; // Validator fixture, not a generated/live room.
const start = new Date(Date.now() + 86400000);
const end = new Date(start.getTime() + 3600000);
async function main() {
  for (const role of [
    "STUDENT",
    "STUDENT",
    "MENTOR",
    "MENTOR",
    "ADMIN",
  ] as const) {
    const user = await prisma.user.create({
      data: {
        email: `${run}-${users.length}@workflow.example`,
        name: `Workflow ${users.length}`,
        role,
        profile: {
          create: {
            headline: "Workflow fixture",
            skills: ["React"],
            mentorLevel: "Fake legacy certification",
            mentorScore: 100,
          },
        },
      },
    });
    users.push({
      id: user.id,
      cookie: `${AUTH_COOKIE_NAME}=${await signJWT({ id: user.id, name: user.name, email: user.email, role })}`,
    });
  }
  const post = await prisma.post.create({
    data: {
      userId: users[2].id,
      title: "Workflow test offering",
      description: "Isolated integration fixture",
      skillName: "React",
      category: "Frontend",
      pricingType: "FREE",
      availability: "Published time slots",
    },
  });
  const otherPost = await prisma.post.create({
    data: {
      userId: users[3].id,
      title: "Second workflow offering",
      description: "Isolated integration fixture",
      skillName: "React",
      category: "Frontend",
      pricingType: "FREE",
    },
  });
  const paid = await prisma.post.create({
    data: {
      userId: users[2].id,
      title: "Legacy paid fixture",
      description: "Not publicly bookable",
      skillName: "React",
      category: "Frontend",
      pricingType: "PAID",
      priceAmount: 500,
    },
  });
  const slotInput = {
    postId: post.id,
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
  };
  await json(await request("/api/bookings", null, "POST", {}), 401);
  await json(await request("/api/bookings/slots", 0, "POST", slotInput), 404);
  const { slot } = await json<{ slot: SessionSlotItem }>(
    await request("/api/bookings/slots", 2, "POST", slotInput),
    201,
  );
  await json(
    await request("/api/bookings/slots", 2, "POST", {
      ...slotInput,
      startsAt: new Date(start.getTime() + 1800000).toISOString(),
    }),
    409,
  );
  const { slot: otherSlot } = await json<{ slot: SessionSlotItem }>(
    await request("/api/bookings/slots", 3, "POST", {
      ...slotInput,
      postId: otherPost.id,
      startsAt: new Date(start.getTime() + 1800000).toISOString(),
      endsAt: new Date(end.getTime() + 1800000).toISOString(),
    }),
    201,
  );
  await json(
    await request("/api/bookings", 0, "POST", {
      id: randomUUID(),
      postId: paid.id,
      slotId: slot.id,
    }),
    409,
  );
  const ids = [randomUUID(), randomUUID()];
  const race = await Promise.all(
    [0, 1].map((who) =>
      request("/api/bookings", who, "POST", {
        id: ids[who],
        postId: post.id,
        slotId: slot.id,
      }),
    ),
  );
  assert.deepEqual(race.map((response) => response.status).sort(), [200, 409]);
  const winner = race[0].status === 200 ? 0 : 1;
  const loser = 1 - winner;
  const { booking } = await json<{ booking: BookingItem }>(race[winner]);
  const retry = await json<{ booking: BookingItem }>(
    await request("/api/bookings", winner, "POST", {
      id: ids[winner],
      postId: post.id,
      slotId: slot.id,
    }),
  );
  assert.equal(retry.booking.id, booking.id);
  assert.equal(
    await prisma.message.count({
      where: { id: `booking:${booking.id}:requested`, isSystem: true },
    }),
    1,
  );
  await json(
    await request("/api/bookings", winner, "POST", {
      id: randomUUID(),
      postId: otherPost.id,
      slotId: otherSlot.id,
    }),
    409,
  );
  await json(
    await request(`/api/bookings/slots?id=${slot.id}`, 2, "DELETE"),
    409,
  );
  await json(
    await request("/api/bookings", winner, "PATCH", {
      bookingId: booking.id,
      status: "ACCEPTED",
      meetingUrl: url,
      meetingReady: true,
    }),
    403,
  );
  await json(
    await request("/api/bookings", loser, "PATCH", {
      bookingId: booking.id,
      status: "CANCELLED",
    }),
    404,
  );
  await json(
    await request("/api/bookings", 2, "PATCH", {
      bookingId: booking.id,
      status: "ACCEPTED",
      meetingUrl: "https://meet.google.com/skv-fake",
      meetingReady: true,
    }),
    400,
  );
  await json(
    await request("/api/bookings", 2, "PATCH", {
      bookingId: booking.id,
      status: "ACCEPTED",
      meetingUrl: url,
    }),
    400,
  );
  await json(
    await request("/api/bookings", 2, "PATCH", {
      bookingId: booking.id,
      status: "ACCEPTED",
      meetingUrl: url,
      meetingReady: true,
    }),
  );
  await json(
    await request("/api/bookings", 2, "PATCH", {
      bookingId: booking.id,
      status: "COMPLETED",
    }),
    409,
  );
  await json(
    await request("/api/bookings/reviews", winner, "POST", {
      bookingId: booking.id,
      rating: 5,
      comment: "An early review must be rejected",
    }),
    409,
  );
  const calendar = await request(
    `/api/bookings/calendar?id=${booking.id}`,
    winner,
  );
  assert.equal(calendar.status, 200);
  assert.match(await calendar.text(), /BEGIN:VEVENT/);
  await json(
    await request(`/api/bookings/calendar?id=${booking.id}`, loser),
    404,
  );
  // Move only this test booking into the past to exercise attendance without waiting.
  await prisma.booking.update({
    where: { id: booking.id },
    data: {
      scheduledAt: new Date(Date.now() - 7200000),
      endsAt: new Date(Date.now() - 3600000),
    },
  });
  const one = await json<{ booking: BookingItem }>(
    await request("/api/bookings", winner, "PATCH", {
      bookingId: booking.id,
      status: "COMPLETED",
    }),
  );
  assert.equal(one.booking.status, "ACCEPTED");
  assert.equal(
    (await prisma.user.findUniqueOrThrow({ where: { id: users[winner].id } }))
      .xp,
    0,
  );
  await json(
    await request("/api/admin/bookings", 4, "PATCH", {
      bookingId: booking.id,
      status: "COMPLETED",
    }),
    400,
  );
  const complete = await Promise.all(
    [0, 1, 2].map(() =>
      request("/api/bookings", 2, "PATCH", {
        bookingId: booking.id,
        status: "COMPLETED",
      }),
    ),
  );
  for (const response of complete)
    assert.equal(
      (await json<{ booking: BookingItem }>(response)).booking.status,
      "COMPLETED",
    );
  assert.equal(
    (await prisma.user.findUniqueOrThrow({ where: { id: users[winner].id } }))
      .xp,
    20,
  );
  assert.equal(
    (await prisma.user.findUniqueOrThrow({ where: { id: users[2].id } })).xp,
    30,
  );
  const review = {
    bookingId: booking.id,
    rating: 1,
    comment: "Honest fixture review: XP must not depend on a positive rating.",
  };
  for (const response of await Promise.all(
    [0, 1].map(() => request("/api/bookings/reviews", winner, "POST", review)),
  ))
    await json(response);
  assert.equal(
    await prisma.review.count({ where: { bookingId: booking.id } }),
    1,
  );
  assert.equal(
    (await prisma.user.findUniqueOrThrow({ where: { id: users[winner].id } }))
      .xp,
    25,
  );
  await json(
    await request("/api/bookings/reviews", winner, "POST", {
      ...review,
      rating: 5,
    }),
    409,
  );
  await json(
    await request("/api/bookings/reviews", loser, "POST", review),
    404,
  );
  console.log(
    "PASS: booking concurrency, ownership, links, calendar, dual completion, review and XP idempotency",
  );
  // A real cancellation reopens the slot. Mentors may also learn from other mentors.
  const { booking: cancelBooking } = await json<{ booking: BookingItem }>(
    await request("/api/bookings", 2, "POST", {
      id: randomUUID(),
      postId: otherPost.id,
      slotId: otherSlot.id,
    }),
  );
  await json(
    await request("/api/admin/bookings", 4, "PATCH", {
      bookingId: cancelBooking.id,
      status: "CANCELLED",
    }),
  );
  assert.equal(
    await prisma.message.count({
      where: { id: `booking:${cancelBooking.id}:cancelled`, isSystem: true },
    }),
    1,
  );
  const { slots } = await json<{ slots: SessionSlotItem[] }>(
    await request(`/api/bookings/slots?postId=${otherPost.id}`, null),
  );
  assert(slots.some((value) => value.id === otherSlot.id));
  // Declines and student cancellations release availability without granting XP.
  for (const status of ["REJECTED", "CANCELLED"] as const) {
    const { booking: pending } = await json<{ booking: BookingItem }>(
      await request("/api/bookings", loser, "POST", {
        id: randomUUID(), postId: otherPost.id, slotId: otherSlot.id,
      }),
    );
    const responder = status === "REJECTED" ? 3 : loser;
    for (let retry = 0; retry < 2; retry++) {
      const result = await json<{ booking: BookingItem }>(
        await request("/api/bookings", responder, "PATCH", { bookingId: pending.id, status }),
      );
      assert.equal(result.booking.status, status);
    }
    await json(await request("/api/bookings", 3, "PATCH", {
      bookingId: pending.id, status: "ACCEPTED", meetingUrl: url, meetingReady: true,
    }), 409);
    assert.equal(await prisma.message.count({ where: {
      id: `booking:${pending.id}:${status === "REJECTED" ? "rejected" : "cancelled"}`, isSystem: true,
    } }), 1);
  }
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: users[loser].id } })).xp, 0);
  await json(await request("/api/mentor/posts", 2, "POST", {
    title: "Payment is not supported", description: "A paid offering must not be published.",
    skillName: "React", category: "Frontend", pricingType: "PAID", priceAmount: 100,
    availability: "Published slots",
  }), 400);
  console.log("PASS: mentor decline, student cancellation, released slots, duplicate notices and paid publishing blocked");
  // A private assessment fixture tests grading independently of an external AI service.
  const quiz = {
    skillName: "Concurrency fixture",
    difficulty: "MEDIUM",
    questions: [1, 2, 3, 4, 5].map((id) => ({
      id,
      question: `Question ${id} for grading`,
      options: ["Wrong", "Correct", "Also wrong"],
      correctAnswer: 1,
      explanation: "The second option is correct for this fixture.",
    })),
  };
  const attempt = await prisma.assessmentAttempt.create({
    data: {
      userId: users[0].id,
      skillName: quiz.skillName,
      difficulty: "MEDIUM",
      purpose: "SKILL",
      source: "AI",
      quiz,
      expiresAt: new Date(Date.now() + 1800000),
    },
  });
  const answers = { "1": 1, "2": 1, "3": 1, "4": 1, "5": 1 };
  await json(
    await request("/api/assessment/submit", 0, "POST", {
      skillName: "React",
      score: 100,
      isVerified: true,
    }),
    400,
  );
  await json(
    await request("/api/assessment/submit", 1, "POST", {
      attemptId: attempt.id,
      answers,
    }),
    404,
  );
  await json(
    await request("/api/assessment/submit", 0, "POST", {
      attemptId: attempt.id,
      answers: { ...answers, "1": 4 },
    }),
    400,
  );
  const results = await Promise.all(
    [0, 1, 2].map(() =>
      request("/api/assessment/submit", 0, "POST", {
        attemptId: attempt.id,
        answers,
      }),
    ),
  );
  let awarded = 0;
  for (const response of results) {
    const data = await json<{
      assessment: { score: number };
      xpAwarded: number;
    }>(response);
    assert.equal(data.assessment.score, 100);
    awarded += data.xpAwarded;
  }
  assert.equal(awarded, 10);
  assert.equal(
    await prisma.skillAssessment.count({ where: { userId: users[0].id } }),
    1,
  );
  await json(
    await request("/api/assessment/submit", 0, "POST", {
      attemptId: attempt.id,
      answers: { ...answers, "1": 0 },
    }),
    409,
  );
  const expired = await prisma.assessmentAttempt.create({
    data: {
      userId: users[0].id,
      skillName: "Expired",
      difficulty: "MEDIUM",
      purpose: "SKILL",
      source: "AI",
      quiz,
      expiresAt: new Date(0),
    },
  });
  await json(
    await request("/api/assessment/submit", 0, "POST", {
      attemptId: expired.id,
      answers,
    }),
    410,
  );
  const practice = await json<{
    attemptId: string;
    source: string;
    quiz: {
      questions: {
        id: number;
        options: string[];
        correctAnswer?: number;
        explanation?: string;
      }[];
    };
  }>(
    await request("/api/ai/assessment", 1, "POST", {
      skill: "React",
      difficulty: "MEDIUM",
      practice: true,
      purpose: "SKILL",
    }),
  );
  assert.equal(practice.source, "PRACTICE");
  for (const question of practice.quiz.questions) {
    assert.equal(question.correctAnswer, undefined);
    assert.equal(question.explanation, undefined);
  }
  const practiceResult = await json<{
    xpAwarded: number;
    assessment: { isVerified: boolean };
  }>(
    await request("/api/assessment/submit", 1, "POST", {
      attemptId: practice.attemptId,
      answers: Object.fromEntries(
        practice.quiz.questions.map((question) => [question.id, 0]),
      ),
    }),
  );
  assert.equal(practiceResult.xpAwarded, 0);
  assert.equal(practiceResult.assessment.isVerified, false);
  console.log(
    "PASS: no client scores, hidden answer keys, owned expiring attempts, concurrent server grading and no practice credentials",
  );
  const profile = {
    name: "Fixture updated",
    education: "Fixture college",
    skills: ["React"],
    interests: ["Mentoring"],
    careerGoal: "Learn frontend",
    image: "https://example.com/photo.png",
  };
  const before = (
    await prisma.user.findUniqueOrThrow({ where: { id: users[0].id } })
  ).xp;
  for (const response of await Promise.all(
    [0, 1].map(() => request("/api/profile", 0, "PUT", profile)),
  )) {
    const body = await json<{ user: Record<string, unknown> }>(response);
    assert.equal(body.user.passwordHash, undefined);
  }
  assert.equal(
    (await prisma.user.findUniqueOrThrow({ where: { id: users[0].id } })).xp,
    before + 20,
  );
  await json(
    await request("/api/profile", 0, "PUT", {
      name: "Fixture updated",
      careerGoal: "New goal",
    }),
  );
  const persisted = await prisma.user.findUniqueOrThrow({
    where: { id: users[0].id },
    include: { profile: true },
  });
  assert.deepEqual(persisted.profile?.skills, ["React"]);
  assert.equal(persisted.image, profile.image);
  const adjustment = {
    userId: users[0].id,
    xpDelta: 3,
    requestId: randomUUID(),
    reason: "Integration fixture correction",
  };
  await json(await request("/api/admin/users", 0, "PATCH", adjustment), 403);
  for (let i = 0; i < 2; i++)
    await json(await request("/api/admin/users", 4, "PATCH", adjustment));
  await json(
    await request("/api/admin/users", 4, "PATCH", {
      ...adjustment,
      xpDelta: 4,
    }),
    409,
  );
  // A retry of a negative adjustment must succeed even if applying it again would go below zero.
  const balanceBeforeCorrection = (
    await prisma.user.findUniqueOrThrow({ where: { id: users[0].id } })
  ).xp;
  const correction = {
    ...adjustment,
    requestId: randomUUID(),
    xpDelta: -balanceBeforeCorrection,
    reason: "Fixture balance correction test",
  };
  await json(await request("/api/admin/users", 4, "PATCH", correction));
  await json(await request("/api/admin/users", 4, "PATCH", correction));
  assert.equal(
    (await prisma.user.findUniqueOrThrow({ where: { id: users[0].id } })).xp,
    0,
  );
  await json(
    await request("/api/admin/users", 4, "PATCH", {
      ...adjustment,
      requestId: randomUUID(),
      xpDelta: balanceBeforeCorrection,
      reason: "Restore fixture balance after correction",
    }),
  );
  await json(
    await request("/api/admin/posts", 4, "PATCH", {
      postId: paid.id,
      status: "ACTIVE",
    }),
    409,
  );
  await json(
    await request("/api/admin/posts", 4, "PATCH", {
      postId: "missing-fixture",
      status: "PAUSED",
    }),
    404,
  );
  await json(
    await request("/api/admin/posts", 4, "PATCH", {
      postId: 123,
      status: "PAUSED",
    }),
    400,
  );
  const account = await prisma.user.findUniqueOrThrow({
    where: { id: users[0].id },
  });
  const ledger = await prisma.pointEntry.aggregate({
    where: { userId: account.id },
    _sum: { amount: true },
  });
  assert.equal(account.xp, ledger._sum.amount);
  const { plan } = await json<{
    plan: { id: string; guidance: GroqCareerGuidance };
  }>(
    await request("/api/ai/career-guidance", 0, "POST", {
      targetRole: "Frontend",
      template: "fullstack",
    }),
    201,
  );
  const progress = {
    pathwayId: plan.id,
    milestoneId: plan.guidance.milestones[0].id,
    completed: true,
  };
  await json(
    await request("/api/roadmap/milestone-toggle", 1, "POST", progress),
    404,
  );
  await json(
    await request("/api/roadmap/milestone-toggle", 0, "POST", {
      ...progress,
      milestoneId: "forged",
    }),
    404,
  );
  for (const completed of [true, true, false, true])
    await json(
      await request("/api/roadmap/milestone-toggle", 0, "POST", {
        ...progress,
        completed,
      }),
    );
  assert.equal(
    (await prisma.user.findUniqueOrThrow({ where: { id: account.id } })).xp,
    account.xp,
  );
  assert(
    (
      await json<{ plans: { id: string }[] }>(
        await request("/api/ai/career-guidance", 0),
      )
    ).plans.some((value) => value.id === plan.id),
  );
  const publicData = await json<{
    posts: {
      id: string;
      user: { email?: string; profile: { mentorLevel?: string } | null };
    }[];
  }>(await request(`/api/posts?q=Workflow`, null));
  assert(!publicData.posts.some((value) => value.id === paid.id));
  for (const value of publicData.posts) {
    assert.equal(value.user.email, undefined);
    assert.notEqual(
      value.user.profile?.mentorLevel,
      "Fake legacy certification",
    );
  }
  const message = await prisma.message.findUniqueOrThrow({
    where: { id: `booking:${booking.id}:requested` },
  });
  await json(
    await request("/api/reports", loser, "POST", {
      targetType: "MESSAGE",
      targetId: message.id,
      reason: "Unauthorized conversation report",
    }),
    404,
  );
  const report = await json<{ reportId: string }>(
    await request("/api/reports", 0, "POST", {
      targetType: "POST",
      targetId: post.id,
      reason: "Test moderation of a public offering",
    }),
  );
  await json(
    await request("/api/admin/reports", 4, "PATCH", {
      reportId: report.reportId,
      status: "RESOLVED",
      hideTarget: true,
    }),
  );
  await json(
    await request("/api/mentor/posts", 2, "PATCH", {
      id: post.id,
      status: "ACTIVE",
    }),
    409,
  );
  // Deleted accounts cannot keep using a previously signed session cookie.
  await prisma.user.delete({ where: { id: users[1].id } });
  await json(await request("/api/bookings", 1), 401);
  console.log(
    "PASS: private profiles, one-time rewards, audited admin adjustments, owned saved roadmaps, no checkbox XP, public privacy and moderation",
  );
}
main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.user.deleteMany({
      where: { id: { in: users.map((user) => user.id) } },
    });
    await prisma.$disconnect();
  });
