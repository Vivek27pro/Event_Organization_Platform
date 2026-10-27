# Event Platform — Event Organization Platform

A universal event organization platform where organizers can plan, manage, and run any event (weddings, conferences, concerts, birthdays, and more) from one place.

Powered by an **AI co-pilot** that suggests what you're missing, generates checklists, timelines, and nudges you before deadlines.

---

## Quick Start

### Prerequisites

- **Node.js** ≥ 18
- **Docker** (for PostgreSQL) — or a local PostgreSQL 16 instance
- **npm** ≥ 9

### 1. Clone & install

```bash
git clone <repo-url>
cd "Event Organization Platform [EOP]"
npm install
```

### 2. Set up environment

```bash
cp .env.example .env
# Edit .env and ensure AUTH_SECRET and STORAGE_DIR are set
```

To generate a secure `AUTH_SECRET`:
```bash
openssl rand -base64 32
# or: npx auth secret
```

> [!NOTE]
> `STORAGE_DIR` defaults to `./storage-data` (located outside `/public` and git-ignored). All uploaded event documents are stored here with randomized 32-character hex keys.


### 3. Start the database

Using Docker:
```bash
docker compose up -d
```

Or using local Homebrew PostgreSQL:
```bash
brew services start postgresql@16
```

### 4. Run migrations, seed categories & generate Prisma client

```bash
npx prisma migrate dev
npx prisma db seed
npx prisma generate
```

### 5. Run the dev server

```bash
npm run dev
```

- Open [http://localhost:3000](http://localhost:3000) — Public Landing Page (features, honest roadmap disclosures, accessible FAQ).
- Open [http://localhost:3000/templates](http://localhost:3000/templates) — Event Templates Gallery (wedding, conference, birthday, etc.).
- Open [http://localhost:3000/templates/[slug]](http://localhost:3000/templates/[slug]) — Template Blueprint & Timeline preview.
- Open [http://localhost:3000/explore](http://localhost:3000/explore) — Public Explore directory (opt-in public events, free filtering, search).
- Open [http://localhost:3000/privacy](http://localhost:3000/privacy) — Draft Privacy Policy (technical disclosure, see `docs/LAUNCH-CHECKLIST.md`).
- Open [http://localhost:3000/terms](http://localhost:3000/terms) — Draft Terms of Service (technical disclosure, see `docs/LAUNCH-CHECKLIST.md`).
- Open [http://localhost:3000/register](http://localhost:3000/register) — register a new account.
- Open [http://localhost:3000/login](http://localhost:3000/login) — sign in.
- Open [http://localhost:3000/dashboard](http://localhost:3000/dashboard) — protected user dashboard.
- Open [http://localhost:3000/dashboard/events](http://localhost:3000/dashboard/events) — "My Events" list with search & status filters.
- Open [http://localhost:3000/dashboard/events/new](http://localhost:3000/dashboard/events/new) — 7-step guided event creation wizard (supports `?template=[slug]`).
- Open [http://localhost:3000/dashboard/events/[id]](http://localhost:3000/dashboard/events/[id]) — Event Control Center (Overview tab).
- Open [http://localhost:3000/dashboard/events/[id]/tasks](http://localhost:3000/dashboard/events/[id]/tasks) — Event Tasks tab (CRUD, filters, quick status updates).
- Open [http://localhost:3000/dashboard/events/[id]/schedule](http://localhost:3000/dashboard/events/[id]/schedule) — Event Schedule / Agenda tab (grouped by day, bounds check).
- Open [http://localhost:3000/dashboard/events/[id]/guests](http://localhost:3000/dashboard/events/[id]/guests) — Event Guests tab (guest list, CSV import, invite links, check-in).
- Open [http://localhost:3000/dashboard/events/[id]/vendors](http://localhost:3000/dashboard/events/[id]/vendors) — Event Vendors tab (vendor pipeline, costs, dynamic payment status, overdue tracking).
- Open [http://localhost:3000/dashboard/events/[id]/budget](http://localhost:3000/dashboard/events/[id]/budget) — Event Budget tab (total budget, category allocations, spent/committed/remaining, expenses log).
- Open [http://localhost:3000/dashboard/events/[id]/forms](http://localhost:3000/dashboard/events/[id]/forms) — Event Forms tab (custom registration & feedback forms, public links, response inspector).
- Open [http://localhost:3000/dashboard/events/[id]/documents](http://localhost:3000/dashboard/events/[id]/documents) — Event Documents tab (secure uploads, vendor contract linkage, quota tracker).
- Open [http://localhost:3000/dashboard/events/[id]/tickets](http://localhost:3000/dashboard/events/[id]/tickets) — Event Tickets tab (ticket tiers, price & quantity limits, orders list).
- Open [http://localhost:3000/dashboard/events/[id]/checkin](http://localhost:3000/dashboard/events/[id]/checkin) — Event Check-in tab (camera QR scanner, manual/USB code entry, live counters, guest check-in, undo).
- Open [http://localhost:3000/dashboard/events/[id]/analytics](http://localhost:3000/dashboard/events/[id]/analytics) — Event Analytics tab (headcount, ticket sales, check-in rate, vendor budget, accessible SVG charts, section permissions).
- Open [http://localhost:3000/dashboard/events/[id]/ai](http://localhost:3000/dashboard/events/[id]/ai) — AI Co-Pilot & Template Plan tab (review suggestions individually or in bulk).
- Open [http://localhost:3000/dashboard/notifications](http://localhost:3000/dashboard/notifications) — In-app Notifications list.
- Open [http://localhost:3000/dashboard/events/[id]/settings](http://localhost:3000/dashboard/events/[id]/settings) — Event Settings & Lifecycle tab (including "Show in Explore" switch, Team Management, Role Matrix).
- Open [http://localhost:3000/dashboard/calendar](http://localhost:3000/dashboard/calendar) — Master Calendar.
- Open [http://localhost:3000/e/[publicSlug]](http://localhost:3000/e/[publicSlug]) — Public Event Page (with Open Graph, Twitter cards, and Schema.org Event JSON-LD if listed in Explore).

### Demo Data Management (Safe Seed & Reset)
> [!IMPORTANT]
> Demo scripts use non-routable `@demo.example` email addresses and generate randomized passwords printed **ONCE** to the console. They strictly refuse to run when `NODE_ENV=production`.
>
> **Seed Demo Data:**
> ```bash
> npm run db:seed:demo
> ```
> Populates 3 demo users (organizer, finance, volunteer) and 3 realistic events (Wedding, Corporate Summit listed in Explore, Birthday) with tasks, schedules, vendors, budget plans, guests across all statuses, a published form with responses, tickets, and readiness snapshots.
>
> **Reset Demo Data:**
> ```bash
> npm run db:reset-demo
> ```
> Safely identifies and removes **ONLY** demo users and demo events, along with physical uploaded files, preserving real users' data completely untouched.

### Event Templates Architecture
Event templates provide battle-tested checklists and plans for popular event categories.
- **Location:** `src/features/templates/data/` (e.g. `wedding.ts`, `corporate-event.ts`, `conference.ts`).
- **Schema:** Defined in `src/features/templates/schema.ts` (`EventTemplateSchema`). Online events are schema-validated to prohibit venue, catering, and decoration items.
- **How to add a template:**
  1. Create a new file in `src/features/templates/data/[slug].ts` conforming to `EventTemplate`.
  2. Add it to `TEMPLATES_LIST` in `src/features/templates/registry.ts`.
  3. The template is immediately validated against the schema and appears in `/templates`, `/templates/[slug]`, and the wizard prefill flow.

### Draft Legal Policies Notice
> [!WARNING]
> The draft pages at `/privacy` and `/terms` are technical summaries based on what the software code currently collects. They **do not constitute legal advice**. Before commercial production launch, review and replace these drafts according to [`docs/LAUNCH-CHECKLIST.md`](docs/LAUNCH-CHECKLIST.md).

### 6. Run Test Suites

Verify Phase 1 (Auth, Tokens, Rate Limiter, Permissions):
```bash
npx tsx scripts/test-phase1.ts
```

Verify Phase 2 (Event Creation, Categories, Publishing, Ownership Permissions, Delete Rules):
```bash
npx tsx scripts/test-phase2.ts
```

Verify Phase 3A (Control Center, Attention Rules, Task CRUD, Overdue Math, Per-Role Permissions, Audit Logs):
```bash
npx tsx scripts/test-phase3a.ts
```

Verify Phase 3B (Schedule CRUD, Bounds Warnings, Agenda Day Grouping, Master Calendar Isolation, Month Grid & Leap Year):
```bash
npx tsx scripts/test-phase3b.ts
```

Verify Phase 4A (Duplicate Email Rule, CSV Sanitization, Headcount Math, Capacity Blocking, Token Security, Attendance Check-in, Attention Rules 8-10):
```bash
npx tsx scripts/test-phase4a.ts
```

Verify Phase 4B (Paise/INR Money Math, Vendor Payment Status, Budget Spent/Committed/Remaining, Role Access, Privacy AuditLogs, Attention Rules 11-16):
```bash
npx tsx scripts/test-phase4b.ts
```

Verify Phase 5A (Field Type Validation & Limits, Snapshot Preservation, Rate Limiting, Honeypot Anti-Spam, Role Permissions, Attention Rules 17-18):
```bash
npx tsx scripts/test-phase5a.ts
```

Verify Phase 5B (Magic-byte Validation, Traversal Defense, Size/Count Quotas, FINANCE Category Access, Draft Cleanup, Vendor Cascade, Orphan Audit, Attention Rules 19-20):
```bash
npx tsx scripts/test-phase5b.ts
```

Verify Phase 6A (Ticket Creation, ₹1L Cap, 20-Order Concurrency Test, Shared Capacity Concurrency Test, Public Page, Free Checkout, Idempotency, Attention Rules 21-24):
```bash
npx tsx scripts/test-phase6a.ts
```

Verify Phase 6C (Server QR Generation, jsQR Decoding, Digital Ticket Page Security, Holder Name Edits, My Tickets Email Gate, Passwordless 30-min Lookup, WCAG AA Contrast Math, Attention Rule 25):
```bash
npx tsx scripts/test-phase6c.ts
```

Verify Phase 7A (Team Invites, Role Permissions Matrix, 20-Scan Concurrency Test, Check-in Results, Undo, Guest Door Check-in, Attention Rules 26-27):
```bash
npx tsx scripts/test-phase7a.ts
```

Verify Phase 7B (Notification Catalog, Zero-PII Rules, Recipient Matrix Resolver, Preference Filters, Cron Auth & Idempotency, Retention Cleanup, Analytics Aggregations, Section Isolation):
```bash
npx tsx scripts/test-phase7b.ts
```

Verify Phase 8A (AI Abstraction Layer, Mock & Fallback Providers, PII Regex Redaction, Human-in-the-Loop Review, Concurrency Row Locks, Attention Rule 28, Production Cron Secret Hardening):
```bash
npx tsx scripts/test-phase8a.ts
```

Verify Phase 8B (Readiness Rule Engine, Severity & Weight Math, Disclaimer Guard, 50-Snapshot Cap, Rate Limiting, Automated Fix Pipeline, AI Explain Whitelist, Relative Milestones, Smart Nudges, Attention Rule 29):
```bash
npx tsx scripts/test-phase8b.ts
```

Verify Phase 9A (Dashboard Home Queries, Role-Based Capacity & Section Hiding, Admin 404 Guard, Role Isolation, Account Disabling & Session Termination, Event Suspension & Notices, Category Hiding, Public Reporting & Limits):
```bash
npx tsx scripts/test-phase9a.ts
```

Verify Phase 9B (Landing Page Honesty, Templates Registry & Zod Schema, Wizard Prefill, Explore Directory & Opt-in Toggle, Zero PII Leakage, Sitemap & Robots, Escaped JSON-LD, Idempotent Demo Seed & Reset):
```bash
npx tsx scripts/test-phase9b.ts
```

### 7. Running Notification Reminders & Cron Job Locally

The reminder job triggers time-sensitive reminders (events starting tomorrow, upcoming/overdue tasks, upcoming/overdue vendor payments, form response digests) and purges expired lookup tokens and old notifications (>90d read, >180d total).

**Method A: Direct Script (Development Only)**
```bash
npx tsx scripts/dev-run-reminders.ts
```
*(Refuses execution when `NODE_ENV=production`)*

**Method B: Local HTTP Endpoint with `CRON_SECRET`**
Ensure `CRON_SECRET` is set in `.env` (e.g. `dev-cron-secret-change-in-production`), then trigger the endpoint:
```bash
curl -X POST http://localhost:3000/api/cron/run-reminders \
  -H "CRON_SECRET: dev-cron-secret-change-in-production"
```
Or using the Authorization header:
```bash
curl -X GET http://localhost:3000/api/cron/run-reminders \
  -H "Authorization: Bearer dev-cron-secret-change-in-production"
```
Invalid or missing headers return a generic `401 Unauthorized` without internal details, protected by rate limiting.

> [!IMPORTANT]
> **Production Hardening for `CRON_SECRET`**:
> When `NODE_ENV=production`, the CRON authentication guard (`src/lib/cron-auth.ts`) strictly refuses execution if `CRON_SECRET` is missing, shorter than 32 characters, or set to any development placeholder. Generate a cryptographically secure token with:
> ```bash
> openssl rand -base64 32
> # or
> openssl rand -hex 32
> ```

### 8. Testing Mobile Camera QR Check-in on a Phone

The browser `navigator.mediaDevices.getUserMedia` API for camera access **strictly requires a secure context** (`https://` or `localhost`). Testing on a smartphone over a local Wi-Fi network requires HTTPS.

Option A: **Cloudflare Tunnel / ngrok (Recommended)**
```bash
# In a separate terminal while `npm run dev` is running on port 3000:
npx cloudflared tunnel --url http://localhost:3000
# or:
ngrok http 3000
```
Open the generated `https://*.trycloudflare.com` or `https://*.ngrok-free.app` URL on your phone's browser, sign in as an authorized staff member, and open the Check-in tab.

Option B: **Chrome Android Port Forwarding**
1. Connect phone to computer via USB with USB Debugging enabled.
2. Open Chrome on computer and navigate to `chrome://inspect/#devices`.
3. Set Port forwarding: Port `3000` -> `localhost:3000`.
4. On phone Chrome, navigate to `http://localhost:3000` (Chrome treats `localhost` as a secure context).

---

## Role Permissions Matrix

The platform enforces a single, authoritative permission matrix defined in [`src/lib/permissions.ts`](src/lib/permissions.ts). Both server-side authorization (`can()`) and the UI "What can each role do?" table in event settings read from this exact matrix:

| Action / Capability | OWNER | MANAGER | FINANCE | GUEST_MANAGER | VOLUNTEER | Non-Member |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Manage Team & Invites** | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Delete Event** | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Cancel Event** | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Edit Event Details** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Customize Theme & Branding** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **View Tasks** | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Edit / Assign All Tasks** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Change Own Task Status** | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ |
| **View Schedule** | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Edit Schedule** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **View Guests** | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| **Edit Guests & Send RSVPs** | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| **View Vendors & Pipeline** | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Edit Vendors & Contracts** | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| **View Budget & Expenses** | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Edit Budget & Log Expenses** | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| **View Forms & Responses** | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| **Edit Forms** | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| **View Documents** | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Upload Documents** | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| **View Ticket Tiers & Sales** | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Edit Ticket Tiers** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **View Payment Transactions** | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Door Ticket Check-in** | ✅ | ✅ | ❌ | ✅ | ✅ | ❌ |
| **Door Guest List Check-in** | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| **Undo Ticket Check-in** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **View Analytics Tab** | ✅ | ✅ | ✅ (budget/vendors only) | ✅ (guests/tickets/forms only) | ❌ | ❌ |
| **Use AI Co-Pilot & Generate Plan** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Check Event Readiness & Apply Fixes** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **View Control Center Smart Nudges** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |

---

## Event Readiness, Timeline & Smart Nudges (Phase 8B)

The platform provides a suite of co-pilot features designed to guide organizers through planning milestones and ensure all critical logistics are addressed before event day.

### 1. "Check My Event" Readiness Engine

The Readiness Engine (`src/features/readiness/`) is **100% rule-based**, operates with **zero AI provider calls**, and costs nothing to run:
- **Comprehensive Catalog:** Evaluates over 16 checks across 9 operational modules (Basics, Location, Planning, Audience, Tickets, Vendors by Category, Safety & Operations, Budget, and Event-Day Check-in).
- **Category-Tailored Vendor Coverage:** Automatically maps vendor checks by category (e.g., weddings require Catering, Photography, Decoration, and Venue; concerts require Security, Equipment, and DJ/Music; corporate events require Venue and Catering).
- **Weighted Integer Score:** Score is calculated as `(Passed Weights / Applicable Weights) * 100`, rounded down. If no checks apply, the score is reported as `null`.
- **Score Tiers:**
  - `0 - 39%`: "Just starting"
  - `40 - 69%`: "Getting there"
  - `70 - 89%`: "Almost ready"
  - `90 - 100%`: "Ready"
- **Mandatory Guard:** The UI always displays the disclaimer: *"This is a checklist guide, not a guarantee."*
- **Snapshots & Rate Limiting:** Each check saves an audit snapshot in `ReadinessSnapshot`. Older snapshots beyond the latest 50 per event are automatically pruned. Checks are rate-limited to 30 per user per hour.

### 2. Rule-Based Fixes ("Fix with AI")

Clicking "Fix" on a missing item opens a review panel with proposed tasks, vendor placeholders (status `POTENTIAL`, cost ₹0), or form templates:
- Reuses the Phase 8A human-in-the-loop recommendation pipeline (`type: CHECK`).
- Proactively flags duplicates against existing tasks/vendors/forms.
- Calculates relative deadlines (falling back to "no deadline" with a note if in the past).
- Concurrent acceptance requests are serialized via `SELECT ... FOR UPDATE` row locks, guaranteeing double-click protection.

### 3. Optional AI "Explain"

Clicking "Explain what to do" generates brief, actionable guidance next to missing items:
- Only available when an AI provider is configured (mock provider in development).
- **Strict Context Whitelist:** LLM receives **only** category name, mode, days to start, expected attendee count, and the list of failed check IDs with static labels. Zero organizer text, tasks, guests, or financial records are transmitted.
- **Session-Only Storage:** AI tips are displayed in memory and **never** persisted to the database.

### 4. Event Timeline Generator

The Timeline Generator (`src/features/timeline/`) turns the event start date into a structured milestone countdown:
- **Milestones:** 90, 60, 30, 14, 7, 1 days before, event day, and 1 day after (wrap-up).
- **Whole-Day UTC Math:** Accurate across month boundaries, year boundaries, and leap days (Feb 29).
- **Past Milestones:** Milestones whose dates have passed are marked "Passed" and their tasks are omitted.
- **Compressed Timeline:** Events starting in under 30 days display a compressed notice with earlier milestones merged into "This week".
- **Batch Creation:** Organizers can review and create milestone tasks using the same duplicate-checked pipeline (`type: TIMELINE`).

### 5. Smart Nudges on the Control Center

The Control Center Overview displays up to 3 prioritized nudges (`src/features/nudges/`):
- Dynamic context: Nearest unfinished timeline milestone, top critical missing check, or celebratory banner (score >= 90%).
- Real numbers: Includes days remaining and specific action items.
- **7-Day Dismissal:** Any nudge can be dismissed per user for 7 days (`NudgeDismissal` table).
- Zero page-load AI calls: Runs purely on cheap aggregated counts.

### 6. Editing Check Catalog & Templates

To modify or extend the co-pilot logic:
- **Readiness Checks:** Edit `READINESS_CATALOG` in [`src/features/readiness/catalog.ts`](src/features/readiness/catalog.ts).
- **Category Vendor Mappings:** Edit `CATEGORY_VENDOR_REQUIREMENTS` in [`src/features/readiness/catalog.ts`](src/features/readiness/catalog.ts).
- **Timeline Milestones & Tasks:** Edit `BASE_MILESTONES` and `CATEGORY_SPECIFIC_TASKS` in [`src/features/timeline/templates.ts`](src/features/timeline/templates.ts).

### 7. Automated Verification

Run the Phase 8B test suite (covering catalog logic, fix concurrency, 50-snapshot cap, timeline leap days, nudges 7-day dismissal, explain allowlist, and zero page-load AI assertion):
```bash
npx tsx scripts/test-phase8b.ts
```

---

## AI Event Co-Pilot (Phase 8A)

The platform includes a safe, provider-agnostic AI layer with human-in-the-loop review. The organizer describes their event vision; the AI suggests tasks with relative deadlines, vendor service categories, budget percentage splits, and tailored form templates.

### 1. Provider Configuration

Configure your chosen provider in `.env`:

```env
# Option A: Mock Provider (Default, zero external calls, ideal for local development & automated tests)
AI_PROVIDER="mock"

# Option B: Local Ollama (Self-hosted open source models, no cloud data transmission)
AI_PROVIDER="ollama"
AI_BASE_URL="http://localhost:11434"
AI_MODEL="llama3.1:8b"

# Option C: Hosted OpenAI-Compatible (OpenAI, Groq, Mistral, Together, etc.)
AI_PROVIDER="openai_compatible"
AI_BASE_URL="https://api.openai.com/v1"
AI_MODEL="gpt-4o-mini"
AI_API_KEY="sk-..."
```

> [!NOTE]
> When `AI_PROVIDER="mock"`, the system deterministically analyzes keywords (e.g. "wedding", "hackathon", "corporate", "concert") to return realistic, context-specific items without requiring API keys or internet access.

### 2. Privacy & Safety Guarantees

- **Strict Whitelist Context:** The AI only receives basic event parameters (name, category, format, expected headcount, total budget, startsAt/endsAt).
- **Zero Attendee / Financial PII:** Guest lists, attendee names, ticket buyer contacts, team member details, and payment transactions are **never** included in prompts sent to the LLM.
- **Regex PII Redaction:** Free-text event descriptions are automatically sanitized before submission; email addresses, phone numbers, and names are stripped or redacted.
- **Audit Logging Privacy:** The immutable `AuditLog` records only execution metadata (provider name, suggestion counts, timestamps) and never logs prompt text or raw AI output.
- **Human-in-the-Loop Review:** Suggestions are purely advisory. No tasks, vendors, budgets, or forms are created automatically; organizers review every item and accept/reject them individually or in bulk.
- **Pessimistic Concurrency:** Concurrent acceptance calls are protected by database row-level locking (`SELECT ... FOR UPDATE`), preventing duplicate entity creation if rapid double-clicks occur.

### 3. Automated Verification

Run the comprehensive 11-step automated verification suite:
```bash
npx tsx scripts/test-phase8a.ts
```

---

## Production Security: Cron Secret Hardening

The cron endpoint `/api/cron/run-reminders` processes due reminders and vendor payment notifications.

In development (`NODE_ENV=development`), convenient default tokens are permitted. In **production** (`NODE_ENV=production`):
- `CRON_SECRET` **must** be set and at least 32 characters long.
- Known development placeholders (e.g. `dev-cron-secret-change-in-production`, `change-me-in-production`, etc.) are actively rejected with an HTTP 500 error.

Generate a cryptographically strong secret:
```bash
openssl rand -hex 32
```

---

### Storage Consistency Audit (Non-destructive)

To inspect local disk storage against database records and report any untracked or missing files without deleting anything:
```bash
npx tsx scripts/find-orphan-files.ts
```

### 8. Expired Ticket Lookup Tokens Pruning

To prune expired 30-minute attendee passwordless lookup tokens from the database:
```bash
npx tsx scripts/cleanup-lookup-tokens.ts
```

### 9. (Optional) Prisma Studio

```bash
npx prisma studio
```

Opens a visual database browser at [http://localhost:5555](http://localhost:5555).

---

## Platform Administration & Security (Phase 9A)

### 1. Promoting the First Administrator
The platform has no public or in-app "Make Admin" button. Platform administrators are managed strictly through the operational CLI tool [`scripts/create-admin.ts`](scripts/create-admin.ts):

```bash
# Promote an existing verified user:
npx tsx scripts/create-admin.ts user@example.com

# Demote an administrator:
npx tsx scripts/create-admin.ts user@example.com --demote
```

**Safety & Verification Rules:**
- The target user **must already exist** and have a **verified email** (`emailVerifiedAt` not null).
- In production (`NODE_ENV=production`), the script requires the explicit flag `--i-understand` to proceed.
- Requires typed `yes` confirmation when running in an interactive terminal.
- Writes an immutable entry to `AuditLog` (`USER_PROMOTED_ADMIN` or `USER_DEMOTED_ADMIN`) without logging credentials or secrets.

### 2. Admin Panel Overview (`/admin`)
Access is restricted strictly to users with global role `ADMIN`, a verified email, and an enabled account.

- **Overview (`/admin`):** High-level platform health metrics computed via database aggregation queries: total users, new signups (last 7 days), disabled accounts, events broken down by status, suspended events, total tickets issued, completed orders, and open abuse reports. All metrics are aggregated counts only.
- **Users (`/admin/users`):** Search by name or email with status filters (`all`, `disabled`, `admins`, `unverified`). Provides account metadata, event counts, and actions to disable or enable accounts with a mandatory typed reason (3–200 characters).
- **Events (`/admin/events`):** Search by event name or slug with status and suspension filters. Shows public status, category, owner display name, date, and aggregate numbers of guests and tickets. Includes suspend and unsuspend actions with mandatory reason.
- **Categories (`/admin/categories`):** Platform category manager with live event usage counts. Administrators can add new system categories (2–40 chars, uniqueness validated), rename categories, or hide/unhide categories. Hidden categories are immediately omitted from the event creation wizard while existing events keep them intact.
- **Reports Inbox (`/admin/reports`):** Abuse reports queue with status filters (`OPEN`, `REVIEWED`, `ACTION_TAKEN`, `DISMISSED`). Displays plain-text reason category, sanitised description, and quick action buttons to dismiss, resolve, or jump directly to event suspension.
- **Audit Log (`/admin/log`):** Read-only log of the latest 200 platform administrator actions with administrator name, action type, target entity, justification reason, and timestamp.

### 3. Strict Access Control & Data Minimization
- **Generic 404 Guard:** Non-administrators, unauthenticated visitors, unverified admins, and disabled admins accessing `/admin` receive an identical generic 404 Not Found response (via `notFound()`), strictly concealing the existence and URL structure of the administrative area.
- **Anti-Scraping Headers:** All admin routes specify `robots: { index: false, follow: false }` and `Cache-Control: private, no-store`.
- **Admin Rate Limiting:** All administrative mutations are rate-limited to 30 actions per minute per admin.
- **Data Minimization Policy:** Platform administrators see account/event metadata and aggregate counts **only**. The global `ADMIN` role grants **zero access** to private event workspace modules (`guest:*`, `ticket:*`, `budget:*`, `form:*`, `document:*`, `vendor:*`). Admins cannot inspect attendee lists, ticket buyers, vendor contracts, form responses, budgets, or team member emails.
- **Safety Safeguards:** Administrators cannot disable their own account; admin accounts cannot be disabled directly from the UI (must be demoted via CLI first); and the platform requires that at least one enabled admin exists at all times.

### 4. Account Disabling & Event Suspension Behavior
- **Disabled Accounts:** A disabled user cannot sign in (receiving a generic "Invalid email or password" error) and cannot request password resets. Any active session is terminated immediately on the next request via direct database checks in `requireUser` and the protected layout. Public pages and prior purchases made by that user remain unaffected.
- **Suspended Events:** A centralized availability guard (`isEventPubliclyAvailable`) halts all public engagement for suspended events:
  - Public pages (`/e/[slug]`, `/join/[token]`, `/rsvp/[token]`, `/f/[publicId]`) return a generic 404 Not Found.
  - Ticket checkouts, RSVP submissions, and door check-ins are rejected.
  - Existing ticket passes (`/t/[code]`) and order receipts (`/orders/[token]`) display a calm "This event is currently unavailable" notice and hide QR codes.
  - The organizer's workspace displays a persistent red notification banner, and public settings/publishing are locked while preserving team workspace access.
  - Event owners receive generic `EVENT_SUSPENDED` / `EVENT_UNSUSPENDED` in-app notifications without the admin's internal justification.
  - Unsuspending restores all capabilities and links to their exact prior state.

### 5. Public Event Abuse Reporting
Every public event page (`/e/[publicSlug]`) includes an unobtrusive "Report this event" link in its footer:
- **No Login Required:** Attendees and visitors can submit a report anonymously without creating an account.
- **Spam Defense:** Includes an invisible honeypot field, in-memory IP rate limiting (3 reports/hour/IP, 1 report/day/IP/event), and an event-level cap of 50 open reports.
- **Privacy Preservation:** Plain text descriptions are truncated to 500 characters and stripped of HTML/markdown. No reporter IP, email, or identity is stored in the database.

---

## Project Structure

```
├── prisma/              # Prisma schema & migrations
├── public/              # Static assets
├── src/
│   ├── app/             # Next.js App Router pages, layout, & API routes
│   │   ├── api/health/  # DB health check endpoint
│   │   ├── globals.css  # Design system tokens & Tailwind CSS
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── ui/          # shadcn/ui components
│   │   └── shared/      # Shared app components
│   ├── features/        # Feature modules
│   │   ├── events/
│   │   ├── tasks/
│   │   ├── guests/
│   │   ├── vendors/
│   │   ├── forms/
│   │   ├── payments/
│   │   ├── ai/
│   │   └── ...
│   └── lib/             # Utilities (db.ts singleton, utils.ts cn helper)
├── docker-compose.yml   # PostgreSQL container configuration
├── PROGRESS.md          # Phase tracker
├── DECISIONS.md         # Design decisions log
├── BACKLOG.md           # Out-of-scope features
└── AGENT_BRIEF.md       # Full project brief
```

---

---

## Phase 9C: Production Hardening & Operations

### 1. Environment Variables Reference

All environment variables are validated at startup via Zod (`src/lib/env.ts`). In production, missing or insecure values **fail loudly** and refuse to boot.

| Variable | Required in Prod | Dev Default | Description |
|---|---|---|---|
| `DATABASE_URL` | **Yes** | `postgresql://...` | PostgreSQL connection string (pooled or direct). |
| `DIRECT_URL` | No | _none_ | Direct PostgreSQL connection for migrations in pooled environments (e.g. Supabase, PgBouncer). |
| `AUTH_SECRET` | **Yes** | _dev placeholder_ | Auth.js secret (min 32 chars, `openssl rand -hex 32`). |
| `ORDER_TOKEN_SECRET` | **Yes** | _dev placeholder_ | Token salt for order token derivation (min 32 chars, distinct from `AUTH_SECRET`). |
| `CRON_SECRET` | **Yes** | _dev placeholder_ | Bearer token / header secret for cron routes (min 32 chars, distinct). |
| `NEXT_PUBLIC_SITE_URL` | **Yes** | `http://localhost:3000` | Canonical public site URL (must use `https://` in prod). |
| `NEXTAUTH_URL` | **Yes** | `http://localhost:3000` | Auth.js callback URL (must use `https://` in prod). |
| `EMAIL_PROVIDER` | **Yes** | `console` | `smtp` (required in prod) or `console` (dev only). |
| `EMAIL_FROM` | If SMTP | `noreply@example.com` | Verified sending address. |
| `SMTP_HOST` | If SMTP | `localhost` | SMTP host (e.g., Mailpit, SES, Sendgrid). |
| `SMTP_PORT` | If SMTP | `1025` | SMTP port (e.g., 587, 465, or 1025). |
| `SMTP_SECURE` | No | `false` | `true` for TLS port 465, `false` otherwise. |
| `SMTP_USER` | If SMTP auth | _none_ | SMTP username. |
| `SMTP_PASSWORD` | If SMTP auth | _none_ | SMTP password / API token. |
| `STORAGE_PROVIDER` | **Yes** | `local` | `s3` (AWS S3, Cloudflare R2, MinIO) or `local`. |
| `STORAGE_DIR` | If local | `./storage-data` | Local directory for uploaded files outside web root. |
| `S3_BUCKET` | If s3 | _none_ | Private S3 bucket name. |
| `S3_REGION` | If s3 | `us-east-1` | S3 region. |
| `S3_ENDPOINT` | No | _none_ | Custom endpoint URL for MinIO / R2. |
| `S3_ACCESS_KEY_ID` | If s3 | _none_ | AWS Access Key ID. |
| `S3_SECRET_ACCESS_KEY` | If s3 | _none_ | AWS Secret Access Key. |
| `S3_FORCE_PATH_STYLE`| No | `false` | Set `true` for MinIO path-style bucket access. |
| `MAX_UPLOAD_MB` | No | `10` | Max file upload limit in MB (max 10, match reverse proxy). |
| `RATE_LIMIT_STORE` | **Yes** | `memory` | `postgres` (required in prod) or `memory` (dev/tests). |
| `RATE_LIMIT_SALT` | **Yes** | _dev placeholder_ | Salt for SHA-256 IP key hashing (`openssl rand -hex 16`). |
| `TRUSTED_PROXY` | **Yes** | `false` | `true` ONLY if behind a trusted proxy stripping untrusted `X-Forwarded-For`. |

---

### 2. Running Local Dev Services (Mailpit & MinIO)

You can spin up local SMTP and S3 test services without third-party cloud accounts using Docker:

```bash
docker compose --profile dev-services up -d
```

- **Mailpit Web UI**: [http://localhost:8025](http://localhost:8025) (catches all test emails)
  - Configure `.env`: `EMAIL_PROVIDER="smtp"`, `SMTP_HOST="localhost"`, `SMTP_PORT="1025"`
- **MinIO Console**: [http://localhost:9001](http://localhost:9001) (`minioadmin` / `minioadmin`)
  - S3 Endpoint: `http://localhost:9000` (auto-creates `eop-documents` bucket)
  - Configure `.env`: `STORAGE_PROVIDER="s3"`, `S3_ENDPOINT="http://localhost:9000"`, `S3_BUCKET="eop-documents"`, `S3_ACCESS_KEY_ID="minioadmin"`, `S3_SECRET_ACCESS_KEY="minioadmin"`, `S3_FORCE_PATH_STYLE="true"`

---

### 3. Running in Production Mode Locally

1. Generate distinct 32+ character secrets:
   ```bash
   openssl rand -hex 32  # Run 4 times for AUTH_SECRET, ORDER_TOKEN_SECRET, CRON_SECRET, RATE_LIMIT_SALT
   ```
2. Build the production application bundle:
   ```bash
   npm run build
   ```
3. Deploy database schema migrations:
   ```bash
   npx prisma migrate deploy
   ```
   > [!CAUTION]
   > `prisma migrate dev` and `prisma db push` are strictly forbidden in production. Always use `prisma migrate deploy`.

4. Start the production server:
   ```bash
   npm run start
   ```

5. Run the production smoke test suite:
   ```bash
   npx tsx scripts/smoke-production.ts http://localhost:3000
   ```

---

### 4. Storage Migration & Orphan Audit Tools

- **Migrate local disk files to S3** (idempotent, read-only on source, reports counts):
  ```bash
  npx tsx scripts/migrate-storage.ts
  ```
- **Audit orphaned storage files** (works with both local disk and S3, read-only):
  ```bash
  npx tsx scripts/find-orphan-files.ts
  ```

---

### 5. Scheduled Tasks & Background Cron

All background routes authenticate via `CRON_SECRET` using constant-time comparison. Supports either `x-cron-secret: <secret>` or standard `Authorization: Bearer <secret>`.

| Route | Recommended Frequency | Description |
|---|---|---|
| `/api/cron/run-reminders` | **Hourly** (`0 * * * *`) | Processes event-tomorrow and task reminders, prunes expired lookup tokens and rate limit buckets (>1 hour old). |

#### Host Scheduler (Crontab Example)
```bash
0 * * * * curl -s -f -H "Authorization: Bearer $CRON_SECRET" https://app.yourdomain.com/api/cron/run-reminders > /dev/null
```

#### GitHub Actions Workflow Example (`.github/workflows/cron.yml`)
```yaml
name: Hourly Background Jobs
on:
  schedule:
    - cron: '0 * * * *'
  workflow_dispatch:

jobs:
  cron:
    runs-on: ubuntu-latest
    steps:
      - name: Trigger Reminders and Cleanup
        run: |
          curl -s -f \
            -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}" \
            https://app.yourdomain.com/api/cron/run-reminders
```

---

## Tech Stack

| Layer      | Technology                           |
|------------|--------------------------------------|
| Framework  | Next.js 16 (App Router) + TypeScript |
| UI         | Tailwind CSS v4 + shadcn/ui          |
| Database   | PostgreSQL 16                        |
| ORM        | Prisma                               |
| Storage    | LocalDiskStorage / AWS S3 v3         |
| Rate Limit | PostgreSQL Atomic Upsert / Memory    |
| Validation | Zod                                  |
| Logging    | Safe Structured JSON Logger          |
| Code Style | ESLint + Prettier                    |

---

## Automated Testing & Safe Test Database

All tests execute against an isolated test database (`eventplatform_test`) protected by a strict runtime guard (`assertTestDatabase()`). Tests are strictly forbidden from running against development or production databases.

### Running Test Suites

```bash
# 1. Run all unit and phase test suites against isolated test database
npm run test:unit

# 2. Run Playwright end-to-end tests (production build + test database)
npm run test:e2e

# 3. Run full verification suite (lint, typecheck, unit, build, e2e)
npm run test:all

# 4. Run dependency security audit
npm run audit

# 5. Run API route and server action security classification audit
npx tsx scripts/audit-routes.ts
```

---

## Continuous Integration (CI)

GitHub Actions workflow is located at [`.github/workflows/ci.yml`](.github/workflows/ci.yml):
- **Triggers:** Push to `main` and Pull Requests targeting `main`.
- **Permissions:** Top-level `permissions: contents: read` only (zero secrets required).
- **Concurrency:** Automatically cancels in-progress runs on new pushes to the same branch.
- **Jobs:**
  1. `Lint & Typecheck`: Runs ESLint, TypeScript compiler checks, and route classification scanner.
  2. `Unit & Phase Tests`: Executes with an ephemeral PostgreSQL 16 service container against `eventplatform_test`.
  3. `Playwright E2E Tests`: Builds production bundle and runs browser specs with failure-only artifact uploading.
- **Dependabot:** [`.github/dependabot.yml`](.github/dependabot.yml) configured for weekly npm and GitHub Actions updates.

---

## Deploying

For full step-by-step production deployment instructions, hosting comparisons (Serverless PaaS vs Single VPS Docker), backup and restore drills, email deliverability records (SPF, DKIM, DMARC), and disaster recovery protocols, consult:

📖 **[Production Deployment Guide (`docs/DEPLOYMENT.md`)](docs/DEPLOYMENT.md)**  
📋 **[Production Launch Checklist (`docs/LAUNCH-CHECKLIST.md`)](docs/LAUNCH-CHECKLIST.md)**  
🛡️ **[Security & Quality Review (`docs/SECURITY-REVIEW.md`)](docs/SECURITY-REVIEW.md)**

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start development server (port 3000) |
| `npm run build` | Generate Prisma client and build Next.js production standalone bundle |
| `npm run start` | Start Next.js production server |
| `npm run lint` | Run ESLint across codebase |
| `npm run typecheck` | Run TypeScript type checks (`tsc --noEmit`) |
| `npm run test:unit` | Run all unit and phase test suites against test database |
| `npm run test:e2e` | Run Playwright Chromium end-to-end test suite |
| `npm run test:all` | Run complete pipeline: lint, typecheck, unit, build, e2e |
| `npm run audit` | Run npm security vulnerability audit |

---

## License

Private — all rights reserved.
