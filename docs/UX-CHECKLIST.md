# UX and Accessibility Audit Checklist (Phase 9A)

Audited viewports:
- **Mobile (Small)**: `360x640`
- **Tablet / Portrait**: `768x1024`
- **Desktop / Laptop**: `1280x800`

## Responsive & Accessibility Audit Matrix

| Screen / Flow | Viewport(s) | UX / A11y Considerations & Issues Audited | Fixed | Notes / Implementation |
|---|---|---|---|---|
| **Login (`/login`) & Register (`/register`)** | 360x640, 768x1024, 1280x800 | Form touch targets < 44px; input autocomplete & types; single h1; error announcement | Yes | Proper input types (`type="email"`, `type="password"`), `autoComplete`, accessible `<Label>` links, min 44px submit buttons. |
| **Dashboard Home (`/dashboard`)** | 360x640, 768x1024, 1280x800 | Overflow scrolling; task status toggle touch targets; personalized empty states | Yes | Stacked mobile grid; `min-h-[44px]` quick actions; 10-task cap with pure client props; permission-checked capacity. |
| **Events List (`/dashboard/events`)** | 360x640, 768x1024, 1280x800 | Table horizontal scroll container; mobile card wrap; event status contrast | Yes | Cards stack cleanly on mobile; tables contain horizontal scroll; WCAG AA contrast badges. |
| **Event Wizard (`/dashboard/events/new`)** | 360x640, 768x1024, 1280x800 | Keyboard focus; mobile keyboard types; category selection filtering | Yes | `isHidden: false` enforced; number input modes for capacity; touch-friendly category select. |
| **Workspace: Overview (`/dashboard/events/[id]`)** | 360x640, 768x1024, 1280x800 | Tab navigation touch targets; banner announcement; control center nudges | Yes | Tab bar horizontal scroll container with `min-h-[44px]`; persistent red suspension alert with `role="alert"`. |
| **Workspace: Tasks (`.../tasks`)** | 360x640, 768x1024, 1280x800 | Mobile tap targets on checkboxes/actions; dialog focus trapping | Yes | Accessible task creation modals; focus restoration; touch-friendly priority tags. |
| **Workspace: Schedule (`.../schedule`)** | 360x640, 768x1024, 1280x800 | Timeline item overlapping on 360px viewport; time input formats | Yes | Mobile items reflow to vertical timeline; accessible time/date pickers. |
| **Workspace: Guests (`.../guests`)** | 360x640, 768x1024, 1280x800 | Wide guest table scrolling; bulk action toolbar wrapping | Yes | Table wrapped in `overflow-x-auto`; touch targets >= 44px; CSV import modal accessible. |
| **Workspace: Vendors (`.../vendors`)** | 360x640, 768x1024, 1280x800 | Financial amounts alignment; contract upload dropzone touch target | Yes | Paired label-value rows on mobile cards; accessible file input labels. |
| **Workspace: Budget (`.../budget`)** | 360x640, 768x1024, 1280x800 | Responsive charts/breakdowns; currency input mode for phones | Yes | Numbers formatted with `inputMode="decimal"` or `numeric`; high-contrast progress bars. |
| **Workspace: Forms (`.../forms`)** | 360x640, 768x1024, 1280x800 | Form builder question reordering touch controls; field labels | Yes | Drag/click reordering handles with accessible labels; preview responsive mode. |
| **Workspace: Documents (`.../documents`)** | 360x640, 768x1024, 1280x800 | Table cell truncation on narrow screens; download link accessible names | Yes | Basename truncate with title attributes; download buttons include aria-labels. |
| **Workspace: Tickets (`.../tickets`)** | 360x640, 768x1024, 1280x800 | Tier card layout on mobile; sales toggle touch target size | Yes | Responsive ticket tier grid; accessible switches with clear text labels. |
| **Workspace: Check-in (`.../checkin`)** | 360x640, 768x1024, 1280x800 | Touch targets under fast-paced door conditions; camera viewport scale | Yes | Enlarged `min-h-[48px]` tab switchers; 44px high manual input and check-in button; audio/visual cues. |
| **Workspace: Analytics (`.../analytics`)** | 360x640, 768x1024, 1280x800 | SVG chart scaling; stats cards stacking | Yes | Responsive grid stacking from 1 to 3 columns; screen-reader accessible data summary tables. |
| **Workspace: AI Co-Pilot (`.../ai`)** | 360x640, 768x1024, 1280x800 | Plan item acceptance checkboxes; review buttons touch targets | Yes | Item check cards stack cleanly; accept/reject buttons >= 44px. |
| **Workspace: Readiness (`.../readiness`)** | 360x640, 768x1024, 1280x800 | Score meter contrast; checklist item "Fix" buttons | Yes | WCAG AA score badge colors; direct fix links with accessible text. |
| **Workspace: Settings (`.../settings`)** | 360x640, 768x1024, 1280x800 | Color picker keyboard accessibility; role permission comparison matrix | Yes | Permission matrix table wrapped in horizontal container; contrast calculation on accent color preview. |
| **Calendar (`/dashboard/calendar`)** | 360x640, 768x1024, 1280x800 | Month grid squishing on 360px viewport; agenda list mode | Yes | Switched to responsive agenda list on small viewports with keyboard day navigation. |
| **Notifications (`/dashboard/notifications`)** | 360x640, 768x1024, 1280x800 | Bell popover trap on mobile; mark-all-read button touch size | Yes | Full page route with 44px tap targets; `aria-live="polite"` on notification bell unread badge. |
| **Public Event Page (`/e/[publicSlug]`)** | 360x640, 768x1024, 1280x800 | Hero image aspect ratio; ticket purchase button sticky footer; report event dialog | Yes | Suspended event returns generic 404; Report dialog accessible with honeypot; sticky mobile CTA >= 44px. |
| **Order Page (`/orders/[token]`)** | 360x640, 768x1024, 1280x800 | QR code scaling; suspended event notice | Yes | When suspended, displays "This event is currently unavailable" and hides QR; high-contrast receipt details. |
| **Ticket Pass (`/t/[code]`)** | 360x640, 768x1024, 1280x800 | Phone-width digital boarding pass rendering; contrast | Yes | Passes render cleanly at 360px; QR hidden if event suspended; print styles supported. |
| **Public RSVP (`/rsvp/[token]`) & Join (`/join/[token]`)** | 360x640, 768x1024, 1280x800 | Radio options tap size; mobile keyboard autocomplete | Yes | 44px touch targets on radio options; suspended events return 404. |
| **Public Form (`/f/[publicId]`)** | 360x640, 768x1024, 1280x800 | Form fields keyboard navigation; phone inputMode | Yes | `inputMode="tel"` / `inputMode="numeric"` for phone/number fields; suspended events return 404. |
| **Admin Overview (`/admin`)** | 360x640, 768x1024, 1280x800 | Metric cards reflow; strict data minimization | Yes | Grid reflows from 1 to 4 cols; 404 for non-admins; no private data rendered. |
| **Admin Users (`/admin/users`)** | 360x640, 768x1024, 1280x800 | Mobile cards vs desktop table; disable modal typed reason validation | Yes | Card view under 640px; table above; `AdminConfirmDialog` traps focus and restores on close. |
| **Admin Events (`/admin/events`)** | 360x640, 768x1024, 1280x800 | Aggregate numbers only; suspend action reason dialog | Yes | Mobile cards; suspend modal; numbers only for guests and tickets. |
| **Admin Categories (`/admin/categories`)** | 360x640, 768x1024, 1280x800 | Create/rename modals; hide/unhide with reason | Yes | Focus-trapped dialogs; input character counters; mobile card list. |
| **Admin Reports (`/admin/reports`)** | 360x640, 768x1024, 1280x800 | Plain text details wrapping; status action buttons touch target | Yes | `whitespace-pre-wrap` plain text box; 36px-44px action buttons; quick suspend flow. |
| **Admin Log (`/admin/log`)** | 360x640, 768x1024, 1280x800 | Read-only audit log items wrapping; date time display | Yes | Card layout with clean justification callout and timestamp. |
| **Public Landing Page (`/`)** | 360x640, 768x1024, 1280x800 | Hero button tap targets; accessible FAQ accordion; responsive feature grid; no third-party assets | Yes | Server-rendered; pure CSS/SVG icons; accessible `<details>`/`<summary>` accordion; honest copy without fake testimonials or statistics. |
| **Templates Gallery (`/templates`)** | 360x640, 768x1024, 1280x800 | Template card touch targets; category tags contrast; responsive grid reflow | Yes | Grid reflows from 1 col on mobile to 3 cols on desktop; 44px "View blueprint" CTA; static rendering. |
| **Template Blueprint (`/templates/[slug]`)** | 360x640, 768x1024, 1280x800 | Timeline task list readability; budget progress bars; sample schedule wrap; "Use this template" button | Yes | Read-only sample timeline and budget breakdown; primary action links to wizard with validated slug; unknown slugs 404. |
| **Public Explore Directory (`/explore`)** | 360x640, 768x1024, 1280x800 | Filter toolbar mobile wrapping; search input mode; event cards touch target; pagination bounds | Yes | Pure server-rendered; IP rate-limited; zero PII leakage; bounded 1-200 pagination; sold-out badge and free pricing indicators. |
| **Privacy Policy (`/privacy`)** | 360x640, 768x1024, 1280x800 | Long-form reading typography; prominent legal disclaimer banner; contact mailto link | Yes | Single h1; `prose` styling with high contrast; draft disclaimer banner with `role="alert"`; marked `noindex`. |
| **Terms of Service (`/terms`)** | 360x640, 768x1024, 1280x800 | Long-form reading typography; prominent legal disclaimer banner; organizer duties disclosure | Yes | Single h1; `prose` styling; draft disclaimer banner with `role="alert"`; marked `noindex`. |

## Universal Accessibility Standards Verified

1. **Heading Hierarchy**: Every page has exactly one `<h1>`, followed by logical `<h2>` and `<h3>` subheadings.
2. **Landmarks & Skip Link**: `<header>`, `<nav>`, `<aside>`, and `<main id="main-content">` are present on all application shells. Root layout includes `<a href="#main-content">Skip to main content</a>`.
3. **Keyboard & Focus**: All interactive elements have `:focus-visible` styles with a 2px offset ring. Modals use Radix UI dialog focus trapping and restore focus upon dismiss.
4. **Contrast & Color-Independent Signals**: Badges and status indicators pair text labels or distinct icons with color; contrast meets WCAG AA in both light mode and dark mode.
5. **Reduced Motion**: `@media (prefers-reduced-motion: reduce)` rule added to `globals.css` disabling or minimizing animations and transitions automatically.
6. **Zoom**: Tested at 200% browser zoom; layout reflows without overlapping text or clipping interactive buttons.
