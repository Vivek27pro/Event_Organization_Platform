# Progress Tracker — Event Organization Platform

## Completed Phases
- **Phase 0 — Project setup**: Next.js 15, Tailwind, shadcn setup, PostgreSQL with Docker/native fallback, Prisma client, health API, baseline docs.
- **Phase 1 — Auth, Roles & Permissions**: User registration, authentication via Auth.js (Credentials), password hashing with bcrypt, email verification & password reset flows, protected dashboard & profile, permission helpers, in-memory rate limiting.
- **Phase 2 — Core Event Lifecycle**: Event models, system & custom categories, 7-step wizard (draft/publish), "My Events" dashboard, basic event details, edit wizard, role-based ownership permissions, and audit logging.
- **Phase 3A — Event Control Center & Tasks**: Event workspace layout (/dashboard/events/[id]/* with Overview, Tasks, Settings tabs), real-time Control Center overview with rule-based attention engine, Task management (CRUD, overdue calculation, filters, quick status change, role-based permissions).
- **Phase 3B — Calendar & Event Schedule**: Cross-event Master Calendar page (`/dashboard/calendar`) with Month Grid & List views, Event Agenda/Schedule module inside event workspace (`/dashboard/events/[id]/schedule`), day grouping, schedule validation with event bounds warning, Attention Rule 7 for schedule items, Schedule card in Overview, and role-based permissions.
- **Phase 4A — Guests & RSVP**: Guest list management, CSV import with formula sanitization, console simulated invitations, public `/rsvp/[token]` and `/join/[token]` links, capacity checks, attention rules (8, 9, 10), Control Center registration metrics, and role-based guest permissions.
- **Phase 4B — Vendors & Budget Tracking**: Vendor directory with pipeline status tracking, service categories, dynamic payment status calculation, INR paise money storage capped at ₹1 crore, budget plans & out-of-pocket expenses, pure computation of spent/committed/remaining, Control Center financial cards, attention rules (11-16), Master Calendar vendor payment due items, and strict role gates (OWNER, MANAGER, FINANCE).

## Current Phase
- **Phase 5A — Forms**: Custom registration and survey forms, public `/f/[publicId]` link, form responses dashboard.

## Roadmap Note
- **Phase 4A**: Guests & RSVP (done)
- **Phase 4B**: Vendors & Budget Tracking (done)
- **Phase 5A**: Forms (current)
- **Phase 5B**: Documents (contract & quote attachments, file management)
- **Phase 6**: Tickets (attendee ticket tiers, pricing, and checkout; note: paying vendors through the platform is in BACKLOG)
- **Phase 7**: Public Event Pages & Attendee Experience
- **Phase 8**: AI Co-Pilot & Automation

## Known Issues
_(none)_

