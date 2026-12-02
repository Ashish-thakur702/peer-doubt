# unStuck Improvement Plan

## Phase 0: Current state and audit

The application is a Next.js App Router project using React, NextAuth Credentials, Mongoose, and MongoDB. Existing collections are modeled for users, doubts, answers, knowledge entries, reports, notifications, moderation logs, feedback, and bookmarks. Authorization reloads current database roles and status and includes role and course-scope helpers. Shared API error handling, an auth health endpoint, page error boundaries, a root loading state, and theme tokens are already present.

The Module 3 flow already supports CR forwarding/rejection, faculty verification/improvement/rejection, answer revisions, verified knowledge publication, report queues, duplicate suggestions and links, helpful votes, bookmarks, and moderation history. `KnowledgeEntry` already stores view/helpful counters, and the knowledge browser already searches and filters by course/topic. Those implementations will be extended rather than replaced.

### Gaps to close

| Phase | Existing coverage | Work still needed |
| --- | --- | --- |
| 1. University identity | Role cards and student-only registration exist; profile model has semester, section, and roll number. | Central branding config and campus context; configurable public email-domain and registration-number validation; registration number and programme fields; clearer role-card mismatch response; profile display. |
| 2. Course-linked doubts | Static `COURSES` topic lists and string course fields exist. | Persistent course catalog and units; course/unit selectors and optional unit references; course follows and verified-answer notifications; course detail page. |
| 3. Exam-season mode | Knowledge view/helpful counters and feedback records exist. | Refresh-safe view counting; exam-prep ranking and per-unit trends; filterable printable revision pack. |
| 4. Stronger Module 3 | Moderation records, answer revisions, generic reports, duplicate links, and scoped review queues exist. | Explicit turnaround timestamps and SLA display; visible revision history; verified-answer flag lifecycle with unpublish/send-back behavior; canonical merge with relation transfer and audit; faculty profile and turnaround metrics. |
| 5. Search | Knowledge text index, text search, course/topic filters, and sorting exist. | Faculty/unit filters, autocomplete and typo suggestions, safe Markdown/code/math rendering. No storage integration is present, so image upload remains out of scope per the brief. |
| 6. Notifications | In-app notifications and mark-read behavior exist. | User preferences, optional SMTP email templates/fallback, cron-triggerable daily digest, grouped notifications, mark-all-read UI. |
| 7. Admin and analytics | Moderation stats/history and user management exist. | Aggregated course/section/week and performance reports, CSV exports, shared audit-log collection/helper, searchable paginated admin audit screen. |
| 8. Quality and trust | Reports, validation in many routes, and security-conscious auth exist. | Shared route rate limits, configurable abuse filter, report reasons/moderation coverage, response headers, and useful route loading/error states where absent. |
| 9. UI and accessibility | Responsive layouts, theme tokens, focus styles, and error/empty states exist in several key flows. | Audit remaining mobile tables/forms, dark-mode token usage, and semantic/keyboard/accessibility gaps; fix the issues found. |
| 10. Safe database seed | Existing models and demo-key conventions support idempotent demo records; existing seed/reset scripts exist. | Add a separately scoped, additive `seed:improvements` script and new collections/indexes. It must use stable keys, only reference existing student/helper/moderator accounts, and never clean up automatically. |
| 11. Verification | Lint, build, typecheck, and repository tests are available. | Run the requested seed twice, app/build checks, and role/feature checks where the configured MongoDB and browser environment allow; document external limits. |

### Files expected to change

- **Configuration and identity:** `src/config/branding.js`, `.env.example`, `src/models/User.js`, registration/auth helpers and routes, login/register/profile/header components.
- **Course catalog and learning:** `src/models/Course.js`, `src/models/CourseFollow.js`, `src/models/Doubt.js`, `src/models/KnowledgeEntry.js`, `src/lib/courses.js`, doubt forms/routes, knowledge pages/routes, and new `/courses/[code]`, `/knowledge/exam-prep`, and revision-pack pages.
- **Moderation and reporting:** `src/models/Answer.js`, `src/models/Report.js`, a new `src/models/AuditLog.js`, moderation services/routes/queues, faculty views, and shared audit helpers.
- **Notifications and quality:** notification/preference/view models and services, notification routes/components, email/digest scripts or routes, request validation/rate-limit/abuse helpers, and `next.config.mjs`.
- **Admin and seeding:** analytics/export APIs and pages, `scripts/seed-improvements.js`, `package.json`, and this plan.
- **Verification:** run lint after each implementation phase, then the requested build, seed repeatability, and feasible API/role checks. A pre-existing working-tree edit was preserved; final verification corrected the RBAC matrix's CR final-verification expectation to 403, matching the explicit Phase 4 permission rule.

### Phase 0 verification

- Read the existing model, auth, scope, moderation, knowledge, course, notification, database, and seed implementations and the existing architecture/Module 3 documentation.
- `npm.cmd run lint` passed with exit code 0.
- No database writes were made during the audit.

## Implementation and verification status

### Phases 1–5: Identity, course learning, moderation, and search

- Centralized unStuck/Lovely Professional University branding, added optional programme/registration fields, configurable email-domain and registration-number validation for public registration, and added a profile view. Existing login role selection now reports a role-card mismatch without changing stored roles.
- Added the persistent Course catalog and unit-aware doubt/course views, course follows, verified-answer follower notices, exam-prep rankings, per-unit trends, and print-ready revision packs. Knowledge views are deduplicated per user and entry.
- Extended the CR-to-faculty flow with turnaround timestamps and SLA indicators, answer revision history, faculty-only post-verification flag decisions, duplicate linking with relation updates and audit history, and faculty performance views.
- Added faculty/unit/tag search filters, bounded autocomplete and typo suggestions, plus sanitized Markdown, code, and math rendering. No upload storage existed, so image upload remains out of scope as directed.
- Verification: lint passed at each implementation phase; the final production build and RBAC/API guard suite passed below.

### Phases 6–9: Notifications, administration, trust, and interface

- Added per-user in-app/email/digest preferences, grouped and mark-all-read inbox behavior, optional Nodemailer templates, SMTP fail-soft handling, and a digest command suitable for an external scheduler.
- Added aggregated admin analytics and CSV export, a shared audit-log helper/model and searchable paginated audit UI, scoped rate limits, a configurable abuse-word filter, security headers, and shared loading/error/not-found states.
- Updated theme tokens and responsive layouts for the revised pages, including mobile-friendly queues/forms, visible keyboard focus, and print styles.
- SMTP configuration is documented in `.env.example`; digest scheduling is intentionally external. See the README operations section for the command.

### Phase 10: Additive improvement seed

- Added `npm run seed:improvements` with stable `improvements:` keys, `isDemoData` tags, a local-only guard, existing-account lookup, index verification, and explicit `--cleanup`. It never creates or edits users and does not run cleanup automatically.
- The configured database seed was run repeatedly. Managed counts stayed at 8 courses, 24 course follows, 44 doubts, 29 answers, 26 knowledge entries, 6 reports, 30 moderation logs, 30 audit logs, and 8 notifications. The database had 15 users before and after; the script only read them.
- Seed coverage includes 26 knowledge entries over 8 courses (25 active and one archived pending revision), five duplicate clusters, six reports, three overdue faculty reviews, three answer revisions, and audit events across the last eight weeks. Indexes were created idempotently and listed by the script.
- Cleanup protects entries and answers referenced by bookmarks, views, feedback, reports, notifications, or non-demo audit records. The cleanup option itself was not run.

### Phase 11: Final checks

- `npm.cmd run lint`: passed with exit code 0.
- `npm.cmd test`: passed, 16 tests and no failures. The test matrix expects CR final verification to return 403, matching the specified role boundary.
- `npm.cmd run build`: passed; Next.js compiled successfully and generated all 54 static pages.
- Node emits its informational `MODULE_TYPELESS_PACKAGE_JSON` warning for existing ESM `.js` sources imported directly by the Node test/seed runners (`similarity.js` and `db.js`). Lint and the Next.js production build emit no warnings; a project-wide ESM setting was not used because it broke Next.js route collection during verification.
- Static route-contract tests check that non-public API routes declare a fresh-session guard or delegate to a guarded moderator. A signed-in browser walkthrough for all five roles, live SMTP delivery, external digest scheduling, and physical mobile-device rendering were not performed; these need a configured browser/session and mail/scheduler environment.
- No commit or push was made.

### Local operations

- Additive sample data: `npm run seed:improvements`.
- Remove only this script's safely removable, namespaced demo data: `npm run seed:improvements -- --cleanup` (explicit; never automatic).
- Trigger one digest batch: `npm run notifications:digest`. Configure an external daily scheduler to run this command from the project directory after SMTP is configured.
