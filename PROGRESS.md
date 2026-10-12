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

## Current Phase
- **Phase 6C — Digital Ticket QR, My Tickets & Event Customization (In Progress)**: Digital ticket page (`/t/[code]`), server-generated QR codes, order page ticket management, holder name editing, My Tickets dashboard & email lookup token flow, event theme & accent customization with accessible contrast calculation, attention rules, and test suite.

## Roadmap Note
- **Phase 4A**: Guests & RSVP (Completed)
- **Phase 4B**: Vendors & Budget Tracking (Completed)
- **Phase 5A**: Custom Forms (Completed)
- **Phase 5B**: Documents & Attachments (Completed)
- **Phase 6**: Attendee Tickets & Registration Payments
  - **Phase 6A**: Ticket Types, Public Event Page & FREE Registration (Completed)
  - **Phase 6C**: Digital Ticket QR, My Tickets Page & Event Page Customization (In Progress)
- **Phase 7**: Check-in Scanning & Attendee Experience
- **Phase 8**: Public Event Discovery
- **Phase 9**: AI Co-Pilot & Automation
- **Phase 6B (Postponed)**: Razorpay Test Payments (postponed until Razorpay account is ready; paid tickets remain blocked at checkout with "Online payment coming soon")

## Known Issues
_(none)_

