# Platform Production Launch Checklist

Before opening the platform to real users or publicly announcing the service, every item in this checklist must be reviewed, verified, and checked off by the platform administrator or engineering lead.

---

### 1. Legal & Compliance
- [ ] Replace all placeholder legal drafts (`/terms`, `/privacy`) with counsel-approved legal agreements.
- [ ] Configure valid contact email and physical mailing address in the privacy policy.
- [ ] Document data deletion and account retention procedure (GDPR / privacy law compliance).
- [ ] Implement user data export and deletion handling protocol.

### 2. Accounts & Access Controls
- [ ] Production database created on managed PostgreSQL host (v15+).
- [ ] Production S3-compatible private storage bucket created.
- [ ] Production transactional SMTP provider account activated and sending quota confirmed.
- [ ] Domain name registrar access secured with multi-factor authentication (MFA).

### 3. Secrets & Cryptographic Keys
- [ ] `AUTH_SECRET` generated via `openssl rand -hex 32` (never committed to repository).
- [ ] `ORDER_TOKEN_SECRET` generated independently (distinct from `AUTH_SECRET`).
- [ ] `CRON_SECRET` configured with 32+ character random string.
- [ ] Database credentials stored strictly in host environment secret store.
- [ ] S3 IAM user restricted to minimal GetObject/PutObject/DeleteObject actions.

### 4. Networking, DNS & Deliverability
- [ ] Custom domain DNS A / CNAME records configured pointing to production host.
- [ ] HTTPS enforced with valid TLS certificates (HSTS enabled).
- [ ] `TRUSTED_PROXY="true"` set if running behind reverse proxy or load balancer.
- [ ] SPF TXT record published on domain DNS.
- [ ] DKIM public key published and verified in SMTP provider dashboard.
- [ ] DMARC policy record published (`_dmarc.yourdomain.com`).

### 5. Storage & Backups
- [ ] S3 bucket public access completely blocked; ACLs disabled.
- [ ] Automated daily database `pg_dump` scheduled and synced to offsite location.
- [ ] Database restore drill successfully executed against a test instance.
- [ ] Object storage versioning or cross-region backup enabled.

### 6. System Monitoring & Operations
- [ ] Uptime monitoring pinging `/` and `/api/health`.
- [ ] Error logging and alerting configured for application unhandled exceptions.
- [ ] Scheduled cron caller configured with `x-cron-secret` calling `/api/cron/reminders`.
- [ ] Scheduled cron caller configured calling `/api/cron/cleanup`.

### 7. Administrative Onboarding & Verification
- [ ] Initial platform administrator account registered and verified.
- [ ] Account promoted via `scripts/create-admin.ts` using `--i-understand-this-grants-full-access`.
- [ ] Verified that `/admin` is accessible only to the designated administrator.
- [ ] Verified that non-admin and unauthenticated users receive generic 404 on `/admin`.

### 8. Quality Assurance & Final Sign-Off
- [ ] Production smoke test script (`scripts/smoke-production.ts`) executed against live URL.
- [ ] Unit & Phase test suites passed (`npm run test:unit`).
- [ ] Playwright End-to-End test suite passed (`npm run test:e2e`).
- [ ] GitHub Actions CI pipeline running and green on `main`.
- [ ] Security review report (`docs/SECURITY-REVIEW.md`) reviewed and signed off by a human.
