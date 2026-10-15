# Progress Tracker — Event Organization Platform

## Completed Phases
- **Phase 0 — Project setup**: Next.js 15, Tailwind, shadcn setup, PostgreSQL with Docker/native fallback, Prisma client, health API, baseline docs.
- **Phase 1 — Auth, Roles & Permissions**: User registration, authentication via Auth.js (Credentials), password hashing with bcrypt, email verification & password reset flows, protected dashboard & profile, permission helpers, in-memory rate limiting.
- **Phase 2 — Core Event Lifecycle**: Event models, system & custom categories, 7-step wizard (draft/publish), "My Events" dashboard, basic event details, edit wizard, role-based ownership permissions, and audit logging.
- **Phase 3A — Event Control Center & Tasks**: Event workspace layout (/dashboard/events/[id]/* with Overview, Tasks, Settings tabs), real-time Control Center overview with rule-based attention engine, Task management (CRUD, overdue calculation, filters, quick status change, role-based permissions).
- **Phase 3B — Calendar & Event Schedule**: Cross-event Master Calendar page (`/dashboard/calendar`) with Month Grid & List views, Event Agenda/Schedule module inside event workspace (`/dashboard/events/[id]/schedule`), day grouping, schedule validation with event bounds warning, Attention Rule 7 for schedule items, Schedule card in Overview, and role-based permissions.
- **Phase 4A — Guests & RSVP**: Guest list management, CSV import with formula sanitization, console simulated invitations, public `/rsvp/[token]` and `/join/[token]` links, capacity checks, attention rules (8, 9, 10), Control Center registration metrics, and role-based guest permissions.
- **Phase 4B — Vendors & Budget Tracking**: Vendor directory with pipeline status tracking, service categories, dynamic payment status calculation, INR paise money storage capped at ₹1 crore, budget plans & out-of-pocket expenses, pure computation of spent/committed/remaining, Control Center financial cards, attention rules (11-16), Master Calendar vendor payment due items, and strict role gates (OWNER, MANAGER, FINANCE).
- **Phase 5A — Custom Forms**: Custom form builder with 10 field types, 3 built-in templates, live preview, URL-safe cryptographically secure public ID, public submission page (`/f/[publicId]`) with rate limiting and silent honeypot anti-abuse, response viewer with submitted time and fields snapshot preservation, Control Center metrics card, attention rules (17 & 18), and strict PII protection in audit logs.
- **Phase 5B — Documents & Attachments**: Secure document center with StorageProvider architecture outside web root (`STORAGE_DIR`), magic-byte content validation, traversal-safe 32-hex keys, 10MB/50-file/200MB limits, authenticated stream downloads, generic 404 for unauthorized requests, orphan audit script, vendor document count resolution, Control Center metrics, attention rules (19 & 20), and strict role gates (FINANCE restricted to contracts/invoices).
- **Phase 6A — Ticket Types, Public Event Page & Free Registration**: Ticket type management (free & paid preview with integer paise and ₹1L max), public event page (`/e/[publicSlug]`) with schedule & organizer contact, public free checkout with anti-spam honeypot and rate limiting, deterministic idempotent order access token derivation, confirmation page (`/orders/[token]`) with online meeting link protection, strict parameterized `SELECT ... FOR UPDATE` row locks preventing overselling, shared capacity calculation between guests and tickets, attention rules 21-24, and strict buyer PII protection.
- **Phase 6C — Digital Ticket QR, My Tickets & Event Customization**: Digital ticket page (`/t/[code]`) with server-side QR generation (`qrcode`), print-friendly styles, generic 404 security view, meeting link protection, and status handling (`VALID`, `USED`, `CANCELLED`); order page ticket pass list with pre-event attendee holder name editing; My Tickets dashboard (`/dashboard/my-tickets`) with email verification gate; passwordless lookup flow (`/my-tickets`) with 30-minute expiring hashed tokens (`TicketLookupToken`); event theme & visual customization (accent colors, 6 swatches, theme mode, tagline, banner URL) with WCAG 2.1 AA 4.5:1 contrast calculations and safe CSS custom variables; Attention Rule 25 (published event without banner); and token pruning script (`scripts/cleanup-lookup-tokens.ts`).
- **Phase 7A — Team Invites & QR Check-in**: Team invite management with SHA-256 hashed 7-day tokens and 20-member cap; verified-email invite acceptance flow (`/invite/[token]`) with relative return URL validation and privacy protection; unified explicit 26-action `ROLE_PERMISSIONS_MATRIX` and dynamic capability matrix in settings; door check-in dashboard (`/dashboard/events/[id]/checkin`) with native `BarcodeDetector` camera scanner and pure-JS `jsQR` fallback, manual & USB barcode entry, audio/haptic signals, and high-contrast color-blind friendly states; atomic conditional check-in writes with concurrency lock; door attendee guest-list check-in (marking `ATTENDED`); undo check-in restricted to OWNER/MANAGER with zero-PII audit logging; live check-in counters polling every 10s; Control Center check-in metric card and attention rules 26 & 27.
- **Phase 7B — Notifications & Analytics**: In-app notification center with 14 type catalog across ACTIVITY, REMINDERS, and TEAM categories; strict zero-PII titles and bodies; permission-matrix recipient resolver; fan-out cap (50); deduplication and unread batching; user-level preferences (`/dashboard/notifications/settings`) with mandatory removal notice preservation; dashboard header bell icon with unread badge and 30s visibility polling; paginated notifications list (`/dashboard/notifications`) with per-item read/unread/delete and text fallback for lost event access; idempotent CRON reminder job (`/api/cron/run-reminders`) protected by `CRON_SECRET` with constant-time check and failed attempt rate limiting; retention cleanup (>90d read, >180d all, expired lookup tokens); dev script `scripts/dev-run-reminders.ts`; Event Analytics dashboard (`/dashboard/events/[id]/analytics`) with strict server-side section isolation (FINANCE gets budget/vendors only, GUEST_MANAGER gets registrations/tickets/forms only, VOLUNTEER blocked), 7d/30d/All time selectors, zero-filled daily buckets, pure SVG/CSS bar and line charts with tabular accessible fallbacks, and Overview "See analytics" link.

## Current Phase
- **Phase 8A — AI Foundation & Generate Plan**: (In progress — AI provider abstraction, safety allowlist context builder, strict Zod schemas, reviewable suggestions with selective accept/reject, duplicate protection, audit logging).

## Roadmap Note
- **Phase 4A**: Guests & RSVP (Completed)
- **Phase 4B**: Vendors & Budget Tracking (Completed)
- **Phase 5A**: Custom Forms (Completed)
- **Phase 5B**: Documents & Attachments (Completed)
- **Phase 6**: Attendee Tickets & Registration Payments
  - **Phase 6A**: Ticket Types, Public Event Page & FREE Registration (Completed)
  - **Phase 6C**: Digital Ticket QR, My Tickets Page & Event Page Customization (Completed)
- **Phase 7**: Event Operations & Attendee Experience
  - **Phase 7A**: Team Invites & QR Check-in (Completed)
  - **Phase 7B**: Notifications & Analytics (Completed)
- **Phase 8**: AI Co-Pilot & Automation (Split into 8A and 8B)
  - **Phase 8A**: AI Foundation & Generate Plan (In Progress)
  - **Phase 8B**: Check My Event + Timeline + Smart Nudges (Next)
- **Phase 9**: Public Event Discovery & Dashboard Home
- **Phase 6B (Postponed)**: Razorpay Test Payments (postponed until Razorpay account is ready; paid tickets remain blocked at checkout with "Online payment coming soon")

## Known Issues
_(none)_

