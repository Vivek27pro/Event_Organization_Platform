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

## Phase 1 — Authentication, Roles & Permissions
| # | Decision | Reason |
|---|----------|--------|
| 6 | Use Auth.js v5 (`next-auth@beta`, version `5.0.0-beta.32`) with Credentials provider | Official Next.js 15/16 App Router standard. Decouples edge configuration (`auth.config.ts`) from Node runtime provider logic (`auth.ts`). |
| 7 | Use `bcryptjs` with 12 salt rounds for password hashing | Pure JavaScript implementation ensuring identical cryptographic behavior across local, containerized, and CI/CD environments without native C++ compilation dependencies. |
| 8 | Store only SHA-256 hashes of verification and password reset tokens | Prevents token hijacking even if database snapshots are compromised. Raw 32-byte tokens are never persisted in plaintext. |
| 9 | In-memory sliding-window rate limiter (5 requests/minute per IP) | Protects `/login`, `/register`, `/forgot-password`, `/reset-password`, and `/change-password` from brute-force attacks in Phase 1 without external infrastructure. **Must be replaced with a shared distributed store (e.g. Redis / Upstash) in multi-instance production deployments.** |
| 10 | Generic error messages for credential failures and forgot-password requests | Prevents account enumeration by returning identical responses ("Invalid email or password" / "If an account exists...") regardless of whether the target email is registered. |
| 11 | Permissions architecture with global roles and future per-event extension points | Implements clean `can(user, action, resource)` and `requireUser()` helpers today for `ADMIN` vs `USER`, with clear extension hooks reserved for Phase 2 event-level roles (`ORGANIZER`, `STAFF`, etc.). |

