# Internship module

## The simple flow

```mermaid
flowchart LR
  A[Company registers] --> B[Admin checks company]
  B -->|Approved| C[Company publishes internship]
  B -->|Needs changes| D[Company fixes profile]
  D --> B
  C --> E[Student submits profile + PDF resume]
  E --> F[Applied]
  F --> G[Company manually reviews]
  G --> H[Shortlisted]
  H --> I[Selected]
  G --> J[Rejected]
  H --> J
  F --> K[Student can withdraw]
  H --> K
  I --> K
  J --> K
```

| Person | Where | What they do |
| --- | --- | --- |
| Company | `/company` | Create a separate company account, submit legal details, see review notes, publish/edit/close listings and review applicants. |
| Admin | `/admin` → Companies & Internships | Check companies, approve/reject/suspend with a reason, inspect review history, remove or restore listings. |
| Student | `/internships` | Browse real open opportunities, read terms, complete their profile, consent and submit a PDF. |
| Applicant | `/internships/applications` | See decisions and history, download their submitted resume or withdraw. A student who later switches to mentor keeps access to existing applications. |

There are no seeded companies or internships in the product. Empty screens stay empty until users create real records. Company signup is separate from student/mentor signup. Companies cannot switch learning roles or earn XP. **Applications, posting, shortlisting and selection award no XP.** Hiring decisions do not use XP, private assessment results, AI ranking or automatic rejection.

## Company review

- New companies start **PENDING**. Posting, applicant review and resume downloads require **APPROVED** status.
- An admin must manually check the registration in the appropriate official registry, public company details and the contact person's authority through an independently obtained company contact. The admin records a reason and explicitly confirms these checks. The app does not perform legal verification or send verification emails.
- Changing company details returns the account to pending and closes open listings. After approval, the company explicitly reopens the listings it still wants to offer.
- **REJECTED** companies can correct their details and resubmit. **SUSPENDED** companies need an admin review before editing or accessing applicants again.
- Review reasons are visible to the company. Approval is a platform review, not a guarantee of employment, legal compliance, safety or stipend payment.
- One company owner per account in this version. There are no shared recruiter accounts, invitations or company team permissions.

## Posting and applications

- Listings include responsibilities, skills, eligibility/process, work mode, location, duration (1–52 weeks), monthly stipend/currency and a future deadline within one year. Zero stipend is explicitly shown as **Unpaid**.
- Approved companies may have at most 25 open listings. Expired, closed, removed and unapproved-company listings cannot receive applications. Closing a listing does not erase existing applications or prevent legitimate review.
- Terms may be edited **before the first application**. After that, close the listing and publish a new one to change its terms. This prevents changes to terms after students have applied.
- Applying requires a student account with headline, education and skills, an introduction, a PDF and explicit consent. The server copies the current profile, rather than trusting profile fields supplied by the browser.
- Shared fields: name, account email, headline, education, self-reported skills, GitHub and LinkedIn. Bio, interests, career goal, XP and raw assessment results are not included. Later profile edits do not alter the submitted snapshot.
- Only one application per student per listing. Retries do not duplicate records. A withdrawn application cannot be resubmitted to the same listing.
- Reviews follow **APPLIED → SHORTLISTED → SELECTED**, or rejection from APPLIED/SHORTLISTED. Company decisions require a student-visible note. Final decisions cannot silently be rewritten. A status change is a company decision, not an employment contract or verified attendance.
- Decisions appear in the applicant's dashboard with timestamps and history. The visible dashboard refreshes every 30 seconds and on window focus; Refresh is also available. There is no email, SMS, calendar invitation or push-notification delivery for this module.
- Students may withdraw from any state. Withdrawal deletes the stored profile snapshot, introduction and resume. Status/history remains, and company responses cannot undo withdrawal. Copies a company already downloaded cannot be recalled.
- Applicants can report a concern against the receiving company from a listing. Include the listing title. Reports use the existing admin moderation queue; admins can suspend the company or remove a particular listing.

## Resume privacy and limits

- Only PDFs up to **1 MB** are accepted. The server checks MIME type, extension and PDF header and bounds the complete request body.
- Files live in a separate private database table. They are excluded from all list responses. Authenticated download checks ownership and **current** company approval; admins and other companies cannot download them. Downloads use attachment/no-store/nosniff/sandbox headers.
- Company access stops on suspension, removal of the listing, withdrawal or expiry. The applicant retains their own download while the file exists, including during company suspension.
- Resumes expire **90 days after submission**. Expired downloads are refused immediately. Application-list and upload requests delete expired resume rows; an idle system can retain expired bytes until the next such request. Database backups follow the database operator's retention, not this application deletion schedule.
- The initial implementation uses existing Prisma/PostgreSQL instead of introducing another service. To bound this storage, at most **100 resumes globally** and **10 per applicant** are stored at once. This is about 100 MB of raw PDF data, plus database/index/backup overhead; it is not a promise about a provider's free allowance. Capacity errors are explicit and do not create partial applications.
- For larger usage, move PDF bytes to private object storage, keep ownership checks in the authenticated download route, add malware scanning and scheduled retention cleanup, and revisit quotas. Header checks are **not antivirus scanning**. Downloaded documents remain user-supplied content.
- Limits and authentication reduce abuse; they do not establish a person's identity. Privacy notices, retention policies, registry checks and employment compliance still need an operator's review before a public launch.

## Database upgrade and release

The change adds a COMPANY role and separate company, review, internship, application, status-event and private-resume tables. Existing mentor sessions, community projects, chat and points tables are preserved.

For a database **already using the previous SkillVerse schema**, first take a backup and test the additive upgrade on an isolated branch. Run it **once**, with a direct (non-pooler) connection:

```bash
DATABASE_URL="$DATABASE_URL_UNPOOLED" pnpm exec prisma db execute --schema prisma/schema.prisma --file prisma/internship-upgrade.sql
pnpm exec prisma generate
pnpm build
```

Do not run the upgrade a second time or reset an existing database. For a brand-new empty database, use the project's normal `prisma db push` setup instead of running both SQL upgrades. Apply the upgrade before deploying the new app code. The migration was verified against isolated PostgreSQL 18 and the `dev-internships` Neon branch in SkillVerse's own `skillverse` project. That test branch was created on December 21, 2026 and expires on December 28, 2026. The tested additive upgrade was applied to the production branch on December 21, 2026, before deployment; existing user records were preserved. Existing `.env` files were preserved; the running development server receives its test-branch connection through its process environment. No new API keys or dependencies are required for the initial module.

## Verification

Point both the local server and the test scripts at the **same isolated database**. Never use production data for fixture tests.

```bash
node --env-file=.env --import tsx scratch/test-internships.ts
node --env-file=.env --import tsx scratch/test-backend.ts
node --env-file=.env --import tsx scratch/test-bookings.ts
node --env-file=.env --import tsx scratch/test-projects.ts
node --env-file=.env --import tsx scratch/test-chat.ts
pnpm lint
pnpm exec tsc --noEmit
pnpm build
```

Run suites sequentially. The internship suite refuses remote databases unless you explicitly confirm an isolated test branch with `INTERNSHIP_TEST_DATABASE=isolated`. It creates unique fixtures, exercises authenticated HTTP endpoints and concurrent submissions, then deletes only its own fixture accounts and dependent records. Registration rate limits remain active; repeated full runs within an hour can hit the shared registration limit. Check company approval, one student application, company shortlisting/selection and the student's tracking screen in the browser before release.
