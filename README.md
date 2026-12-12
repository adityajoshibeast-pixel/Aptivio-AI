# Aptivio AI

**Discover. Develop. Advance.**

An intelligent career & opportunity intelligence platform designed to help students, freshers, professionals, freelancers, and job seekers discover suitable opportunities and improve their career prospects.

> **Current Phase:** Phase 5 — Opportunity Radar (API, dashboard, provider adapters, and Vercel Cron endpoint implemented; not deployed). **Phase 4:** ACCEPTED (M1–M7 complete)

## Phase 4 Milestones and Acceptance

M1–M6 are marked complete based on the developer's confirmation that each milestone was manually verified. This status update records that confirmation; it does not claim that authenticated live or browser checks were independently repeated during this documentation update.

| Milestone | Status | Verification record |
|---|---|---|
| M1 — Resume Studio | COMPLETE | Developer-confirmed manual verification; Resume AI privacy tests passed 2/2. |
| M2 — Cover Letter Studio | COMPLETE | Developer-confirmed manual verification. |
| M3 — AI Interview Preparation | COMPLETE | Developer-confirmed manual verification; interview evaluation tests passed 10/10. |
| M4 — Application Tracker | COMPLETE | Developer-confirmed manual verification; Application Tracker tests passed 16/16. |
| M5 — Notifications & Reminders | COMPLETE | Developer-confirmed manual verification; notification tests passed 10/10. The reported `aptivio-application-reminders` schedule is `0 8 * * *`; email delivery is not configured. |
| M6 — Integration QA | COMPLETE | Developer-confirmed manual integration verification. |
| M7 — Final Phase 4 Acceptance | COMPLETE | Phase 4 accepted based on the developer-confirmed M1–M6 verification and the automated validation recorded below. |

### Recorded automated validation

- Resume AI privacy tests: 2/2 passed.
- Interview evaluation tests: 10/10 passed.
- Application Tracker tests: 16/16 passed.
- Notifications tests: 10/10 passed.
- TypeScript typecheck: passed.
- Production build: passed, including static generation of 36/36 pages.

These automated results are separate from the developer-confirmed manual verification above.

### Post-completion verification and deferred work

- A comprehensive regression re-test with Claude is **PENDING AFTER PROJECT COMPLETION**. It is a post-completion verification activity, not an outstanding Phase 4 implementation milestone; it has not yet been performed.
- Opportunity Radar was deferred at Phase 4 acceptance; Phase 5 planning is now underway, and implementation has not started.
- Notifications currently provide in-app delivery. No email provider is configured, so email delivery is not claimed.

---

## Phase 5 — Opportunity Radar Roadmap

**Status:** Implementation is present in this repository. The Opportunity Ingestion Worker and daily Vercel Cron configuration have not been deployed or run against production.

### P5.1 — Finalized scope and source approval matrix

**Approved decisions**

- Launch geography: **India only**.
- Data budget: **free sources only**; no paid APIs.
- Initial product scope: **link-out-first MVP**. Link users to official source destinations; do not aggregate or reproduce listings without permission.
- AI personalization: optional Groq ranking with deterministic fallback. AI ranking must not invent opportunities.
- Do not assume any source has an unrestricted public API. Terms, access methods, and attribution are source-specific.

For all destinations below, the initial `access_method` is `link_out` and the automated-ingestion `permission_status` is `pending`. These are planned source-registry values; no source registry has been created yet. Do not monitor, fetch, copy, scrape, bulk-download, or otherwise ingest any source while permission is pending.

| Category | Official source destination | Initial access method | Automated-ingestion permission | Source-specific restrictions recorded |
|---|---|---|---|---|
| Jobs | [National Career Service (NCS)](https://www.ncs.gov.in/) | `link_out` | `pending` | No approved third-party aggregation permission established in this review. |
| Internships | [AICTE National Internship Portal](https://internship.aicte-india.org/internships) | `link_out` | `pending` | Terms prohibit unauthorized automated collection of other users' data. |
| Apprenticeships | [Apprenticeship India](https://www.apprenticeshipindia.gov.in/) | `link_out` | `pending` | No approved third-party aggregation permission established in this review. |
| Scholarships | [National Scholarship Portal](https://scholarships.gov.in/All-Scholarships) | `link_out` | `pending` | No approved third-party aggregation permission established in this review. |
| Competitions | [MyGov](https://www.mygov.in/home/do/) | `link_out` | `pending` | Prior written permission is required for automated or manual monitoring/copying under its terms. Link-out only does not authorize monitoring or copying. |
| Learning & Certifications | [SWAYAM](https://swayam.gov.in/) and [NPTEL](https://nptel.ac.in/) | `link_out` | `pending` | SWAYAM prohibits scraping and bulk downloads. NPTEL learning is free; its optional certification examination has a fee. |

Show source attribution as the official source name and link. Do not copy source listing text or use source logos/assets unless permitted by documented terms. NCS, the National Scholarship Portal, and Apprenticeship India have no approved third-party aggregation permission established here. An ingestion permission may be changed from `pending` only after the applicable source's documented approval and terms have been reviewed and recorded.

**P5.1 acceptance criteria**

- India-only launch scope is recorded.
- All six official source destinations above are recorded, with Jobs and its Full-time/Part-time filters kept under the Jobs category.
- Source terms and attribution requirements are recorded.
- Link-out-first MVP is approved.
- No paid APIs are used or assumed.
- No scraping, unauthorized monitoring, copying, or bulk collection is performed.
- Each source has a per-source permission gate; ingestion remains disabled while permission is pending.

### P5.2 — Canonical schema and migration 010

After P5.1 review, design the next sequential migration, proposed as `010_phase5_opportunity_radar.sql`. Plan source-registry records with official URL, category, country coverage, attribution, `access_method`, and `permission_status`; opportunity/listing records for future approved ingestion; ingestion-run records; user preferences; and per-user saved records. Add category and Jobs subtype constraints, freshness/status fields, indexes, timestamps, RLS, and owner-linked constraints. Keep all service-role access server-side and scope user records by verified UID.

For the link-out MVP, source-directory records may be used without importing source listings. Do not apply a migration or populate external listing data as part of this plan.

**Acceptance:** migration design reviewed against migrations 001–009; ownership, constraints, and no-client-access RLS behavior covered by tests; source records start as `link_out` / `pending`; no live source content is loaded.

### P5.3 — Source adapters and permission-gated ingestion

The repository includes Jobicy and Himalayas adapters, a reusable ingestion worker, and an authenticated Vercel Cron endpoint. The worker checks source permission/configuration in the existing registry, defaults to dry-run, and requires explicit write opt-in before database writes (`OPPORTUNITY_INGESTION_WRITE_ENABLED=true`; the local CLI also requires `--apply`). The endpoint processes at most one page per provider invocation, stores continuation cursors, and uses the shared Supabase lock for write runs. `vercel.json` configures one daily cron, but no production schedule is active until deployed and verified in Vercel. The existing M5 `pg_cron` SQL reminder job is not an Opportunity ingestion schedule.

**Acceptance:** provider fixtures and worker tests pass; persistent ingestion remains an explicit operator action. No production schedule is configured.

### P5.4 — Browse and search APIs

Plan authenticated source-directory/search endpoints with validated category, country, keyword, and Jobs subtype filters; safe pagination and sorting; source attribution; and clear unavailable/empty states. In the initial link-out MVP, APIs may return approved source-directory metadata only. Return individual opportunity listings only from a source whose ingestion permission is explicitly approved. Never treat a client-supplied UID as identity.

**Acceptance:** unauthenticated/invalid requests fail correctly; every user-specific query uses the verified UID; categories and Jobs subtypes validate; pending sources cause no outbound requests or copied listings; external links are safe and attributed.

### P5.5 — Preferences, optional personalization, and saved items

Reuse `user_profiles` and `user_skills`; store only necessary per-user preferences and saved state. Begin with deterministic matching by country, selected categories, target roles, and skills. Optional Groq ranking may rank only known, approved opportunity IDs; validate its output, rate-limit/cache calls, exclude direct identifiers, and fall back deterministically on any provider failure. For link-out-only sources, recommend relevant official destinations rather than implying that individual external listings were indexed. Integrate with Application Tracker only through an explicit user action.

**Acceptance:** user preferences/saves are UID-scoped and cross-account tests pass; deterministic results work without Groq; AI output cannot introduce unknown opportunities; no source data is collected while permission is pending.

### P5.6 — Dashboard UI

Plan a protected `/dashboard/opportunities` experience using existing dashboard shell and UI primitives. Display the six categories; Jobs contains Full-time and Part-time options. The initial link-out view presents official destination cards, attribution, and clear outbound actions, not copied listings. Add preferences/saved views as approved by P5.2. Any listing cards are gated on source permission and ingestion readiness. Provide responsive desktop/mobile layouts, accessible filters, and loading, empty, unavailable, and error states.

**Acceptance:** all six India destinations link to their specified official URLs; category and Jobs subtype labels are correct; pending sources show link-out-only behavior; desktop/mobile navigation, keyboard use, states, and outbound links are browser-verified.

### P5.7 — Integration QA and release readiness

Run Phase 5 automated tests, Phase 1–4 regression suites, typecheck, and build. Verify the migration on staging before any production application. Test authentication, cross-account isolation, source status gates, attribution, safe outbound links, AI fallback, and source-failure handling. Record manual browser checks and any real scheduled-ingestion evidence separately from mocks and build results.

**Acceptance:** the link-out MVP passes all category, authorization, privacy, and browser checks; no pending source is polled or copied; no paid service is enabled; Phase 1–4 regressions are absent. Any ingestion feature remains disabled until its own permission and live-run acceptance criteria are satisfied.

**Dependencies:** P5.1 → P5.2 → P5.4 → P5.6 supports the link-out-first MVP. P5.3 ingestion and any listing-based P5.5 recommendations are separately gated per source and cannot proceed on a pending permission. P5.7 validates the approved scope; it does not override source restrictions.

---

## Phase 5 Provider Integrations

### Providers

| Provider | Official API docs | Status | Limits / restrictions |
|---|---|---|---|
| Jobicy | [Remote Jobs API](https://jobicy.com/jobs-rss-feed), [OpenAPI](https://jobicy.com/api/openapi.json) | Live public API adapter enabled | Public feed, max 100 results, cursor pagination, 30 requests/second/IP fair-use limit; follow Retry-After on 429. Public listings retain the Jobicy listing URL. |
| Himalayas | [API docs](https://himalayas.app/docs/remote-jobs-api), [OpenAPI](https://himalayas.app/docs/openapi.json) | Live public API adapter enabled | Browse cursor pagination and search; cache provider responses. Every Apply link uses `applicationLink` unchanged. Visible Himalayas attribution is required; do not export listings to third-party feeds or JobPosting structured data. |
| JobsForce India | [Developer docs](https://jobsforceindia.com/developers), [OpenAPI](https://jobsforceindia.com/openapi.json) | `JOBSFORCE_ENABLED=false`; excluded from the worker and never fetched or ingested | Do not enable until written commercial-display permission is obtained. |

All provider descriptions are sanitized and rendered as plain text. Raw provider HTML is not sent to the browser. The worker can ingest Jobicy and Himalayas into the already-migrated tables when explicitly enabled. The daily Vercel Cron endpoint is configured but not deployed or production-verified, and no production ingestion has been run.

### Environment variables

- `CRON_SECRET` - required server-only bearer secret for the Vercel Cron endpoint.
- `HIMALAYAS_API_KEY` - optional server-only free API key for Himalayas.
- `JOBSFORCE_ENABLED=false` - feature gate for JobsForce. Never enable it without confirmed written permission.
- `OPPORTUNITY_INGESTION_WRITE_ENABLED` - leave unset (dry-run only) unless ingestion writes are explicitly approved after source permissions are verified.

Never put these values in `NEXT_PUBLIC_*` variables.

### Migration

Migration 010 defines the source registry, opportunity, saved-opportunity, and ingestion-run tables. It has already been applied to the user's Supabase database. Do not reapply or modify it as part of worker setup.

### API

- `GET /api/opportunities`
- `GET /api/opportunities/[id]`
- `GET /api/opportunities/recommendations`
- `GET /api/opportunities/sources`

Every route requires a valid Firebase Bearer token. User identity is derived only from the verified Firebase UID.

### Dashboard UI

The protected `/dashboard/opportunities` experience includes:

- keyword, country, category, experience, employment-type, remote-eligibility, provider, and sort filters with cursor-based "Load more" pagination;
- a deterministic recommendations rail derived from the verified user's profile country and saved skills (it never invents listings);
- a link-out directory of the six approved official India destinations (Jobs contains Full-time/Part-time, alongside Internships, Apprenticeships, Scholarships, Competitions, and Learning & Certifications), each marked link-out-only with ingestion permission pending;
- a provider permissions panel showing Jobicy and Himalayas as active and JobsForce India as disabled.

`/dashboard/opportunities/saved` lists saved listings, and `/dashboard/opportunities/[id]` shows details with an explicit "Add to Application Tracker" action that creates a saved application from the approved listing metadata. Saved state is derived only from the verified UID, and the tracker action is user-initiated without sending data to any source provider. This section records implemented UI behavior only; deployment, live ingestion, and Phase 5 QA remain pending.

### Running the local worker

The local CLI has no public HTTP trigger. Dry-run output includes page counts, whether a continuation cursor remains, and sanitized rejection-reason totals. The separate Vercel endpoint is configured for a daily schedule but is not deployed or active until verified in Vercel. Use Node.js, `tsx`, and the server-side Supabase environment variables in the local shell:

```powershell
$env:NEXT_PUBLIC_SUPABASE_URL = "<Supabase project URL>"
$env:SUPABASE_SERVICE_ROLE_KEY = "<server-only service-role key>"
$env:JOBSFORCE_ENABLED = "false"
npm run opportunities:ingest
```

This defaults to a read-only dry run. Before either mode, provide `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the server process environment. For an explicit local write run, also set `OPPORTUNITY_INGESTION_WRITE_ENABLED=true`, then run:

```powershell
$env:OPPORTUNITY_INGESTION_WRITE_ENABLED = "true"
npm run opportunities:ingest -- --apply
```

Do not use production credentials or enable writes without explicit approval. The CLI uses an atomic per-workspace host lock under the operating-system temporary directory; a killed process may leave a lock file that an operator must inspect and remove. Write-enabled ingestion also uses the shared Supabase lock RPC, which coordinates across hosts and releases only for the owning token.

### Vercel Hobby cron deployment

1. Apply migration 011 to the intended Supabase project and confirm the source-registry permissions before enabling writes.
2. Deploy this project to Vercel Hobby; `vercel.json` schedules `GET /api/cron/opportunities` daily at 08:00 UTC. The endpoint is limited to 60 seconds and one page per provider per invocation; unfinished provider pages resume from their saved cursors on the next scheduled run.
3. Configure `CRON_SECRET`, `NEXT_PUBLIC_SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` as server-side Vercel environment variables. Add `HIMALAYAS_API_KEY` only if applicable. Never prefix either secret key with `NEXT_PUBLIC_`.
4. Keep `OPPORTUNITY_INGESTION_WRITE_ENABLED` unset for read-only dry runs. Only after explicit source-permission/write approval, set it to `true` in the Vercel server environment. JobsForce remains hard-disabled.
5. After deployment, verify the cron configuration and a successful authorized invocation in Vercel logs before claiming the schedule is active. Do not deploy or run production ingestion as part of this repository change. Do not create a duplicate `pg_cron` or notification schedule.

### Tests

```bash
npm run test:opportunities
npm run typecheck
npm run build
```

Automated provider tests use mocked or local normalization fixtures. They do not require live third-party availability.

## Tech Stack

- **Framework:** Next.js (App Router)
- **Language:** TypeScript
- **UI Library:** React
- **Styling:** Tailwind CSS + Radix UI primitives (`shadcn/ui` architecture)
- **Icons:** Lucide React
- **Forms & Validation:** React Hook Form + Zod
- **Animations:** Framer Motion
- **Authentication:** Firebase Authentication (Client SDK) + Firebase Admin SDK (server-side token verification)
- **Database:** Supabase PostgreSQL (accessed via verified server-side Next.js API routes)

---

## Project Structure

```text
aptivio-ai/
├── supabase/
│   └── migrations/
│       ├── 001_phase2_schema.sql
│       ├── 002_seed_skills.sql
│       ├── 003_phase3_assistant.sql
│       ├── 004_phase4_resume_studio.sql
│       ├── 005_resume_template_registry.sql
│       ├── 006_phase4_cover_letter_studio.sql
│       ├── 007_phase4_interview_prep.sql
│       ├── 008_phase4_application_tracker.sql
│       └── 009_phase4_notifications.sql
├── src/
│   ├── app/
│   │   ├── page.tsx                # Landing Page
│   │   ├── login/page.tsx          # Login Page
│   │   ├── signup/page.tsx         # Signup Page
│   │   ├── reset-password/page.tsx # Password Reset Page
│   │   ├── dashboard/page.tsx      # Protected Dashboard
│   │   ├── profile/page.tsx        # Protected Profile Overview & Edit UI
│   │   ├── (dashboard)/skills/page.tsx # Protected Skill Management (/skills)
│   │   └── api/
│   │       ├── profile/route.ts        # GET, PATCH /api/profile
│   │       ├── skills/route.ts         # GET /api/skills
│   │       └── user-skills/
│   │           ├── route.ts            # GET, POST /api/user-skills
│   │           └── [id]/route.ts       # PATCH, DELETE /api/user-skills/[id]
│   ├── components/
│   │   ├── ui/                     # Reusable UI primitives & Logo
│   │   ├── landing/                # Landing page sections & footer
│   │   ├── auth/                   # Signup, Login, AuthShell & ProtectedRoute
│   │   ├── dashboard/              # DashboardShell, Overview & ComingSoonPanel
│   │   ├── profile/                # ProfileOverview & Edit form
│   │   └── skills/                 # SkillsManager (Search, Add, Edit, Delete)
│   ├── lib/
│   │   ├── firebase.ts             # Firebase Client SDK
│   │   ├── firebase-admin.ts       # Firebase Admin SDK (server-only)
│   │   ├── auth.ts                 # Client auth helpers
│   │   ├── api-client.ts           # Authenticated fetch helper (Bearer token)
│   │   ├── server/verify-firebase-token.ts
│   │   ├── supabase/admin.ts       # Server-only Supabase client
│   │   ├── validations/            # Zod schemas (auth, profile, skill)
│   │   ├── utils.ts
│   │   └── constants.ts
│   ├── hooks/
│   │   ├── useAuth.ts
│   │   └── use-demo-profile.ts
│   └── types/index.ts
├── .env.example
└── package.json
```

---

## Setup & Installation

1. **Install dependencies:**
   ```bash
   cd aptivio-ai
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_FIREBASE_*` (from Firebase Console → Project settings → Your apps)
   - `FIREBASE_SERVICE_ACCOUNT_PATH` (path to your downloaded Firebase Admin service-account JSON, or `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`)
   - `NEXT_PUBLIC_SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` (from Supabase Dashboard → Project Settings → Data API / API Keys)
   - `GROQ_API_KEY` (server-only GROQ API key)
   - `GROQ_MODEL=openai/gpt-oss-120b`

   > Never commit `.env.local` or service-account JSON files.

3. **Run Supabase SQL Migrations:**
   In your **Supabase Dashboard → SQL Editor**, execute in order:
   1. `supabase/migrations/001_phase2_schema.sql`
   2. `supabase/migrations/002_seed_skills.sql`
   3. `supabase/migrations/003_phase3_assistant.sql`
   4. `supabase/migrations/004_phase4_resume_studio.sql`
   5. `supabase/migrations/005_resume_template_registry.sql`
   6. `supabase/migrations/006_phase4_cover_letter_studio.sql`
   7. `supabase/migrations/007_phase4_interview_prep.sql`
   8. `supabase/migrations/008_phase4_application_tracker.sql`
   9. `supabase/migrations/009_phase4_notifications.sql`

   Cover Letter Studio requires migrations 001, 004, and 006 (006 references the existing profile and resume tables). Apply migrations in order; no manual table or policy setup is required. The table has RLS enabled and no client-access policies because all operations use Firebase-verified server routes with the server-only Supabase service role.

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## API Endpoints

All endpoints require a valid Firebase ID token in `Authorization: Bearer <token>`:

- `GET /api/profile` — Fetch (or initialize) the authenticated user's profile.
- `PATCH /api/profile` — Update the authenticated user's profile (`fullName`, `country`, `city`, `phone`, `ageRange`, `headline`).
- `GET /api/skills?q=...&category=...` — Search the curated skill catalogue and filter by category slug.
- `GET /api/user-skills` — List all skills saved by the authenticated user.
- `POST /api/user-skills` — Add a catalogue or custom skill (prevents case/whitespace duplicates).
- `PATCH /api/user-skills/[id]` — Update proficiency, skill type (`Strength` | `Interested`), or years of experience (ownership enforced).
- `DELETE /api/user-skills/[id]` — Delete a saved skill (ownership enforced).

### Resume Studio AI privacy

Resume generation and analysis send career information to the configured Groq provider, including target role, professional headline, education, experience, projects, certifications, achievements, languages, and skills. Personal name, email, phone, candidate location, personal website, LinkedIn, and GitHub fields are excluded from AI requests. Contact-like email and phone values and explicit URLs in free text are redacted, and link fields are omitted from AI context. This sanitization applies only to a request copy; it does not modify saved resume data. Generated resumes continue to include the user's locally stored contact details.

### Canva Resume Studio

Resume Studio can generate an editable Canva design from a curated template, a Canva Brand Template, or an existing Autofill-tagged design, then export the finished resume as PDF. Autofill requires Canva Pro/Education/Nonprofits, Teams, or Enterprise plus MFA on the authorizing account. See [docs/canva-integration.md](docs/canva-integration.md) for eligibility, template setup (`CANVA_STARTER_TEMPLATES`), limitations, and security details.

- `GET /api/canva/templates` — Curated presets, the user's Brand Templates, capabilities, and connection state.
- `POST /api/canva/templates/[templateId]/validate` — Map resume data to a Brand Template or design dataset.
- `POST /api/canva/templates/detect` — Inspect a Canva design link for Autofill fields (optionally copy it first).
- `POST /api/canva/autofill` — Start an Autofill job from a preset, Brand Template, or design.
- `GET /api/canva/autofill/[jobId]` — Poll an Autofill job.
- `POST /api/canva/exports` and `GET /api/canva/exports/[exportId]` — Start and poll a PDF export; use `?download=1` to download.
- `GET /api/canva/status`, `POST /api/canva/connect`, `GET /api/canva/callback`, `POST /api/canva/disconnect` — Connection lifecycle.

### Cover Letter Studio

- Pages: `/dashboard/cover-letters`, `/dashboard/cover-letters/new`, and `/dashboard/cover-letters/[id]`.
- `GET /api/cover-letters` — List owned letters; supports `status`, `from`, `to`, `limit`, and `offset`.
- `POST /api/cover-letters` — Create a letter.
- `GET`, `PATCH`, `DELETE /api/cover-letters/[id]` — Read, update, and delete an owned letter.
- `POST /api/cover-letters/[id]/duplicate` — Duplicate an owned letter as a draft.
- `POST /api/cover-letters/generate` — Generate a structured letter with the configured Groq provider.
- `POST /api/cover-letters/[id]/improve` — Return a factuality-constrained text suggestion; the user must apply and save it.
- `GET /api/cover-letters/[id]/export` — Export an owned letter as a selectable-text A4 PDF.

### AI Interview Preparation

Interview Preparation supports role-specific practice setup, Groq-generated question sets, draft answer autosave, per-answer coaching feedback, and a saved final report. It uses saved career details and an optional owned resume without sending profile contact information to Groq.

- Pages: `/dashboard/interview-prep`, `/dashboard/interview-prep/new`, `/dashboard/interview-prep/[id]`, and `/dashboard/interview-prep/[id]/report`.
- `GET /api/interview-sessions` — List owned sessions with stats, search, status/date filters, and pagination.
- `POST /api/interview-sessions` — Create an interview setup.
- `GET`, `PATCH`, `DELETE /api/interview-sessions/[id]` — Read, update a draft setup, or delete an owned session and its dependent data.
- `POST /api/interview-sessions/[id]/generate-questions` — Generate once and persist the configured question set; retries reuse saved questions.
- `POST /api/interview-sessions/[id]/answers` — Submit an answer.
- `PATCH /api/interview-sessions/[id]/answers/[answerId]` — Autosave an answer draft; edits clear stale submission feedback.
- `POST /api/interview-sessions/[id]/evaluate` — Evaluate a submitted answer and persist scores and coaching suggestions.
- `POST /api/interview-sessions/[id]/complete` — Complete a session and save its final report from evaluated answers.
- `GET /api/interview-sessions/[id]/report` — Read the report for a completed owned session.

Migration 007 creates `interview_sessions`, `interview_questions`, and `interview_answers`. It relies on migration 001 for user profiles and the updated-at trigger, and migration 004 for saved resumes. Apply it after migrations 001–006. RLS is enabled with no direct client policies; all data access uses server routes that verify Firebase ID tokens and scope through the authenticated UID.

Interview AI and write rate limits are currently in-memory per server process. Use a shared rate-limit store before deploying multiple application instances.

### Application Tracker

- Pages: `/dashboard/applications`, `/dashboard/applications/new`, and `/dashboard/applications/[id]`.
- APIs: `GET`, `POST /api/applications`; `GET`, `PATCH`, `DELETE /api/applications/[id]`; `GET`, `POST /api/applications/[id]/events`; and `GET /api/applications/stats`.
- Migration 008 creates the application and activity tables. Migration 009 depends on `applications.next_follow_up_at`, `applications.application_deadline`, and the application status values created by migration 008.

### Notifications & Reminders

- Pages: `/dashboard/notifications` and `/dashboard/notifications/preferences`; the dashboard header bell displays the unread count.
- APIs: `GET /api/notifications`, `PATCH /api/notifications/[id]`, `POST /api/notifications/read-all`, and `GET`, `PUT /api/notifications/preferences`.
- Migration 009 stores notification history and per-user preferences, and creates a Supabase `pg_cron` job named `aptivio-application-reminders` to process reminders daily at 08:00 UTC. Follow-up reminders default to one day before and on the scheduled date; overdue reminders are generated once and remain active until the follow-up is completed or changed. Deadline reminders default to seven days before, one day before, and the deadline date; expired and terminal application deadlines are excluded.
- Apply migration 009 only after migration 008, using the Supabase SQL Editor with a role allowed to enable `pg_cron`. Verify scheduling with `SELECT jobid, schedule, command FROM cron.job WHERE jobname = 'aptivio-application-reminders';` and inspect executions in `cron.job_run_details`. A one-off run can be performed with `SELECT * FROM public.process_application_reminders(CURRENT_DATE);`. The function is idempotent and uses a unique reminder key, so retrying the job does not create duplicates.
- Delivery is in-app only. No email provider is installed or configured. `src/lib/notifications/email-provider.ts` defines the delivery port for a future adapter; enabling email requires selecting a provider, implementing its adapter, and adding its API key and verified sender address to the server-side deployment secret store. No credentials are included or expected by this milestone.

#### Manual interview-preparation verification

1. Apply migration 007 after migrations 001–006 in Supabase SQL Editor.
2. Configure Firebase Admin, Supabase server credentials, `GROQ_API_KEY`, and `GROQ_MODEL` in `.env.local` (never commit these values).
3. Sign in, open Interview Preparation, and create a 5-question practice session with a job title; optionally link a saved resume.
4. Submit an answer, refresh to confirm draft/submitted progress persists, and review the evaluation and suggested answer.
5. Submit at least one answer, evaluate all submitted answers, end the session, and reopen its saved report from session history.
6. Confirm deleting a session removes its questions and answers, and try access with another account to verify ownership isolation.
7. Repeat setup, practice, empty/loading/error, and navigation checks at desktop and mobile viewport sizes.

---

## Scripts

- `npm run dev` — Start development server
- `npm run test:notifications` — Run notification and reminder API/contract tests
- `npm run typecheck` — Run TypeScript compiler check (`tsc --noEmit`)
- `npm run build` — Create production build
- `npm run start` — Start production server
#   A p t i v i o - A I  
 