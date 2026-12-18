// Run against the local server: node --env-file=.env --import tsx scratch/test-projects.ts
// Uses isolated fixtures and removes only its own records afterward.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import prisma from "../lib/prisma";
import { AUTH_COOKIE_NAME, signJWT } from "../lib/auth";
import type {
  CommunityProject,
  ProjectRequest,
} from "../lib/validations/project";

const origin = process.env.CHAT_TEST_ORIGIN || "http://localhost:3000";
const run = randomUUID();
const users: { id: string; cookie: string; email: string }[] = [];
const contact = `private-team-contact-${run}`;
const introduction = "I can help with the TypeScript API and code reviews.";
async function request(
  path: string,
  index: number | null,
  method = "GET",
  data?: unknown,
) {
  return fetch(`${origin}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(index === null ? {} : { Cookie: users[index].cookie }),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
    signal: AbortSignal.timeout(45000),
  });
}
async function json<T>(response: Response, status = 200): Promise<T> {
  assert.equal(
    response.status,
    status,
    `HTTP ${response.status}: ${await response.clone().text()}`,
  );
  return response.json() as Promise<T>;
}
async function projects(index: number | null, view = "all") {
  return json<{ projects: CommunityProject[]; nextCursor: string | null }>(
    await request(`/api/projects?view=${view}`, index),
  );
}
async function main() {
  for (const role of [
    "MENTOR",
    "STUDENT",
    "STUDENT",
    "STUDENT",
    "ADMIN",
  ] as const) {
    const user = await prisma.user.create({
      data: {
        name: `Project Test ${users.length}`,
        email: `project-test-${run}-${users.length}@example.invalid`,
        role,
      },
    });
    const token = await signJWT({
      id: user.id,
      name: user.name,
      email: user.email,
      role,
    });
    users.push({
      id: user.id,
      cookie: `${AUTH_COOKIE_NAME}=${token}`,
      email: user.email,
    });
  }
  await json(await request("/api/projects", null, "POST", {}), 401);
  await json(await request("/api/projects", 4, "POST", {}), 403);
  await json(
    await request("/api/projects", 0, "POST", {
      id: randomUUID(),
      title: "short",
    }),
    400,
  );
  const id = randomUUID();
  const input = {
    id,
    title: `Real project ${run}`,
    description:
      "A real fixture project for testing durable membership and team head approval.",
    skillsNeeded: ["TypeScript", "React", "React"],
    contactInfo: contact,
    userId: users[4].id,
    currentMembers: ["invented"],
  };
  await json(await request("/api/projects", 0, "POST", input));
  await json(await request("/api/projects", 0, "POST", input));
  assert.equal(await prisma.projectPost.count({ where: { id } }), 1);
  assert.equal(
    (await prisma.projectPost.findUniqueOrThrow({ where: { id } })).userId,
    users[0].id,
  );
  await json(await request("/api/projects", 1, "POST", input), 409);
  const publicPage = await projects(null);
  const initial = publicPage.projects.find((project) => project.id === id)!;
  assert.equal(initial.memberCount, 1);
  assert.equal(initial.contactInfo, null);
  assert.deepEqual(initial.skillsNeeded, ["TypeScript", "React"]);
  assert.equal(initial.pendingCount, null);
  const path = `/api/projects/${id}/requests`;
  await json(await request(path, null, "POST", { message: introduction }), 401);
  await json(await request(path, 0, "POST", { message: introduction }), 400);
  await json(await request(path, 1, "POST", { message: "short" }), 400);
  await json(
    await request("/api/projects/missing/requests", 1, "POST", {
      message: introduction,
    }),
    404,
  );
  const joined = await Promise.all([
    request(path, 1, "POST", { message: introduction }),
    request(path, 1, "POST", { message: introduction }),
  ]);
  const first = await json<{ request: { id: string; status: string } }>(
    joined[0],
  );
  await json(joined[1]);
  assert.equal(first.request.status, "PENDING");
  assert.equal(
    await prisma.projectJoinRequest.count({
      where: { projectId: id, studentId: users[1].id },
    }),
    1,
  );
  assert.equal(
    await prisma.message.count({
      where: { id: `project:${first.request.id}:requested` },
    }),
    1,
  );
  await json(await request(path, 1), 404);
  await json(await request(path, 3), 404);
  await json(
    await request(path, 3, "PATCH", {
      requestId: first.request.id,
      status: "ACCEPTED",
    }),
    404,
  );
  const pending = (await projects(1)).projects.find(
    (project) => project.id === id,
  )!;
  assert.equal(pending.myRequest?.status, "PENDING");
  assert.equal(pending.contactInfo, null);
  assert.equal(pending.memberCount, 1);
  const owner = (await projects(0, "mine")).projects.find(
    (project) => project.id === id,
  )!;
  assert.equal(owner.pendingCount, 1);
  assert.equal(owner.contactInfo, contact);
  const publicText = JSON.stringify(await projects(null));
  assert(!publicText.includes(contact));
  assert(!publicText.includes(introduction));
  assert(!publicText.includes(users[1].email));
  const inbox = await json<{ requests: ProjectRequest[] }>(
    await request(path, 0),
  );
  assert.equal(inbox.requests[0].message, introduction);
  const accept = { requestId: first.request.id, status: "ACCEPTED" };
  await json(await request(path, 0, "PATCH", accept));
  await json(await request(path, 0, "PATCH", accept));
  await json(
    await request(path, 0, "PATCH", { ...accept, status: "REJECTED" }),
    409,
  );
  assert.equal(
    await prisma.message.count({
      where: { id: `project:${first.request.id}:accepted` },
    }),
    1,
  );
  const accepted = (await projects(1, "joined")).projects.find(
    (project) => project.id === id,
  )!;
  assert.equal(accepted.myRequest?.status, "ACCEPTED");
  assert.equal(accepted.contactInfo, contact);
  assert.equal(accepted.memberCount, 2);
  assert.equal(
    (await projects(null)).projects.find((project) => project.id === id)!
      .contactInfo,
    null,
  );
  const second = await json<{ request: { id: string } }>(
    await request(path, 2, "POST", {
      message: "I can contribute accessibility testing and documentation.",
    }),
  );
  const race = await Promise.all([
    request(path, 0, "PATCH", {
      requestId: second.request.id,
      status: "ACCEPTED",
    }),
    request(path, 0, "PATCH", {
      requestId: second.request.id,
      status: "REJECTED",
    }),
  ]);
  assert.deepEqual(race.map((response) => response.status).sort(), [200, 409]);
  const final = await prisma.projectJoinRequest.findUniqueOrThrow({
    where: { id: second.request.id },
  });
  assert.equal(
    await prisma.message.count({
      where: {
        id: {
          in: [
            `project:${second.request.id}:accepted`,
            `project:${second.request.id}:rejected`,
          ],
        },
      },
    }),
    1,
  );
  const persisted = (await projects(2)).projects.find(
    (project) => project.id === id,
  )!;
  assert.equal(persisted.myRequest?.status, final.status);
  assert.equal(
    persisted.contactInfo,
    final.status === "ACCEPTED" ? contact : null,
  );
  console.log(
    "PASS persistence, role checks, owner-only review, privacy, pending/accepted membership, notices, retries and concurrent decisions",
  );

  const studentProject = {
    ...input,
    id: randomUUID(),
    title: `Student-led project ${run}`,
  };
  await json(await request("/api/projects", 1, "POST", studentProject));
  await json(
    await request(`/api/projects/${studentProject.id}/requests`, 1, "POST", {
      message: introduction,
    }),
    400,
  );
  const declinePath = `/api/projects/${studentProject.id}/requests`;
  const decline = await json<{ request: { id: string } }>(
    await request(declinePath, 3, "POST", { message: introduction }),
  );
  await json(
    await request(declinePath, 1, "PATCH", {
      requestId: decline.request.id,
      status: "REJECTED",
    }),
  );
  const rejected = (await projects(3)).projects.find(
    (project) => project.id === studentProject.id,
  )!;
  assert.equal(rejected.memberCount, 1);
  assert.equal(rejected.myRequest?.status, "REJECTED");
  assert.equal(rejected.contactInfo, null);
  await json(await request("/api/projects?view=mine", null), 401);
  await json(await request("/api/projects?view=invalid", null), 400);
  await json(await request("/api/projects?cursor=missing", null), 400);
  await json(await request("/api/projects", 2, "PATCH", { id: studentProject.id, title: "Unauthorized overwrite" }), 404);
  await json(await request("/api/projects", 1, "PATCH", { id: studentProject.id, status: "CLOSED" }));
  assert.equal((await prisma.projectPost.findUniqueOrThrow({ where: { id: studentProject.id } })).contactInfo, contact);
  await json(await request(declinePath, 2, "POST", { message: introduction }), 409);
  await json(await request("/api/projects", 1, "PATCH", { id: studentProject.id, status: "OPEN", description: "Updated project description with enough details for a real collaborator." }));
  await json(await request(declinePath, 2, "POST", { message: introduction }));
  console.log("PASS owner editing, closed recruitment, preserved private contact and reopening");
  const fixturePosts = Array.from({ length: 22 }, (_, index) => ({
    id: randomUUID(),
    userId: users[0].id,
    title: `Pagination ${run} ${index}`,
    description: "Fixture for stable database project pagination.",
    skillsNeeded: ["Testing"],
    contactInfo: "",
    createdAt: new Date("2030-01-01T00:00:00Z"),
  }));
  await prisma.projectPost.createMany({ data: fixturePosts });
  const pageOne = await projects(null);
  assert.equal(pageOne.projects.length, 20);
  assert(pageOne.nextCursor);
  const pageTwo = await json<{ projects: CommunityProject[] }>(
    await request(`/api/projects?cursor=${pageOne.nextCursor}`, null),
  );
  assert(
    !pageTwo.projects.some((project) =>
      pageOne.projects.some((other) => other.id === project.id),
    ),
  );
  const searched = await json<{ projects: CommunityProject[] }>(
    await request(
      `/api/projects?q=${encodeURIComponent(studentProject.title)}`,
      null,
    ),
  );
  assert.equal(searched.projects.length, 1);
  assert.equal(searched.projects[0].id, studentProject.id);
  console.log(
    "PASS student-led ownership, decline, no self-join, stable pagination and search",
  );
}
main()
  .catch((cause: unknown) => {
    console.error(
      cause instanceof Error ? cause.message : "Project integration failed",
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.user.deleteMany({
      where: { id: { in: users.map((user) => user.id) } },
    });
    await prisma.$disconnect();
  });
