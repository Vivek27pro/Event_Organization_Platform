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

## 3. Infrastructure & Production Readiness (Phase 9C Scope)
- [ ] **Shared Storage & Rate Limiting:**
  - Replace in-memory rate limiting with distributed Redis rate limiting for multi-instance deployments.
  - Migrate local file storage to S3-compatible cloud object storage.
- [ ] **Security Headers:**
  - Enforce Content Security Policy (CSP), HSTS, X-Frame-Options, and Referrer-Policy via Next.js middleware.
- [ ] **Playwright End-to-End Test Suite:**
  - Verify complete critical user journeys (signup -> create event -> ticketing -> RSVP -> check-in) in headless browser automation.
- [ ] **Observability & Alerting:**
  - Integrate error monitoring (e.g., Sentry) and structured health metrics.
- [ ] **Database Backups:**
  - Automated point-in-time recovery (PITR) and scheduled off-site database backups.
