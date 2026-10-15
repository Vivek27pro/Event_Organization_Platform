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

## Phase 2 — Core Event Lifecycle
| # | Decision | Reason |
|---|----------|--------|
| 12 | Store all event dates and timestamps in UTC, format in user's local timezone on client | Eliminates DST calculation bugs and timezone ambiguities across distributed teams and attendees. |
| 13 | Store monetary amounts strictly in integer paise (`totalBudgetPaise`) | Eliminates floating-point rounding errors (e.g. `0.1 + 0.2 !== 0.3`). 1 Rupee = 100 paise. Formatted as ₹ on display. |
| 14 | Soft deletion policy: only DRAFT events can be deleted; PUBLISHED events must be CANCELLED | Ensures audit compliance, preserves ticket/attendee records, and prevents accidental data destruction for public events. |
| 15 | Automatic creator assignment as `OWNER` in `EventMember` | Enforces unified role-based authorization from Day 1 so subsequent phases (Manager, Finance, Volunteer) build on the same membership table. |
| 16 | Dedicated `AuditLog` table for event mutations (`EVENT_PUBLISHED`, `EVENT_CANCELLED`, `EVENT_DELETED`) | Provides immutable operational history with JSON metadata for security and traceability. |
| 17 | Slug-based idempotent category seeding with support for user-scoped custom categories | System categories are protected and accessible to all; user-defined categories are private to their creator with length and duplicate checks. |

## Phase 3A — Event Control Center & Tasks
| # | Decision | Reason |
|---|----------|--------|
| 18 | Compute overdue dynamically rather than storing as a database column | Avoids stale booleans, clock drift, and requirement for background cron jobs. A task is overdue if `deadline < now && status !== "COMPLETED"`. |
| 19 | Pure rule-based attention engine in `src/features/events/attention.ts` | Decouples business rules from React components. Pure function accepts current timestamp, making rules 100% deterministic, testable, and maintainable. |
| 20 | Per-event role permission matrix for tasks | OWNER and MANAGER get full task CRUD; VOLUNTEER can view tasks and update status of tasks assigned specifically to them; FINANCE and GUEST_MANAGER have read-only access; non-members get zero access. |
| 21 | Strict policy against fake or hardcoded mock statistics | Trust is paramount. Cards for unbuilt modules (Registrations, Revenue, Confirmed Vendors) explicitly display "Not set up yet" with future phase references. |
| 22 | Unified workspace layout (`/dashboard/events/[id]/*`) with horizontal tabs | Provides seamless context across Overview, Tasks, and Settings tabs with responsive horizontal scrolling on mobile viewports. |

## Phase 3B — Calendar & Event Schedule
| # | Decision | Reason |
|---|----------|--------|
| 23 | Build custom lightweight Month Grid (`generateMonthGrid`) instead of importing heavy calendar packages | Avoids bloating bundle size (e.g. FullCalendar / BigCalendar are 200KB+ and have complex SSR hydration issues). Pure utility handles leap years (Feb 29), month boundaries, Sunday-start offsets, and pad cells cleanly. |
| 24 | Pure warning bounds logic for schedule items (`checkScheduleBounds`) | Highlights schedule items scheduled outside event start/end dates with an amber warning banner while still permitting saving to accommodate setup, tear-down, or afterparties. |
| 25 | Isolated pure Calendar data builder (`buildCalendarItems`) | Converts events, accessible tasks, and schedule items into unified calendar entries strictly scoped to events the user is an active member of. Ensures zero data leakage between organizations. |
| 26 | Attention Rule 7 pure schedule validation | Nudges organizers if a PUBLISHED event is starting within 30 days but has zero schedule items, keeping the attention engine pure and side-effect free. |

## Phase 4A — Guests & RSVP
| # | Decision | Reason |
|---|----------|--------|
| 27 | Use `papaparse` for CSV parsing | Mature, battle-tested, RFC 4180-compliant library that works seamlessly across browser previews and Node server environments with fast streaming and robust header normalization. |
| 28 | Proactive CSV formula injection sanitization | Spreadsheet software (Excel, Calc) executes formulas starting with `=`, `+`, `-`, or `@`. `sanitizeCsvCell` prefixes any leading trigger character with a single quote `'` during ingest to neutralize code execution risks upon future export. |
| 29 | Store only SHA-256 hashes of personal and general RSVP tokens | The plaintext 32-byte hexadecimal random token is shown strictly once when generated (or passed in URL parameters). Persisting only the SHA-256 hash ensures links cannot be reverse-engineered from database backups or unauthorized DB reads. Regenerating immediately invalidates previous links. |
| 30 | Opaque generic responses for invalid, expired, or disabled public RSVP links | The public `/rsvp/[token]` and `/join/[token]` pages return an identical, friendly "Invitation Unavailable" UI for non-existent tokens, unassociated guests, unpublished events, or disabled links, strictly preventing event or guest enumeration by malicious actors. |
| 31 | Pure Zod string enums for client-side schemas | Avoided importing Prisma runtime enums into client components to prevent Turbopack bundle errors (`Cannot convert undefined or null to object`). `guestStatusEnum` is defined natively with Zod. |
| 32 | Privacy-first AuditLog policy for guests | Guest emails and phone numbers are strictly classified as PII and never written into `AuditLog.metadata`. Only anonymized event IDs, status changes, and aggregate batch counts are recorded. |

## Phase 4B — Vendors & Budget Tracking
| # | Decision | Reason |
|---|----------|--------|
| 33 | Money stored strictly in integer paise with ₹1,00,00,000 (1 crore) maximum per single amount | PostgreSQL 32-bit signed `Int` is capped at 2,147,483,647 paise (~₹2.14 crore). Capping single amounts to ₹1,00,00,000 (1,000,000,000 paise) via Zod schemas prevents database integer overflow errors while accommodating large event budgets. Conversion between rupees and paise is handled via pure, integer-based functions (`rupeesToPaise`, `paiseToRupees`) with zero floating-point accumulation errors. |
| 34 | Pure formulas for Spent, Committed, and Remaining budget metrics | `spent = sum(expenses) + sum(vendor paidPaise)` (CANCELLED vendors included only if money was disbursed); `committed = sum(max(costPaise - paidPaise, 0))` for `CONFIRMED` or `COMPLETED` vendors; `remaining = plannedPaise (or totalBudgetPaise) - spent - committed`. Vendors without an explicit category are grouped under `OTHER`. Decoupled pure function `calculateBudgetSummary` enables deterministic unit testing and guarantees consistency across Overview cards, Budget tabs, and Attention rules. |
| 35 | Dynamic computation of Vendor Payment Status | Rather than persisting redundant status columns in Postgres, payment status is dynamically derived: `UNPAID` when paid = 0, `PARTIAL` when 0 < paid < cost, `PAID` when cost > 0 and paid >= cost, and "No cost set" when cost = 0. Overdue payments are computed against current UTC date. |
| 36 | Strict vendor privacy in AuditLog and logs | Vendor names, phones, emails, and contact persons are sensitive data. AuditLog records for `VENDOR_DELETED`, `EXPENSE_DELETED`, `VENDOR_PAID_CHANGED`, and `EVENT_BUDGET_CHANGED` log only IDs, previous/new numeric amounts, and category types. Contact details are never written to audit logs or console logs. |
| 37 | Role-based financial isolation (`OWNER`, `MANAGER`, `FINANCE`) | Only `OWNER`, `MANAGER`, and `FINANCE` roles are granted permissions for vendor management (`vendor:*`), budget plans (`budget:*`), and expenses (`expense:*`). Other members (`GUEST_MANAGER`, `VOLUNTEER`) and non-members are blocked from accessing vendor contact details, contract costs, or budget figures. |

## Phase 5A — Custom Forms
| # | Decision | Reason |
|---|----------|--------|
| 38 | Public ID stored in plain text as a public URL identifier, not a secret credential | The `publicId` is designed for public sharing and distribution across social media, emails, and flyers. Storing it as plaintext in Postgres allows organizers to inspect, retrieve, and copy the link at any time without token regeneration. Security is guaranteed by high-entropy cryptographic generation (22+ URL-safe alphanumeric characters, ~132 bits of entropy) preventing enumeration. |
| 39 | In-memory IP rate limiting on public form submissions | Protects public `/f/[publicId]` endpoints from robotic floods, submission stuffing, and denial-of-service attempts by enforcing a sliding window cap (10 submissions per minute per IP address). For multi-instance production environments, this can transition to Redis. |
| 40 | Silent honeypot anti-spam defense (`_hp_trap`) | Automated bots typically populate all hidden inputs. When the honeypot field is filled, the server action responds with a 200 OK and thank-you confirmation message without writing to the database, effectively nullifying bot traffic without notifying adversaries. |
| 41 | Snapshot preservation for form responses | Form fields evolve over time as organizers adjust options or remove questions. Storing `fieldsSnapshot` (an array of `{id, label, type}`) alongside the submission in `FormResponse` guarantees that historical answers remain fully intelligible and correctly labeled in the response viewer even if fields are later modified or deleted. |
| 42 | Strict PII protection for form answers | Custom form responses frequently contain sensitive personal data (full names, phone numbers, diet, health notes). Form answers are strictly excluded from console logs and `AuditLog.metadata`. Audit logs record only operational milestones (`FORM_PUBLISHED`, `FORM_CLOSED`, `FORM_DELETED` with aggregate count, `FORM_RESPONSE_DELETED`). |

## Phase 5B — Documents & Attachments
| # | Decision | Reason |
|---|----------|--------|
| 43 | StorageProvider abstraction with storage outside public web directory (`STORAGE_DIR`) | Storing files in `./storage-data` (outside `/public`) prevents direct unauthenticated HTTP access. The `StorageProvider` interface (`src/lib/storage.ts`) completely decouples file I/O from business logic, allowing future drop-in replacement with AWS S3, Cloudflare R2, or Google Cloud Storage without altering application code. |
| 44 | Server-generated 32-hex character unguessable storage keys and strict traversal checks | User-supplied filenames are never used for filesystem paths. Storage keys are generated server-side with 128 bits of cryptographic entropy (`/^[a-f0-9]{32}$/`). The storage layer enforces strict regex validation and directory containment, entirely preventing path traversal attacks (such as `../../etc/passwd`). |
| 45 | Magic-byte signature and OpenXML structure validation | Validates actual file content bytes rather than trusting file extensions or browser-supplied MIME types. PDF, PNG, JPEG, and WEBP signatures are strictly verified. DOCX and XLSX require valid ZIP magic bytes plus OpenXML package markers. TXT and CSV reject any binary or null bytes (`0x00`), and SVGs/HTML are explicitly prohibited to prevent XSS. |
| 46 | Authenticated download route with generic 404 for unauthorized access | Files are served exclusively through `/api/events/[id]/documents/[docId]/download`. Each request enforces session authentication and role permissions. To prevent file enumeration, unauthorized members and non-members receive a generic 404 Not Found response identical to a missing file. Headers set `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, and `Cache-Control: private, no-store`. |
| 47 | In-memory rate limiting for upload and download endpoints | Uploads are capped at 10 requests per minute per IP, and downloads at 60 requests per minute per IP, mitigating automated document scraping and denial-of-service storage exhaustion. |
| 48 | Strict omission of filenames and file contents from AuditLog and console | Document filenames and contents may contain confidential financial or personal information. AuditLog records log only event ID, category, and byte size. Original filenames and binary buffers are strictly barred from audit records and console logs. |
| 49 | Route handler multipart body processing with early Content-Length validation | Multipart uploads are processed in Next.js App Router route handlers. An early check on the `Content-Length` header rejects requests exceeding 10 MB before reading entire payloads into memory, with a secondary buffer length assertion during streaming. |

## Phase 6A — Ticket Types, Public Event Page & Free Registration
| # | Decision | Reason |
|---|----------|--------|
| 50 | Integer paise for ticket prices with ₹1,00,000 (10,000,000 paise) limit and max 10 tickets per order | Postgres 32-bit signed `Int` maxes out at ~₹2.14 crore in paise. Capping tickets at ₹1,00,000 and orders at 10 tickets guarantees total order paise never exceeds ₹10,00,000 (100,000,000 paise), staying safely below the 32-bit limit with zero possibility of integer overflow. |
| 51 | Parameterized `SELECT ... FOR UPDATE` row lock on `Event` inside Prisma transaction | High-concurrency ticket checkouts (e.g. 20 simultaneous requests for 5 spots) require strict serialization. Using a raw parameterized query (`tx.$queryRaw\`SELECT id FROM events WHERE id = ${eventId} FOR UPDATE\``) locks the event row, serializes concurrent checkouts, guarantees atomic capacity checks, and completely prevents overselling. |
| 52 | Token security: DB stores only SHA-256 hash; token deterministically derived via HMAC-SHA256 from `idempotencyKey` | Plaintext order access tokens are never persisted in the database. Deriving the 43-character URL-safe token via HMAC-SHA256 from the client's `idempotencyKey` using the server secret allows retries/double-clicks with the same key to return the exact existing order link without needing plaintext DB storage. |
| 53 | Unified shared event capacity math (`computeEventOccupancy`) | Events share finite physical/venue capacity. Headcount from confirmed/registered guests (Phase 4A) is unified with completed ticket orders (Phase 6A). Both `/join` registrations and ticket purchases now enforce this combined total against `Event.maxCapacity`. |
| 54 | In-memory sliding-window rate limiting & silent honeypot defense | Public event page `/e/[publicSlug]` is capped at 60 views/min/IP and checkout is capped at 10 requests/min/IP. The checkout form includes a hidden `honeypot` trap; bots filling this trap receive a 200 OK simulated response without DB writes or ticket issuance. |
| 55 | Strict buyer personal data privacy | Attendee names, emails, and phone numbers are classified as PII. They are never written to `AuditLog.metadata` or console logs (outside of the simulated email dispatch log). Only ticket quantities and IDs are logged. |

## Phase 6C — Digital Ticket QR, My Tickets & Event Customization
| # | Decision | Reason |
|---|----------|--------|
| 56 | Server-side QR Code Generation with `qrcode` library | QR codes are generated strictly server-side using the battle-tested, zero-network `qrcode` library. Third-party QR APIs are prohibited to prevent external exposure of ticket codes, visitor IPs, or scanning patterns. The QR encodes exclusively the raw `Ticket.code` without buyer personal data or query parameters. |
| 57 | Virtual Meeting Link Visibility Restricted to Ticket Holders | Virtual meeting URLs are never displayed on public event pages (`/e/[publicSlug]`). They are served exclusively on `/orders/[token]`, individual digital ticket passes (`/t/[code]`), and confirmed RSVP links (`/rsvp/[token]`), preventing URL scraping, unauthenticated entry, and meeting disruptions (Zoombombing). |
| 58 | Passwordless Ticket Lookup with SHA-256 Hashed Expiring Tokens | The public `/my-tickets` lookup form returns an identical generic response regardless of whether orders exist. Valid lookups generate a 32-character URL-safe random token, store strictly its SHA-256 hash in `TicketLookupToken` with a 30-minute expiration window, and dispatch the link via simulated email. Expired tokens are pruned via `scripts/cleanup-lookup-tokens.ts`. |
| 59 | Safe CSS Custom Variables & WCAG AA Contrast Evaluation | Event branding is constrained to strict `#RRGGBB` hex codes and theme mode enums applied via inline CSS custom variables (`--event-accent`, `--event-accent-foreground`), preventing arbitrary CSS or HTML injection attacks. A pure WCAG 2.1 relative luminance calculator evaluates contrast against white text; if contrast drops below 4.5:1, dark text (`#0F172A`) is automatically applied to maintain accessibility. |
## Phase 7A — Team Invites & QR Check-in
| # | Decision | Reason |
|---|----------|--------|
| 60 | Client-side QR scanning with Native BarcodeDetector and `jsQR` software fallback | Video streams from the camera are processed entirely in the browser and never uploaded over the network. Modern Android and Chromium desktop browsers use the hardware-accelerated `BarcodeDetector` API for high-speed scanning; iOS Safari and Firefox seamlessly fall back to pure JS frame decoding via `jsQR`. Both HTTPS and localhost are enforced for camera security, with manual code and USB scanner inputs always available as fail-safes. |
| 61 | Unified explicit permission matrix (`ROLE_PERMISSIONS_MATRIX`) | Rather than scattering ad-hoc role conditionals across action handlers, all 26+ event-scoped actions and 5 roles are mapped in a single declarative data structure in `src/lib/permissions.ts`. Both runtime checks in `can()` and the UI "What can each role do?" comparison table render from this identical matrix, guaranteeing that code and documentation never drift. |
| 62 | Team invitation token security & verification gate | Raw 32-character URL-safe invite tokens are never stored in the database; only their SHA-256 hashes are persisted in `EventInvite`. Accepting an invite requires an authenticated user with a verified email (`emailVerifiedAt` set) matching the invite email case-insensitively. Acceptance uses atomic conditional writes (`status: PENDING` -> `ACCEPTED`) inside a database transaction to prevent race conditions, and error messages never reveal the invited email address to prevent user enumeration. |
| 63 | Check-in serialization & zero PII audit logging | High-volume entry door check-ins utilize conditional atomic writes (`UPDATE tickets SET status = 'USED' WHERE id = ? AND status = 'VALID'`). In tests with 20 parallel scans, exactly one succeeds and all others safely report "Already checked in". Check-in events are not logged to `AuditLog` to avoid log spam, whereas undo actions (restricted to OWNER and MANAGER) record only the ticket ID without attendee names or codes. |
## Phase 7B — Notifications & Analytics
| # | Decision | Reason |
|---|----------|--------|
| 64 | Centralized Notification Catalog with Zero-PII Policy | All 14 notification types, categories, message templates, relative link validators, and recipient resolver rules are defined in a single source of truth (`src/features/notifications/catalog.ts`). Notification titles and bodies strictly forbid attendee names, emails, phone numbers, or ticket codes; they use anonymized counts and event names ("2 new registrations for Summer Gala"). The linked page provides details only to authenticated members who pass `can()` checks. |
| 65 | Idempotent CRON Reminders with Timing-Safe Auth and Batch Processing | The `/api/cron/run-reminders` route verifies `CRON_SECRET` using `crypto.timingSafeEqual` and rate-limits failed attempts to mitigate timing and brute-force attacks. Every reminder uses deterministic `dedupeKey` strings (e.g. `event-tomorrow:{eventId}`, `task-due:{taskId}:{yyyy-mm-dd}`) backed by a DB unique constraint `(userId, dedupeKey)`. Processing occurs in 200-row pages to preserve database connection pools and avoid execution timeouts. Retention rules automatically clean up read notifications (>90d), all notifications (>180d), and expired `TicketLookupToken` rows. |
| 66 | UTC Default for Analytics Daily Bucketing | Event analytics daily trend charts bucket dates in UTC (`timeZoneLabel: "UTC"`). This avoids client timezone discrepancies, DST irregularities, and midnight boundary shifts, ensuring identical and reproducible aggregation metrics across all team members regardless of their geographic location. Zero-filled day buckets guarantee contiguous charts without gaps. |
| 67 | Pure Accessible SVG/CSS Charts Without Heavy External Libraries | Rather than introducing heavy charting libraries (e.g. Chart.js or Recharts adding 100KB+ to bundle sizes), analytics visualizations are rendered using lightweight, pure SVG and CSS components (`AccessibleBarChart`). Every chart includes accessible ARIA labels, semantic markup, full dark/light theme support with high contrast, and a complementary data table alternative for screen readers. |
