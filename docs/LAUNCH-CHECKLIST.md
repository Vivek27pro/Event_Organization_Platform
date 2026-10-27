# Pre-Launch Compliance & Production Readiness Checklist

This document tracks legal, operational, and technical prerequisites that must be completed before launching the Event Organization Platform to the public.

> [!WARNING]
> **Legal Disclaimer:** The `/privacy` and `/terms` pages provided in this repository are **draft technical disclosures** reflecting the current software architecture. They do NOT constitute formal legal advice and must be replaced or reviewed by qualified legal counsel prior to commercial launch.

---

## 1. Legal & Regulatory Compliance
- [ ] **Review & Replace Draft Policies:**
  - Engage qualified legal counsel to review and finalize `/privacy` and `/terms`.
  - Remove the draft warning banners on `/privacy` and `/terms` and remove `noindex` robots tags upon legal sign-off.
- [ ] **Define Controller vs. Processor Terms:**
  - Provide a Data Processing Addendum (DPA) clarifying that event organizers act as Data Controllers for their attendees' PII, while the platform acts as a Data Processor.
- [ ] **Organizer Duty to Guests Guidance:**
  - Create explicit onboarding documentation explaining organizers' legal duties regarding attendee consent, privacy disclosures, and RSVP data handling.
- [ ] **Cookie Banner / Consent:**
  - Assess jurisdiction-specific cookie consent requirements (e.g., GDPR/ePrivacy) if external analytics or marketing pixels are introduced in future phases (none exist today; currently strictly essential session cookies).
- [ ] **Contact Email & Designated DPO / Representative:**
  - Configure a real, monitored support and privacy inbox in `NEXT_PUBLIC_CONTACT_EMAIL` (e.g., `support@yourdomain.com`).

---

## 2. Data Governance & Retention
- [ ] **Data Retention & Automated Purging:**
  - Implement automated retention schedules for expired drafts, audit logs (e.g., 90 or 180 days), and unverified user accounts.
- [ ] **Subject Access Request (SAR) & Account Deletion Workflows:**
  - Establish an audited operational workflow to execute GDPR/CCPA erasure requests (Right to be Forgotten), cascading across events, tickets, guests, uploaded files, and audit logs.
- [ ] **File Storage Cleanup:**
  - Ensure uploaded event banners and documents associated with deleted events are purged from object storage.

---

## 3. Infrastructure & Production Hardening (Phase 9C & 9D)
- [ ] **Real SMTP Credentials Configured:**
  - Provide production SMTP credentials (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`) using a production email service (e.g., AWS SES, Resend, SendGrid). Verify `EMAIL_PROVIDER=smtp`.
- [ ] **SPF, DKIM, and DMARC DNS Records:**
  - Verify SPF (`v=spf1 include:... ~all`), DKIM (CNAME or TXT keys), and DMARC (`v=DMARC1; p=reject;`) DNS records for the sending domain to prevent email delivery failure or spam folder placement.
- [ ] **Strictly Private S3 Bucket Verification:**
  - Verify that the production S3 / Cloudflare R2 bucket (`S3_BUCKET`) has "Block all public access" enabled and no public read bucket policies. Files must be served strictly via authenticated application streaming.
- [ ] **Strong, Unique Secrets Generated:**
  - Run `openssl rand -hex 32` to generate four distinct, cryptographically strong values for:
    - `AUTH_SECRET` (min 32 chars, never placeholder)
    - `ORDER_TOKEN_SECRET` (min 32 chars, distinct from AUTH_SECRET)
    - `CRON_SECRET` (min 32 chars, distinct from all other secrets)
    - `RATE_LIMIT_SALT` (min 16-32 chars, used for SHA-256 IP key hashing)
- [ ] **TRUSTED_PROXY Configuration Decision:**
  - Review network architecture. If the application runs behind a reverse proxy (e.g. Cloudflare, AWS ALB, Nginx) that strips and overwrites `X-Forwarded-For`, set `TRUSTED_PROXY=true`. If running directly exposed to the internet or with an untrusted proxy, set `TRUSTED_PROXY=false` to prevent rate-limit IP spoofing.
- [ ] **Database Connection Pooling & Migration Protocol:**
  - For serverless hosts or pooled connection managers (Supabase, PgBouncer), configure `DATABASE_URL` with connection pool parameters and set `DIRECT_URL` for migration scripts.
  - Deploy schema changes exclusively with `npx prisma migrate deploy` (never run `migrate dev` or `db push` in production).
- [ ] **Database Backups & Disaster Recovery:**
  - Configure automated daily snapshots and point-in-time recovery (PITR) for PostgreSQL. Test a test-restore drill to confirm data integrity.
- [ ] **Shared PostgreSQL Rate Limiter:**
  - Confirm `RATE_LIMIT_STORE=postgres` is set in production. Verify the `rate_limit_buckets` table exists and atomic upserts are functioning under concurrency.
- [ ] **Hourly Background Cron Scheduled:**
  - Set up an external scheduler (crontab, AWS EventBridge, or GitHub Actions) triggering `/api/cron/run-reminders` hourly with `Authorization: Bearer $CRON_SECRET`.
- [ ] **Production Smoke Test Verification:**
  - Run `npx tsx scripts/smoke-production.ts <PRODUCTION_URL>` to verify security headers, generic 404 behavior, and authentication gates.
