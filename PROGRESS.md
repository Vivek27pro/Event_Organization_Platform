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

## Current Phase
- **Phase 7A — Team Invites & QR Check-in**: (IN PROGRESS — Event team member email invitation with roles, unified permission matrix refactor, door check-in scanner with camera QR detector and manual entry, single-winner conditional check-in write, guest list check-in, recent check-ins & undo check-in, check-in metrics card & attention rules).

## Roadmap Note
- **Phase 4A**: Guests & RSVP (Completed)
- **Phase 4B**: Vendors & Budget Tracking (Completed)
- **Phase 5A**: Custom Forms (Completed)
- **Phase 5B**: Documents & Attachments (Completed)
- **Phase 6**: Attendee Tickets & Registration
  - **Phase 6A**: Ticket Types, Public Event Page & FREE Registration (Completed)
  - **Phase 6C**: Digital Ticket QR, My Tickets Page & Event Page Customization (Completed)
- **Phase 7**: Team Management & Attendee Check-in
  - **Phase 7A**: Team Invites & QR Check-in (In Progress)
  - **Phase 7B**: Notifications & Analytics (Next)
- **Phase 8**: Public Event Discovery
- **Phase 9**: AI Co-Pilot & Automation
- **Phase 6B (Postponed)**: Razorpay Test Payments (postponed until Razorpay account exists; paid tickets remain blocked at checkout with "Online payment coming soon")

## Known Issues
_(none)_

