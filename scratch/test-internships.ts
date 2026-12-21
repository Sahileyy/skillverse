// Run only against an isolated test database and a server using the same DATABASE_URL.
// node --env-file=.env --import tsx scratch/test-internships.ts
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Role } from "@prisma/client";
import prisma from "../lib/prisma";
import { AUTH_COOKIE_NAME, signJWT } from "../lib/auth";
import type {
  ApplicationView,
  CompanyView,
  InternshipView,
} from "../lib/validations/internship";

const origin = process.env.CHAT_TEST_ORIGIN || "http://localhost:3000";
const run = randomUUID();
type Actor = { id: string; cookie: string; email: string };
const actors: Actor[] = [];
let checks = 0;
async function request(
  path: string,
  actor: Actor | null,
  method = "GET",
  body?: unknown,
) {
  return fetch(origin + path, {
    method,
    headers: {
      ...(body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...(actor ? { Cookie: actor.cookie } : {}),
    },
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  });
}
async function json<T>(response: Response, status = 200): Promise<T> {
  assert.equal(
    response.status,
    status,
    `Expected ${status}; got ${response.status}: ${await response.clone().text()}`,
  );
  checks++;
  return response.json() as Promise<T>;
}
async function fixture(role: Role, complete = true) {
  const user = await prisma.user.create({
    data: {
      name: `Internship fixture ${actors.length}`,
      email: `internship-${run}-${actors.length}@example.invalid`,
      role,
      profile: {
        create: complete
          ? {
              headline: "Student software developer",
              education: "BSc Computer Science",
              skills: ["TypeScript", "React"],
              bio: "Private bio must not be shared",
              interests: ["Web"],
              careerGoal: "Engineer",
            }
          : {},
      },
    },
  });
  const actor = {
    id: user.id,
    email: user.email,
    cookie: `${AUTH_COOKIE_NAME}=${await signJWT(user)}`,
  };
  actors.push(actor);
  return actor;
}
const companyInput = {
  name: `Internship test company ${run}`,
  website: "https://example.com",
  description:
    "An isolated fixture company for checking approval, private recruitment and real student applications.",
  location: "Kochi, India",
  registrationNumber: "TEST-REGISTRATION-INDIA",
};
const fields = {
  title: "Frontend engineering internship",
  description:
    "Build accessible interfaces, write TypeScript and collaborate with the engineering team with weekly mentoring.",
  skills: ["TypeScript", "React"],
  eligibility:
    "Students with practical React experience. Portfolio discussion followed by a technical interview.",
  durationWeeks: 12,
  workMode: "REMOTE",
  location: "India",
  stipendMonthly: 10000,
  currency: "INR",
  deadline: new Date(Date.now() + 7 * 86400000).toISOString(),
};
function form(
  overrides: {
    consent?: string;
    bytes?: string | Uint8Array;
    type?: string;
    filename?: string;
  } = {},
) {
  const body = new FormData();
  body.set(
    "coverLetter",
    "I have built accessible React projects and would like to contribute to the frontend team.",
  );
  body.set("consent", overrides.consent ?? "yes");
  body.set(
    "resume",
    new Blob(
      [
        overrides.bytes instanceof Uint8Array
          ? new Uint8Array(overrides.bytes)
          : (overrides.bytes ?? "%PDF-1.4\nIsolated resume fixture\n%%EOF"),
      ],
      { type: overrides.type ?? "application/pdf" },
    ),
    overrides.filename ?? "resume.pdf",
  );
  return body;
}
async function company(actor: Actor) {
  return (
    await json<{ company: CompanyView }>(await request("/api/companies", actor))
  ).company;
}
async function listing(actor: Actor, id: string) {
  return (
    await json<{ internship: InternshipView }>(
      await request(`/api/internships/${id}`, actor),
    )
  ).internship;
}
async function registerCompany() {
  const email = `internship-${run}-${actors.length}@example.invalid`;
  const response = await request("/api/companies", null, "POST", {
    company: companyInput,
    contactName: "Company contact",
    email,
    password: `Internship-${randomUUID()}`,
    authorized: true,
  });
  const data = await json<{
    user: { id: string; role: string; passwordHash?: string };
  }>(response, 201);
  assert.equal(data.user.role, "COMPANY");
  assert.equal(data.user.passwordHash, undefined);
  assert.match(response.headers.get("set-cookie")!, /HttpOnly/i);
  const actor = {
    id: data.user.id,
    email,
    cookie: response.headers.get("set-cookie")!.split(";")[0],
  };
  actors.push(actor);
  return actor;
}
async function review(
  admin: Actor,
  actor: Actor,
  status: string,
  reason = "Company identity and contact checked independently.",
) {
  const current = await company(actor);
  return json(
    await request("/api/admin/companies", admin, "PATCH", {
      id: current.id,
      expectedUpdatedAt: current.updatedAt,
      status,
      reason,
      verified: true,
    }),
  );
}
async function decision(
  actor: Actor,
  id: string,
  expectedStatus: string,
  status: string,
  expected = 200,
) {
  return json(
    await request("/api/internship-applications", actor, "PATCH", {
      id,
      expectedStatus,
      status,
      note: `Human-reviewed decision: ${status}. Please see your dashboard for the next step.`,
    }),
    expected,
  );
}
async function main() {
  if (
    !["127.0.0.1", "localhost", "[::1]"].includes(
      new URL(process.env.DATABASE_URL!).hostname,
    ) &&
    process.env.INTERNSHIP_TEST_DATABASE !== "isolated"
  )
    throw new Error(
      "Use an isolated database. For a confirmed Neon test branch, explicitly set INTERNSHIP_TEST_DATABASE=isolated.",
    );
  const admin = await fixture("ADMIN"),
    student = await fixture("STUDENT"),
    other = await fixture("STUDENT"),
    incomplete = await fixture("STUDENT", false),
    mentor = await fixture("MENTOR");
  await json(await request("/api/admin/stats", admin)); // Also checks the server uses this fixture database.
  await json(await request("/api/internships", null));
  await json(await request("/api/internships", null, "POST", {}), 401);
  await json(
    await request("/api/companies", null, "POST", {
      company: { ...companyInput, website: "javascript:alert(1)" },
      contactName: "Contact",
      email: "test@example.invalid",
      password: "strong-test-password",
      authorized: true,
    }),
    400,
  );
  const owner = await registerCompany(),
    outsider = await registerCompany();
  await json(
    await request("/api/auth/register", null, "POST", {
      name: "Company bypass",
      email: `bypass-${run}@example.invalid`,
      password: "strong-test-password",
      role: "COMPANY",
    }),
    400,
  );
  await json(
    await request("/api/profile", owner, "PUT", {
      name: "Promote me",
      role: "MENTOR",
    }),
    403,
  );
  await json(
    await request("/api/ai/assessment", owner, "POST", { skill: "React" }),
    403,
  );
  await json(await request("/api/projects", owner, "POST", {}), 403);
  await json(await request("/api/bookings", owner, "POST", {}), 403);
  await json(await request("/api/mentor/posts", owner, "POST", {}), 400); // Invalid schema is rejected before publishing permission.
  await json(
    await request("/api/mentor/posts", owner, "POST", {
      skillName: "React",
      category: "Frontend",
      title: "Company must not publish mentoring",
      description: "A company cannot publish a learning offering.",
      pricingType: "FREE",
      availability: "Weekends",
    }),
    403,
  );
  await json(await request("/api/admin/companies", owner), 403);
  await json(await request("/api/internships?mine=1", student), 403);
  const id = randomUUID(),
    input = { ...fields, id };
  await json(await request("/api/internships", owner, "POST", input), 403);
  const pending = await company(owner);
  assert.equal(pending.status, "PENDING");
  await json(
    await request("/api/admin/companies", admin, "PATCH", {
      id: pending.id,
      expectedUpdatedAt: pending.updatedAt,
      status: "APPROVED",
      reason: "Checks complete, but attestation is missing.",
    }),
    400,
  );
  await review(admin, owner, "APPROVED");
  await review(admin, outsider, "APPROVED");
  await json(
    await request("/api/internships", owner, "POST", {
      ...input,
      durationWeeks: 0,
    }),
    400,
  );
  await json(
    await request("/api/internships", owner, "POST", {
      ...input,
      deadline: new Date(0).toISOString(),
    }),
    400,
  );
  await json(await request("/api/internships", owner, "POST", input), 201);
  await json(await request("/api/internships", owner, "POST", input), 201);
  await json(
    await request("/api/internships", owner, "POST", {
      ...input,
      stipendMonthly: 999,
    }),
    409,
  );
  await json(await request("/api/internships", outsider, "POST", input), 409);
  assert.equal(await prisma.internship.count({ where: { id } }), 1);
  const publicData = await json<{ internships: InternshipView[] }>(
    await request("/api/internships", null),
  );
  assert(publicData.internships.some((item) => item.id === id));
  assert(!JSON.stringify(publicData).includes("TEST-REGISTRATION"));
  let current = await listing(owner, id);
  await json(
    await request("/api/internships", owner, "PATCH", {
      ...input,
      title: "Updated frontend engineering internship",
      expectedUpdatedAt: current.updatedAt,
    }),
  );
  await json(
    await request("/api/internships", owner, "PATCH", {
      ...input,
      expectedUpdatedAt: current.updatedAt,
    }),
    409,
  );
  current = await listing(owner, id);
  await json(
    await request("/api/internships", outsider, "PATCH", {
      id,
      expectedUpdatedAt: current.updatedAt,
      status: "CLOSED",
    }),
    403,
  );
  const path = `/api/internships/${id}/applications`;
  await json(await request(path, null, "POST", form()), 401);
  await json(await request(path, mentor, "POST", form()), 403);
  await json(await request(path, incomplete, "POST", form()), 400);
  await json(
    await request(path, student, "POST", form({ consent: "no" })),
    400,
  );
  await json(
    await request(path, student, "POST", form({ bytes: "not a PDF" })),
    400,
  );
  await json(
    await request(
      path,
      student,
      "POST",
      form({ bytes: new Uint8Array(1200000) }),
    ),
    413,
  );
  const submitted = await Promise.all([
    request(path, student, "POST", form()),
    request(path, student, "POST", form()),
  ]);
  const [a, retry] = await Promise.all(
    submitted.map((response) =>
      json<{ application: { id: string } }>(response, 201),
    ),
  );
  assert.equal(a.application.id, retry.application.id);
  const applicationId = a.application.id;
  assert.equal(
    await prisma.internshipApplication.count({
      where: { internshipId: id, studentId: student.id },
    }),
    1,
  );
  await json(await request(path, other, "POST", form()), 201);
  await json(await request(path, outsider), 403);
  await json(await request(path, admin), 403);
  await json(await request(path, other), 403);
  const candidates = await json<{ applications: ApplicationView[] }>(
    await request(path, owner),
  );
  assert.equal(candidates.applications.length, 2);
  const snapshot = candidates.applications.find(
    (item) => item.id === applicationId,
  )!.profileSnapshot!;
  assert.equal(snapshot.email, student.email);
  assert(!JSON.stringify(candidates).includes("Private bio"));
  assert(!JSON.stringify(candidates).includes('"xp"'));
  assert(!JSON.stringify(candidates).includes('"bytes"'));
  await json(
    await request("/api/internships", owner, "PATCH", {
      ...input,
      expectedUpdatedAt: current.updatedAt,
    }),
    409,
  );
  const resumePath = `/api/internship-applications/${applicationId}/resume`;
  await json(await request(resumePath, null), 401);
  await json(await request(resumePath, other), 404);
  await json(await request(resumePath, outsider), 404);
  await json(await request(resumePath, admin), 403);
  const download = await request(resumePath, owner);
  assert.equal(download.status, 200);
  assert.match(download.headers.get("content-disposition")!, /attachment/);
  assert.match(download.headers.get("cache-control")!, /no-store/);
  assert((await download.text()).startsWith("%PDF-"));
  await decision(owner, applicationId, "APPLIED", "SELECTED", 409);
  await decision(student, applicationId, "APPLIED", "SHORTLISTED", 403);
  await decision(outsider, applicationId, "APPLIED", "SHORTLISTED", 403);
  await decision(owner, applicationId, "APPLIED", "SHORTLISTED");
  await decision(owner, applicationId, "APPLIED", "SHORTLISTED");
  assert.equal(
    await prisma.applicationEvent.count({
      where: { applicationId, status: "SHORTLISTED" },
    }),
    1,
  );
  await decision(owner, applicationId, "APPLIED", "REJECTED", 409);
  await decision(owner, applicationId, "SHORTLISTED", "SELECTED");
  await decision(owner, applicationId, "SHORTLISTED", "REJECTED", 409);
  const mine = await json<{ applications: ApplicationView[] }>(
    await request("/api/internship-applications", student),
  );
  assert.equal(mine.applications[0].status, "SELECTED");
  assert.equal(mine.applications[0].events.length, 3);
  await review(
    admin,
    owner,
    "SUSPENDED",
    "Suspended for verification follow-up. No new applications.",
  );
  await json(await request(path, owner), 403);
  await json(await request(resumePath, owner), 404);
  assert.equal((await request(resumePath, student)).status, 200);
  await json(await request(path, incomplete, "POST", form()), 400);
  await decision(owner, applicationId, "SHORTLISTED", "SELECTED", 403);
  await json(
    await request("/api/internships", owner, "POST", {
      ...input,
      id: randomUUID(),
    }),
    403,
  );
  await json(
    await request("/api/companies", owner, "PUT", {
      ...companyInput,
      expectedUpdatedAt: (await company(owner)).updatedAt,
    }),
    403,
  );
  await review(admin, owner, "APPROVED");
  current = await listing(owner, id);
  assert.equal(current.status, "CLOSED");
  await json(
    await request("/api/internships", owner, "PATCH", {
      id,
      expectedUpdatedAt: current.updatedAt,
      status: "OPEN",
    }),
  );
  current = await listing(owner, id);
  await json(
    await request("/api/admin/internships", admin, "PATCH", {
      id,
      expectedUpdatedAt: current.updatedAt,
      status: "REMOVED",
      reason: "Listing under manual moderation review.",
    }),
  );
  await json(await request(path, owner), 403);
  await json(await request(resumePath, owner), 404);
  await json(await request(`/api/internships/${id}`, null), 404);
  await json(
    await request("/api/internships", owner, "PATCH", {
      id,
      expectedUpdatedAt: (await listing(owner, id)).updatedAt,
      status: "OPEN",
    }),
    403,
  );
  assert.equal((await request(`/api/internships/${id}`, student)).status, 200);
  await json(
    await request("/api/internship-applications", other, "PATCH", {
      id: applicationId,
      status: "WITHDRAWN",
    }),
    403,
  );
  await json(
    await request("/api/internship-applications", student, "PATCH", {
      id: applicationId,
      status: "WITHDRAWN",
    }),
  );
  await json(
    await request("/api/internship-applications", student, "PATCH", {
      id: applicationId,
      status: "WITHDRAWN",
    }),
  );
  assert.equal(
    await prisma.applicationResume.count({ where: { applicationId } }),
    0,
  );
  assert.equal(
    (
      await prisma.internshipApplication.findUniqueOrThrow({
        where: { id: applicationId },
      })
    ).profileSnapshot,
    null,
  );
  current = await listing(owner, id);
  await json(
    await request("/api/admin/internships", admin, "PATCH", {
      id,
      expectedUpdatedAt: current.updatedAt,
      status: "CLOSED",
      reason: "Review resolved; company can reopen if appropriate.",
    }),
  );
  await json(await request(path, owner));
  const redacted = (
    await json<{ applications: ApplicationView[] }>(await request(path, owner))
  ).applications.find((item) => item.id === applicationId)!;
  assert.equal(redacted.profileSnapshot, null);
  assert.equal(redacted.coverLetter, "");
  const otherApplication = await prisma.internshipApplication.findUniqueOrThrow(
    {
      where: {
        internshipId_studentId: { internshipId: id, studentId: other.id },
      },
    },
  );
  await decision(owner, otherApplication.id, "APPLIED", "REJECTED");
  await decision(owner, otherApplication.id, "APPLIED", "SHORTLISTED", 409);
  await prisma.applicationResume.update({
    where: { applicationId: otherApplication.id },
    data: { expiresAt: new Date(0) },
  });
  await json(
    await request(
      `/api/internship-applications/${otherApplication.id}/resume`,
      owner,
    ),
    404,
  );
  await json(await request("/api/internship-applications", other));
  assert.equal(
    await prisma.applicationResume.count({
      where: { applicationId: otherApplication.id },
    }),
    0,
  );
  // Capacity checks are serialized across applicants and refuse partial applications.
  const quotaStudent = await fixture("STUDENT");
  const companyId = (await company(owner)).id;
  const quotaListingIds = Array.from({ length: 100 }, () => randomUUID());
  await prisma.internship.createMany({
    data: quotaListingIds.map((quotaId) => ({
      ...fields,
      id: quotaId,
      deadline: new Date(fields.deadline),
      companyId,
      status: "CLOSED",
    })),
  });
  const quotaApplicationIds = quotaListingIds.map(() => randomUUID());
  await prisma.internshipApplication.createMany({
    data: quotaListingIds.map((quotaId, index) => ({
      id: quotaApplicationIds[index],
      internshipId: quotaId,
      studentId: other.id,
      coverLetter: "Synthetic quota fixture",
      profileSnapshot: {},
    })),
  });
  await prisma.applicationResume.createMany({
    data: quotaApplicationIds.map((quotaId) => ({
      applicationId: quotaId,
      filename: "resume.pdf",
      bytes: Buffer.from("%PDF-1.4"),
      expiresAt: new Date(Date.now() + 86400000),
    })),
  });
  current = await listing(owner, id);
  await json(
    await request("/api/internships", owner, "PATCH", {
      id,
      status: "OPEN",
      expectedUpdatedAt: current.updatedAt,
    }),
  );
  await json(await request(path, quotaStudent, "POST", form()), 503);
  await prisma.internshipApplication.updateMany({
    where: { id: { in: quotaApplicationIds.slice(0, 10) } },
    data: { studentId: quotaStudent.id },
  });
  await json(await request(path, quotaStudent, "POST", form()), 409);
  assert.equal(
    await prisma.internshipApplication.count({
      where: { internshipId: id, studentId: quotaStudent.id },
    }),
    0,
  );
  await prisma.internship.deleteMany({
    where: { id: { in: quotaListingIds } },
  });
  // Withdrawal wins over a simultaneous reviewer; a reviewer can never restore deleted data.
  const racing = await json<{ application: { id: string } }>(
    await request(path, quotaStudent, "POST", form()),
    201,
  );
  const race = await Promise.all([
    request("/api/internship-applications", owner, "PATCH", {
      id: racing.application.id,
      expectedStatus: "APPLIED",
      status: "SHORTLISTED",
      note: "Synthetic concurrent review decision.",
    }),
    request("/api/internship-applications", quotaStudent, "PATCH", {
      id: racing.application.id,
      status: "WITHDRAWN",
    }),
  ]);
  assert([200, 409].includes(race[0].status));
  assert.equal(race[1].status, 200);
  assert.equal(
    (
      await prisma.internshipApplication.findUniqueOrThrow({
        where: { id: racing.application.id },
      })
    ).status,
    "WITHDRAWN",
  );
  assert.equal(
    await prisma.applicationResume.count({
      where: { applicationId: racing.application.id },
    }),
    0,
  );
  await json(await request(path, quotaStudent, "POST", form()), 201);
  assert.equal(
    (
      await prisma.internshipApplication.findUniqueOrThrow({
        where: { id: racing.application.id },
      })
    ).status,
    "WITHDRAWN",
  );
  const companyBefore = await company(owner);
  await json(
    await request("/api/companies", owner, "PUT", {
      ...companyInput,
      name: "Updated legal test company",
      expectedUpdatedAt: companyBefore.updatedAt,
    }),
  );
  assert.equal((await company(owner)).status, "PENDING");
  assert.equal((await listing(owner, id)).status, "CLOSED");
  await json(
    await request("/api/admin/companies", admin, "PATCH", {
      id: companyBefore.id,
      status: "APPROVED",
      reason: "Old review must not overwrite changed company identity.",
      verified: true,
      expectedUpdatedAt: companyBefore.updatedAt,
    }),
    409,
  );
  await json(
    await request("/api/admin/users", admin, "PATCH", {
      userId: owner.id,
      role: "MENTOR",
    }),
    409,
  );
  assert.equal(
    await prisma.pointEntry.count({
      where: { userId: { in: actors.map((actor) => actor.id) } },
    }),
    0,
  );
  assert(
    (
      await prisma.user.findMany({
        where: { id: { in: actors.map((actor) => actor.id) } },
      })
    ).every((actor) => actor.xp === 0),
  );
  console.log(
    `Internship workflow passed: ${checks} HTTP assertions; approval, posting, uploads, privacy, concurrency, decisions, withdrawal, moderation and XP isolation.`,
  );
}
main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.user.deleteMany({
      where: { id: { in: actors.map((actor) => actor.id) } },
    });
    await prisma.$disconnect();
  });
