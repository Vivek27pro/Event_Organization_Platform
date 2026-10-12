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

- Open [http://localhost:3000](http://localhost:3000) — to view the Event Platform home page.
- Open [http://localhost:3000/register](http://localhost:3000/register) — register a new account.
- Open [http://localhost:3000/login](http://localhost:3000/login) — sign in.
- Open [http://localhost:3000/dashboard](http://localhost:3000/dashboard) — protected user dashboard.
- Open [http://localhost:3000/dashboard/events](http://localhost:3000/dashboard/events) — "My Events" list with search & status filters.
- Open [http://localhost:3000/dashboard/events/new](http://localhost:3000/dashboard/events/new) — 7-step guided event creation wizard.
- Open [http://localhost:3000/dashboard/events/[id]](http://localhost:3000/dashboard/events/[id]) — Event Control Center (Overview tab).
- Open [http://localhost:3000/dashboard/events/[id]/tasks](http://localhost:3000/dashboard/events/[id]/tasks) — Event Tasks tab (CRUD, filters, quick status updates).
- Open [http://localhost:3000/dashboard/events/[id]/schedule](http://localhost:3000/dashboard/events/[id]/schedule) — Event Schedule / Agenda tab (grouped by day, bounds check).
- Open [http://localhost:3000/dashboard/events/[id]/guests](http://localhost:3000/dashboard/events/[id]/guests) — Event Guests tab (guest list, CSV import, invite links, check-in).
- Open [http://localhost:3000/dashboard/events/[id]/vendors](http://localhost:3000/dashboard/events/[id]/vendors) — Event Vendors tab (vendor pipeline, costs, dynamic payment status, overdue tracking).
- Open [http://localhost:3000/dashboard/events/[id]/budget](http://localhost:3000/dashboard/events/[id]/budget) — Event Budget tab (total budget, category allocations, spent/committed/remaining, expenses log).
- Open [http://localhost:3000/dashboard/events/[id]/forms](http://localhost:3000/dashboard/events/[id]/forms) — Event Forms tab (custom registration & feedback forms, public links, response inspector).
- Open [http://localhost:3000/dashboard/events/[id]/documents](http://localhost:3000/dashboard/events/[id]/documents) — Event Documents tab (secure uploads, vendor contract linkage, quota tracker).
- Open [http://localhost:3000/dashboard/events/[id]/tickets](http://localhost:3000/dashboard/events/[id]/tickets) — Event Tickets tab (ticket tiers, price & quantity limits, orders list).
- Open [http://localhost:3000/dashboard/events/[id]/settings](http://localhost:3000/dashboard/events/[id]/settings) — Event Settings & Lifecycle tab (including Public Event Page slug, contact email, and RSVP link toggles).
- Open [http://localhost:3000/dashboard/calendar](http://localhost:3000/dashboard/calendar) — Master Calendar (Month Grid & List views, includes vendor payment due milestones).
- Open [http://localhost:3000/e/[publicSlug]](http://localhost:3000/e/[publicSlug]) — Public Event Page (clean attendee-facing event overview, schedule, and free ticket checkout).
- Open [http://localhost:3000/orders/[token]](http://localhost:3000/orders/[token]) — Attendee Order Confirmation page (ticket overview, secret online meeting URL for attendees).
- Open [http://localhost:3000/rsvp/[token]](http://localhost:3000/rsvp/[token]) — Public Personal RSVP page (confirm/decline with party size).
- Open [http://localhost:3000/join/[token]](http://localhost:3000/join/[token]) — Public General Registration page (capacity-checked, updates existing emails).
- Open [http://localhost:3000/f/[publicId]](http://localhost:3000/f/[publicId]) — Public custom Form response page (validation, field types, anti-spam honeypot).
- Open [http://localhost:3000/profile](http://localhost:3000/profile) — view and edit profile name / change password.
- Open [http://localhost:3000/api/health](http://localhost:3000/api/health) — returns `{"status":"ok"}` confirming database connectivity.

### Local Development Demo Account
> [!IMPORTANT]
> The demo account `organizer@example.com` (`Password123!`) is strictly for **LOCAL DEVELOPMENT ONLY** and must **NEVER** be created or deployed in production environments.
> To initialize or update this local development user, run:
> ```bash
> npx tsx scripts/dev-create-demo-user.ts
> ```
> This script strictly refuses to execute whenever `NODE_ENV=production`.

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

### 7. Storage Consistency Audit (Non-destructive)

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

## Tech Stack

| Layer      | Technology                           |
|------------|--------------------------------------|
| Framework  | Next.js 16 (App Router) + TypeScript |
| UI         | Tailwind CSS v4 + shadcn/ui          |
| Database   | PostgreSQL 16                        |
| ORM        | Prisma                               |
| Validation | Zod                                  |
| Code Style | ESLint + Prettier                    |

---

## Scripts

| Command         | Description                  |
|-----------------|------------------------------|
| `npm run dev`   | Start dev server (port 3000) |
| `npm run build` | Production build             |
| `npm run lint`  | Run ESLint                   |

---

## License

Private — all rights reserved.
