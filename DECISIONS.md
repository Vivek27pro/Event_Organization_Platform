# Decisions Log — Event Organization Platform

Decisions made when the brief was ambiguous or required engineering choices. Each entry explains the choice and why.

## Phase 0 — Project Setup
| # | Decision | Reason |
|---|----------|--------|
| 1 | Use Docker Compose for PostgreSQL (`eventplatform` DB) with support for local native PostgreSQL | Ensures portability across containerized and native environments with identical DB credentials. |
| 2 | Use Geist font and modern Tailwind CSS design tokens with full light/dark mode variables | Clean typography and consistent aesthetic out of the box with zero runtime penalty. |
| 3 | Feature-based modular directory structure under `src/features/{events,tasks,guests,vendors,forms,payments,ai}` | Keeps domain logic, schemas, and services encapsulated and scalable for subsequent phases. |
| 4 | Prisma singleton configured in `src/lib/db.ts` and `src/lib/utils.ts` for shadcn `cn` utility | Standardized access to database and Tailwind class merging across all features. |
| 5 | Minimal placeholder User model for initial migration | Validates Prisma migrations and PostgreSQL connectivity without preempting Phase 1 auth models. |
