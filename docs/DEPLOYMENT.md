# Production Deployment Guide

> **Important Notice on Hosting & Provider Information:**  
> In accordance with project security and honesty principles, hosting prices, free-tier limits, and quotas are subject to change by external vendors. Always **"verify on the provider's website before relying on this"**.  
> Documentation pages referenced during audit:
> - Next.js Standalone Deployment Docs (checked 2026-10-27)
> - Prisma Migration Deployment Guide (checked 2026-10-27)
> - PostgreSQL Documentation on pg_dump / pg_restore (checked 2026-10-27)

---

## 1. What You Need

Before deploying the Event Organization Platform (EOP), ensure you have accounts with the following services:

| Component | Purpose | Recommended Providers |
| :--- | :--- | :--- |
| **Hosting Platform** | Executes the Node.js application server (Next.js) | Vercel, Railway, Render, Fly.io, or any Linux VPS (Hetzner, DigitalOcean, AWS EC2) |
| **PostgreSQL Database** | Primary persistent store for events, users, tickets, and atomic rate limit counters | Neon, Supabase, AWS RDS, Crunchy Data, or self-hosted PostgreSQL (v15+) |
| **S3-Compatible Storage** | Encrypted private storage for user documents, invoices, and event banners | AWS S3, Cloudflare R2, Wasabi, Backblaze B2, or self-hosted MinIO |
| **SMTP Email Delivery** | Transactional delivery of verification links, password resets, ticket confirmations | Resend, Postmark, AWS SES, Brevo, SendGrid |
| **Custom Domain & DNS** | Production HTTPS host address, TLS certificates, SPF/DKIM/DMARC email reputation | Cloudflare DNS, Namecheap, Route 53 |

---

## 2. Hosting Architecture Comparison

| Dimension | Route A: Managed Serverless / PaaS | Route B: Single VPS with Docker |
| :--- | :--- | :--- |
| **Architecture** | Next.js on Vercel/Render + Managed DB (Neon/RDS) + S3 / Cloudflare R2 | Linux VPS (Ubuntu 24.04 LTS) running Docker Compose: App, Postgres, MinIO, Caddy |
| **What You Manage** | Application code and environment variables only. Infrastructure, OS patching, and network routing are managed. | Entire operating system, Docker daemon, database maintenance, volume backups, firewall (UFW), TLS renewals. |
| **Cron Jobs** | External HTTP scheduler (e.g., cron-job.org, GitHub Actions, or Vercel Cron) calling `/api/cron/*` with `x-cron-secret`. | Linux system `crontab` executing `curl -H "x-cron-secret: ..." http://localhost:3000/api/cron/...` |
| **Upload Limits** | Typically capped at 4.5MB – 10MB per serverless request body. Verify limits on your chosen provider. | Configurable directly in reverse proxy (e.g., `client_max_body_size 12M;` in Nginx / Caddy default stream). |
| **Rate Limiting & Proxy** | Set `RATE_LIMIT_PROVIDER=postgres`. Set `TRUSTED_PROXY=true` (reads leftmost client IP from provider headers). | Set `RATE_LIMIT_PROVIDER=postgres`. Set `TRUSTED_PROXY=true` because reverse proxy (Caddy) sits on front. |
| **Backup Responsibility** | Managed provider automated point-in-time recovery (PITR). Verify retention period with provider. | **Your responsibility**: Scheduled `pg_dump` cron and volume snapshot sync to offsite storage. |
| **Pricing / Limits** | Verify current pricing, bandwidth tiers, and compute limits on provider websites. | Fixed monthly VPS cost (e.g. 2 vCPU / 4GB RAM). Verify current pricing on VPS host website. |
| **Known Limitations** | Background tasks cannot exceed function timeout limits (15s – 60s). Cold starts on idle routes. | Single point of failure (hardware downtime affects DB and app unless replicated). |

---

## 3. Step-by-Step Deployment (Route B: VPS with Docker)

### Step 1: Provision the Server and Firewall
1. Launch an Ubuntu 24.04 LTS VPS with at least 2GB RAM and 20GB SSD.
2. Configure basic firewall rules:
   ```bash
   sudo ufw allow OpenSSH
   sudo ufw allow 80/tcp
   sudo ufw allow 443/tcp
   sudo ufw enable
   ```
3. Install Docker Engine and the Docker Compose plugin following official Docker documentation.

### Step 2: Database Initialization and Migrations
1. Never run `prisma migrate dev` or `prisma db push` in production.
2. In production, execute forward-only migrations:
   ```bash
   npx prisma migrate deploy
   ```
3. Verify that the `_prisma_migrations` table confirms all 19 migrations have applied cleanly.

### Step 3: Configure Environment Variables
Create a secure `.env` file on the production server (chmod 600). Use the reference below:

| Variable | Requirement | Secret? | Description |
| :--- | :--- | :---: | :--- |
| `NODE_ENV` | `production` | No | Enables production guards, HSTS, and strict cookie security |
| `DATABASE_URL` | Valid PostgreSQL URI | **YES** | Pooled or standard database connection string |
| `DIRECT_URL` | Valid PostgreSQL URI | **YES** | Direct connection string for Prisma migrations |
| `AUTH_SECRET` | 64 hex chars (`openssl rand -hex 32`) | **YES** | Cryptographic key for session token encryption |
| `ORDER_TOKEN_SECRET` | 64 hex chars (different from auth) | **YES** | HMAC signing key for public ticket access tokens |
| `CRON_SECRET` | Minimum 32 characters | **YES** | Shared secret protecting scheduled cron endpoints |
| `NEXT_PUBLIC_APP_URL` | `https://events.yourdomain.com` | No | Absolute canonical base URL (must start with https://) |
| `TRUSTED_PROXY` | `"true"` | No | Must be true when running behind Caddy/Nginx |
| `STORAGE_PROVIDER` | `s3` or `local` | No | Set to `s3` for object storage or `local` for persistent volume |
| `S3_BUCKET` | Bucket name | No | Private storage bucket name |
| `S3_ACCESS_KEY` | IAM access key | **YES** | Minimum privilege access key |
| `S3_SECRET_KEY` | IAM secret key | **YES** | Minimum privilege secret key |
| `EMAIL_PROVIDER` | `smtp` | No | Real email transport in production |
| `SMTP_HOST` | Hostname | No | e.g. `smtp.resend.com` |
| `SMTP_PORT` | `465` or `587` | No | Secure port |
| `SMTP_SECURE` | `"true"` or `"false"` | No | `"true"` for 465, `"false"` for 587 (STARTTLS) |
| `SMTP_USER` | Username | **YES** | SMTP authentication user |
| `SMTP_PASS` | Password / API key | **YES** | SMTP authentication password |
| `EMAIL_FROM` | `noreply@yourdomain.com` | No | Verified sender address |
| `RATE_LIMIT_PROVIDER`| `postgres` | No | Atomic multi-process shared rate limiter |

### Step 4: Configure Email Deliverability (SPF, DKIM, DMARC)
Email deliverability requires DNS authentication records on your domain registrar:
- **SPF (Sender Policy Framework):** A TXT record specifying which IP addresses or mail services are allowed to send mail on behalf of your domain (e.g., `v=spf1 include:amazonses.com ~all`).
- **DKIM (DomainKeys Identified Mail):** A cryptographic public key published in DNS (CNAME or TXT) that verifies outgoing emails have not been tampered with in transit.
- **DMARC (Domain-based Message Authentication):** A TXT record at `_dmarc.yourdomain.com` specifying how receiving mailboxes should treat messages that fail SPF or DKIM (e.g., `v=DMARC1; p=quarantine; rua=mailto:dmarc-reports@yourdomain.com`).

### Step 5: Private S3 Bucket Policy
Ensure the storage bucket is configured as **strictly private**:
- Disable all public read/write ACLs.
- Enable Block Public Access.
- Restrict IAM access keys to the following actions only on `arn:aws:s3:::your-bucket/*`:
  - `s3:GetObject`
  - `s3:PutObject`
  - `s3:DeleteObject`
- Never grant `s3:ListAllMyBuckets` or bucket modification permissions to application credentials.

### Step 6: Scheduled Cron Execution
Schedule the system cron to ping internal maintenance endpoints every 15 minutes:
```crontab
*/15 * * * * curl -s -f -H "x-cron-secret: $CRON_SECRET" https://events.yourdomain.com/api/cron/reminders > /dev/null
0 3 * * * curl -s -f -H "x-cron-secret: $CRON_SECRET" https://events.yourdomain.com/api/cron/cleanup > /dev/null
```

---

## 4. First Platform Admin Setup

The application deliberately provides **no public administrator registration page** to prevent unauthorized privilege escalation.

To promote the first trusted account to platform administrator:
1. Register an account through the normal registration flow at `/register` using a corporate or secure email address.
2. Complete email verification by following the link delivered to the address.
3. Access the production server via SSH and execute the administrative privilege script:
   ```bash
   npx tsx scripts/create-admin.ts admin@yourdomain.com --i-understand-this-grants-full-access
   ```
4. Log out and log back in. The `/admin` platform control panel will now be accessible.

---

## 5. Backup & Disaster Recovery Drill

### Database Backups
Automate hourly or daily database dumps using `pg_dump`:
```bash
pg_dump -U eop_prod_user -F c -b -v -f "/backups/eop_backup_$(date +%Y%m%d_%H%M%S).dump" eventplatform_prod
```
Transfer completed `.dump` files offsite (to an encrypted independent backup bucket).

### Restore Drill (Test before launch)
1. Create a temporary staging database: `createdb -U postgres eop_restore_test`
2. Run restore: `pg_restore -U postgres -d eop_restore_test /backups/eop_backup_latest.dump`
3. Verify table record counts:
   ```sql
   SELECT count(*) FROM "User";
   SELECT count(*) FROM "Event";
   SELECT count(*) FROM "Ticket";
   ```
4. Drop temporary restore database after verification.

---

## 6. Forward-Only Migrations & Rollback Protocol

- **Zero-Downtime Forward Migrations:** Database schema migrations must be strictly backward-compatible. Add new nullable columns or default values before code references them.
- **Rollbacks:** If a software release must be rolled back, revert the Docker container image or Git commit to the previous stable release. **Do NOT run `prisma migrate down` or drop columns directly**; write a forward-fixing migration if a schema correction is required.

---

## 7. Monitoring, Incident Checklist & Secret Rotation

### Health & Metrics to Monitor
- HTTP Health: Monitor HTTP 200 on `/` and `/api/health`.
- Authentication Failures: Watch for sudden spikes in HTTP 401/429 responses indicating brute force attacks.
- Cron Latency: Alert if `/api/cron/reminders` has not returned HTTP 200 in the last 2 hours.
- PostgreSQL Connection Pool: Monitor active database connections against `max_connections`.

### Incident Checklist
1. **Compromised `AUTH_SECRET`:**
   - Generate a new secret: `openssl rand -hex 32`.
   - Update `.env` and restart application.
   - *Impact:* All active sessions are invalidated; all users will be prompted to re-authenticate.
2. **Compromised `ORDER_TOKEN_SECRET`:**
   - Generate a new secret: `openssl rand -hex 32`.
   - Update `.env` and restart application.
   - *Impact:* Existing order confirmation links sent via email will expire. Attendees can retrieve active tickets via `/find-tickets`.
3. **Compromised `CRON_SECRET`:**
   - Update `.env` and update crontab / scheduler headers.
   - *Impact:* Zero impact on attendees; unauthorized callers to cron routes will be rejected.
4. **Compromised S3 Access Key:**
   - Create a new IAM access key pair in the cloud provider console.
   - Update `S3_ACCESS_KEY` and `S3_SECRET_KEY` in production environment.
   - Delete the old IAM access key immediately in cloud console.

---

## 8. Payment Processing Note (Phase 6B Postponed)

Razorpay payment integration remains postponed per the platform implementation roadmap. When payments are enabled in a future release:
- Ensure the CSP in `src/proxy.ts` is updated to include Razorpay's checkout script origin (`https://checkout.razorpay.com`).
- Live Razorpay API keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`) must be provided with webhook signature secrets configured.
