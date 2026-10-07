# Backlog — Event Organization Platform

Features and ideas that are **not** in the MVP. They may be built later.

## Not in MVP (from the brief)
- [ ] Vendor marketplace / portal
- [ ] Vendor payments through the platform
- [ ] Split settlements / payouts
- [ ] Google login (OAuth)
- [ ] AI image / design generation
- [ ] Custom event-type AI training
- [ ] Native mobile app
- [ ] Multi-language / i18n
- [ ] Advanced analytics (funnels, cohorts)
- [ ] Document e-signing
- [ ] Real-time chat
- [ ] SMS / WhatsApp notifications

## Ideas (added during development)
- [ ] Shared distributed store (Redis / Upstash) for multi-instance rate limiting in production
- [ ] Production email provider integration (Resend / AWS SES) to replace console email transport
- [ ] Multi-factor authentication (MFA / 2FA via TOTP or SMS)
- [ ] Direct banner image uploads to cloud storage (S3 / Cloudinary) to replace URL stub
- [ ] Recurring / multi-session agenda builder
- [ ] Event cloning / duplicate event from template
- [ ] Task sub-tasks and task dependencies (blocked-by / blocking)
- [ ] Task file attachments and comment discussions
- [ ] Bulk task operations (bulk assign, bulk status transition, bulk delete)
- [ ] Task export to CSV / PDF
- [ ] Drag-and-drop calendar rescheduling
- [ ] iCal / .ics calendar export and subscription feed
- [ ] Recurring agenda items and multi-track conference schedule builder
- [ ] Vendor arrival dates and payment milestone deadlines on Master Calendar (Phases 4 & 6)
- [ ] CSV guest export with sanitized formula protection
- [ ] QR code check-in badges and mobile camera attendance scanner
- [ ] Automated email reminders for unconfirmed guests (e.g. 7 days and 48 hours prior)
- [ ] Guest grouping and table/seating assignment management (VIP, Family, Speakers)
- [ ] Plus-one guest name collection and dietary preference questionnaires
- [ ] Move money fields (`costPaise`, `paidPaise`, `amountPaise`, `plannedPaise`, `totalBudgetPaise`) from Int to BigInt
- [ ] Vendor portal for external suppliers to submit quotes and review specifications
- [ ] Automated payment overdue notifications and email reminders
- [x] Vendor contract and quote PDF document uploads (Phase 5B Documents)
- [ ] Receipt image and invoice uploads attached to out-of-pocket expenses
- [ ] CSV / Excel export for vendor roster and itemized budget breakdown
- [ ] Multi-currency support with dynamic INR exchange conversion
- [ ] File upload fields in custom forms
- [ ] Direct event banner uploads to cloud storage
- [ ] CSV export of form responses
- [ ] Conditional form fields (show field if previous question matches condition)
- [ ] Drag-and-drop field reordering in form builder
- [ ] Linking form responses directly to the event guest list
- [ ] CAPTCHA / Cloudflare Turnstile anti-bot integration for public forms
- [ ] Cloud object storage providers (AWS S3, Cloudflare R2, Google Cloud Storage)
- [ ] Virus scanning pipeline (ClamAV) for uploaded files
- [ ] Document versioning, audit revisions, and diff history
- [ ] Document expiration dates and contract renewal reminders
- [ ] Digital document e-signing integration
- [ ] Bulk ZIP download for all event documents
- [ ] Link tickets to the guest list to avoid double counting
- [ ] Order cancellation and attendee refund workflows
- [ ] Ticket transfer to another attendee (reassign holder name/email)
- [ ] Discount codes and promotional vouchers (flat or percentage off)
- [ ] Ticket waitlist when sold out with automated notification when spots free up
- [ ] Ticket sale milestones on master calendar (early bird end, sales closing)
- [ ] Public explore events index directory with filters and search
- [ ] Direct event banner uploads to cloud storage (replacing URL stubs)
- [ ] Temporary stock reservation locks for PENDING online payment orders (Phase 6B Razorpay)



