# SkillVerse

The internship module is documented in [INTERNSHIPS.md](INTERNSHIPS.md): company approval, internship posting, private applications, company review, storage limits and the additive database upgrade.

A peer mentoring and collaboration app built with Next.js App Router, TypeScript, PostgreSQL, Prisma, Tailwind and the existing UI components.

## Local setup and Vercel

```bash
pnpm install
# Copy .env.example to .env and supply your private values.
# Generate JWT_SECRET with: openssl rand -hex 32
pnpm dev
```

Use Node 22 and the repository's pnpm version. PostgreSQL, `DATABASE_URL`, and a private `JWT_SECRET` of at least 32 characters are required. Never commit `.env`. New passwords need at least 10 characters and must fit bcrypt's 72-byte limit.

For a **new empty database**, create the schema with `pnpm exec prisma db push`.
For an **existing installation using the previous schema**, back it up and apply the additive upgrade once:

```bash
pnpm exec prisma db execute --schema prisma/schema.prisma --file prisma/workflow-upgrade.sql
pnpm exec prisma generate
```

The local development database has already been upgraded. Do not re-run that SQL there. It adds slots, expiring assessment attempts, saved plans, the points ledger, shared request limits, project status and system notices. Existing records are retained. Unverified legacy assessments default to `serverGraded=false` and do not produce credentials. Review the SQL against your production schema before applying it. Restart an already-running dev server after regenerating Prisma.

Set the same environment variables in Vercel, upgrade its database before deployment, and run `pnpm build`. Local `.env` values do not automatically reach Vercel.

## Working workflows

### Free sessions

1. A mentor or student publishes a **free** offering in their studio, then publishes future time slots with a duration.
2. Another learner selects a published slot. The server reserves it as `PENDING` and posts a private system notice. Requests do not instantly confirm a session.
3. The offering owner accepts with an existing supported meeting link and confirms they tested the room, or declines. Both people receive the decision in private Messages.
4. Accepted sessions offer a private meeting link and calendar `.ics` download. Either participant can cancel before the session ends, before attendance confirmations. They can agree on a replacement in chat, cancel, and book another slot.
5. After the end time, each person confirms completion. Only **both** confirmations set `COMPLETED`. Completion is participant attestation, not independent attendance evidence.
6. The learner can submit one review. Real ratings come from these completed-session reviews. Retrying does not create duplicate reviews or XP.

Full time overlaps are checked for both people, including across different offerings and when a mentor is also learning. Deterministic participant locks serialize concurrent reservations and decisions. Request IDs make retries safe. Pending requests reserve the slot until declined/cancelled; owners should review them promptly. Past unaccepted requests are not confirmed or rewarded.

**No payments:** there is no checkout, currency collection, refund, cash balance, discount or XP redemption. New paid offerings are rejected. Legacy paid listings remain stored but are hidden from the public catalog and cannot be booked. Their owner must explicitly choose **Make free & activate**. Legacy bookings without a valid published slot must be declined and rebooked. Generated `meet.google.com/skv-...` URLs are hidden and cannot confirm a session.

### Private realtime chat

Ably carries private update notifications; PostgreSQL holds the message history. Every read/write checks the current session and conversation membership. Browser tokens last 15 minutes and can subscribe only to the signed-in user's channel; browsers cannot publish directly or choose a sender ID. Sends have database-backed rate limits and UUID retry protection. System notices are distinguished from participant messages.

Configure `ABLY_API_KEY` server-side with Publish/Subscribe access limited to `chat:user:*`. Never prefix it with `NEXT_PUBLIC_`. Read receipts require the visible, focused thread. History uses pages of 50. Reconnection reconciles against the database; visible tabs poll if realtime is unavailable. Saved messages survive notification failures. Provider and database quotas still apply; see [Ably's current limits](https://ably.com/docs/platform/pricing/free) before launch.

### Community projects

Real projects, join requests, owner decisions and memberships persist. Owners can edit details and close/reopen recruitment. Learners, including mentors, can request to join another person's open project. Requests need owner approval. Team contact details are visible only to the owner and accepted members. Counts reflect accepted members; no invented capacity or recruitment slots are shown. Decisions and private chat notices commit together. There is no automatic GitHub/Discord provisioning, project contribution verification, or project XP.

### Assessments and roadmaps

Assessments use owned, expiring server-side attempts. The browser receives question text/options only; scores are calculated on the server from submitted choices. Answers/explanations are released after submission. Client scores, verification flags, expired attempts, other users' attempts and changed retries are rejected. Curated practice is clearly labelled and does not produce credentials or XP.

Groq uses supported `openai/gpt-oss-120b` / `openai/gpt-oss-20b` models. `GROQ_MODEL` can override the primary model. The previous Llama model IDs were [retired by Groq](https://console.groq.com/docs/deprecations); supported IDs can change, so consult [Groq model documentation](https://console.groq.com/docs/models). Keys and requests stay on the server. This does not add or upgrade a provider subscription.

“Assessment passed” means passing an AI-generated knowledge quiz. It is not identity verification, professional certification or a proctored test. It does not invent review stars or automatically promote a role. AI-generated answers can be wrong.

Learning plans persist per account. Users can choose labelled starter templates or request Groq suggestions. Milestones start unchecked and save explicit self-reported completion without XP. Mentor links search real offerings rather than invented people. No fabricated hiring percentage or default completed milestone is displayed. Profile advice is labelled as an AI estimate; if the service fails it returns an error instead of a made-up fit score.

### Points and moderation

See [POINTS_SYSTEM.md](POINTS_SYSTEM.md) for the implemented rewards, limits and badge thresholds. Awards and their triggering activity commit together. The ledger records unique reward keys, reasons and amounts; Profile shows the latest 30 entries. Legacy XP is preserved as an explicitly unverified opening balance when the first ledger adjustment happens. Admin corrections require an idempotency ID and a typed audit reason. The admin form retains its ID after a failed request so Retry cannot duplicate the adjustment; a changed payload using the same ID is rejected. Negative corrections cannot make a balance negative.

Users can report public profiles, offerings, projects and messages from their own conversations. Admins review the reported content, hide public posts/projects, cancel unresolved sessions with notices, and manage accounts. Admin load failures show a retry state instead of stale or invented zero statistics. Moderation uses a normal notes field and explicit decision buttons, including in embedded browsers without native prompt support. Admins cannot complete sessions or invent attendance. Removing an offering preserves booking history. Every request reads the current database role; changing or deleting an account invalidates old permissions. Registration/login and AI requests have shared database rate limits. JWT signing has no hardcoded secret fallback.

## What is still an example, external, or limited?

| Area | Honest status |
| --- | --- |
| Homepage | Mentor cards, projects, reviews and statistics now come from database records, with empty/error states. Skill search shortcuts and explanations are editorial content. |
| Practice/templates | Curated quizzes and roadmap templates are learning content, explicitly labelled. They do not impersonate real activity. |
| Historical data | Existing seed/demo accounts, old self-awarded XP and old results are not silently deleted or converted into verified achievements. Review them before public launch. |
| Footer | The contact address is explicitly a demo; social profiles are coming soon, as previously requested. Supply real approved details before launch. |
| Meeting rooms | Mentors supply and test external rooms. URL validation does not establish room existence, attendance, ownership or provider uptime. Calendar files are downloads, not Google Calendar synchronization or invitations. |
| Notifications | Confirmations are in-app Messages. Email/SMS delivery, email ownership verification and self-service password recovery are not configured. |
| Trust/abuse | Participation XP has caps and retry protection. Multiple accounts, collusion, copied quiz answers and dishonest mutual confirmations cannot be fully prevented by these controls. |
| AI | Groq availability and model accuracy are external dependencies. AI guidance does not guarantee a job or demonstrate skill. |
| Operations | Ably, Groq, Neon/PostgreSQL and Vercel quotas, backups, monitoring and production secrets remain deployment responsibilities. |
| Policies | Approved privacy/terms/conduct content is still required for a public launch; no invented legal pages are linked. |

## Verification

With the local server running:

```bash
pnpm exec tsc --noEmit
pnpm lint
pnpm build
node --env-file=.env --import tsx scratch/test-backend.ts
# Optional real provider calls (uses the configured Groq allowance):
RUN_AI_SMOKE=1 node --env-file=.env --import tsx scratch/test-backend.ts
node --env-file=.env --import tsx scratch/test-bookings.ts
node --env-file=.env --import tsx scratch/test-projects.ts
node --env-file=.env --import tsx scratch/test-chat.ts
```

Integration checks create unique isolated accounts and remove only their own records in `finally`. They exercise actual authenticated HTTP endpoints, invalid access, concurrent requests, persistent state and retry protection. Chat also tests live Ably delivery when configured. The booking suite grades deterministic private fixture questions so tests do not rely on AI correctness or spend an AI request for every assertion.

Run these scripts sequentially against the shared development database. Each script already tests simultaneous requests where relevant; starting every script together also creates several independent Prisma connection pools and can exhaust the database. Each Prisma pool defaults to five connections; an explicit `connection_limit` in `DATABASE_URL` overrides this. Transactions allow up to 30 seconds for database work and lock waits; affected client mutations use a longer deadline so a valid transaction is not reported as failed prematurely. This is a timeout budget, not a guarantee of production capacity. Size the deployment connection pool and run a separate load test before launch; see [Prisma connection management](https://www.prisma.io/docs/orm/v6/prisma-client/setup-and-configuration/databases-connections).

## Community component credits

The lightweight UI effects in `components/ui/animated-background.tsx`,
`text-effect.tsx`, and `spotlight.tsx` are simplified adaptations of
[Motion Primitives](https://github.com/ibelick/motion-primitives), discovered on
21st.dev: [Animated Background](https://21st.dev/@ibelick/components/animated-background),
[Text Effect](https://21st.dev/@ibelick/components/text-effect), and
[Spotlight](https://21st.dev/@ibelick/components/spotlight).

They use the existing `motion` dependency. Highlights follow real navigation and
filter state; spotlights are decorative and only track fine pointers. Reduced
motion disables text movement, moving highlights, and spotlight effects. These
changes affect presentation, not booking, project, chat, or XP rules.

The adapted components retain the upstream MIT license:

```text
MIT License

Copyright (c) 2024 ibelick

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
