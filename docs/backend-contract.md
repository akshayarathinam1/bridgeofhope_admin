# Backend contract

What `bridge-of-hope-backend` must provide for this dashboard. The dashboard currently runs on
the in-browser sample backend (`src/lib/api/mocks/backend.ts`, `NEXT_PUBLIC_USE_MOCKS=true`),
which implements exactly these routes, shapes and permission checks. Build the Django side to
match, then set `NEXT_PUBLIC_USE_MOCKS=false`.

Conventions, unchanged from the existing API: base `/api/v1/`, JWT auth, the error envelope
`{success, message, errors}` (field errors as `errors.<field>: ["…"]`, shown inline by the
forms), `PageNumberPagination` (`{count, next, previous, results}`, 20 per page), amounts in
rupees as `*_inr` (converted from paise server-side).

Client code: `src/lib/api/endpoints/`. Types: `src/types/api.ts`.

| § | Area | State today |
|---|---|---|
| 1 | Roles and permissions | Done: capability table enforced by `HasCapability` |
| 2 | Dashboard | **Change** shape; **new** trend endpoint |
| 3 | Donations and receipts | Exists; **change** fields, masking, export permission |
| 4 | Transactions and refunds | **New**; current refund view must change |
| 5 | Contact enquiries | Exists; **change** statuses, allow delete |
| 6 | Admin accounts | Exists; **change** roles, invitations, reset links |
| 7 | Reports | **New** |
| 8 | Foundation settings | **New** |
| 9 | Profile, sessions, notification preferences | **New** (change-password exists) |
| 10 | Notifications feed | **New** |
| 11 | Audit trail | **New**; now has a read endpoint (§16) |
| 12 | Email sign-in and emailed codes | **Built**: passwordless — email, then an emailed 6-digit code |
| 13 | Website content | Exists (`admin/content/*`, `content.manage`) |
| 14 | Monthly donations | Exists (`subscriptions.manage`, Super Admin only) |
| 15 | Reconciliation | **New** |
| 16 | Notification log and audit log | **New** |

---

## 1. Roles and permissions

Two roles. Add a `role` field (a `choices` CharField on a profile model, or a custom user
model): `superadmin | admin`. `is_superuser` users map to `superadmin`, other `is_staff` users
to `admin`. `UserProfileSerializer.role` returns it; `DashboardTokenObtainPairSerializer` lets
both sign in and refuses everyone else.

Staff (`admin`) run the **website**: content, contact messages, and donation **totals** with no
donor names. Super Admins also run **money and governance**.

| Capability | Super Admin | Staff |
|---|:-:|:-:|
| `overview.totals` (dashboard KPIs, trend, cause split; no names) | ✓ | ✓ |
| `content.manage` (programs, gallery, hero, impact stats, about, team) | ✓ | ✓ |
| `enquiries.manage` | ✓ | ✓ |
| `donations.view` (list, detail, donors, receipts; anything with donor PII) | ✓ | |
| `donations.manage` (resend receipt) | ✓ | |
| `donations.export` (donation and donor CSVs) | ✓ | |
| `subscriptions.manage` (monthly donations list, cancel) | ✓ | |
| `transactions.view` | ✓ | |
| `transactions.refund` | ✓ | |
| `reconciliation.view` | ✓ | |
| `reports.view` (incl. exports) | ✓ | |
| `campaigns.manage` (create, edit, delete campaigns; staff can still read their totals) | ✓ | |
| `admins.manage` | ✓ | |
| `settings.foundation` | ✓ | |
| `logs.view` (notification log, audit log) | ✓ | |

**Done in the backend.** The table is `CAPABILITIES` in `apps/accounts/permissions.py`, and
every `apps/admin_api` view uses `HasCapability("<capability>")` (campaigns:
`HasCapability("overview.totals", write="campaigns.manage")`). Unknown capability names raise
at import. A missing capability is a `403` with `message: "SuperAdmin access required."` for
staff, `"Admin access required."` for other signed-in users, and `401` when signed out.
`DashboardStatsView` returns `recent_donations: []` unless the user has `donations.view`.
`apps/admin_api/tests.py` covers both roles against every endpoint.

Still to do when those endpoints are built: give them the capability in the table above.
`GET /admin/reports/cause/` (not its export) needs `overview.totals`, because the overview's
cause split uses it; every other report needs `reports.view`.

The same table lives in `src/lib/permissions.ts`; keep the two in step. The frontend hiding a
button is not protection, the backend check is.

## 2. Dashboard

### `GET /admin/dashboard/` (`overview.totals`; `recent_donations` needs `donations.view`) — done

```json
{
  "kpis": {
    "donations_inr":           { "value": 1175000, "this_month": 500, "last_month": 100500 },
    "donors":                  { "value": 18, "this_month": 0, "last_month": 0 },
    "successful_transactions": { "value": 226, "this_month": 1, "last_month": 15 },
    "active_monthly":          { "value": 36, "this_month": 0, "last_month": 1 }
  },
  "recent_donations": [ /* 5 × DonationListItem (§3) */ ],
  "recent_enquiries": [ /* 3 × Enquiry (§5); [] without enquiries.manage */ ]
}
```

- `donations_inr`: net of processed refunds, over paid / partly refunded / refunded donations, by `paid_at`.
- `donors.this_month` / `last_month`: donors whose **first** successful donation fell in that month.
- `active_monthly.value`: subscriptions with status `active`; the monthly figures count subscriptions started in that month.

### `GET /admin/dashboard/trend/?from_date=YYYY-MM-DD&to_date=YYYY-MM-DD` (`overview.totals`) — done

One row per calendar month in the range, months with nothing included as zero:

```json
[ { "month": "2026-06", "label": "Jun 2026", "total_inr": 36500, "count": 15 } ]
```

### `GET /admin/dashboard/stats/` (`overview.totals`) — done

The Super Admin overview cards. Totals only, no donor names.

```json
{
  "total_children": { "value": "400+", "label": "Children in school" },
  "staff_members": 4,
  "active_donors": 128,
  "donations_inr": { "value": 1175000, "this_month": 500, "last_month": 100500 },
  "successful_donations": { "value": 226, "this_month": 1, "last_month": 15 }
}
```

- `total_children`: the first active homepage impact stat whose label mentions "child"; `null` when none.
- `staff_members`: active Staff accounts (Super Admins and deactivated accounts excluded).
- `active_donors`: distinct donors with a successful donation in the last 365 days.
- `donations_inr`: net of refunds, by `paid_at`, like the `/admin/dashboard/` KPI.

### `GET /admin/dashboard/causes/?from_date=YYYY-MM-DD&to_date=YYYY-MM-DD` (`overview.totals`) — done

Net donations per cause (campaign). Dates default to this financial year (1 April to today);
reversed or malformed dates → 400. Every active campaign is listed (zero when nothing came in),
plus any inactive one that received money in the range. Sorted by `net_inr`, largest first;
`share` is the percent of `total_inr`, one decimal.

```json
{
  "from_date": "2026-04-01", "to_date": "2026-11-05", "total_inr": 150000,
  "causes": [
    { "slug": "education", "name": "Education", "donations": 42, "donors": 30,
      "gross_inr": 101000, "net_inr": 100000, "share": 66.7 }
  ]
}
```

## 3. Donations and receipts

Existing: `GET /admin/donations/`, `GET /admin/donations/<uuid>/`, `GET /admin/donations/export/`,
`GET /admin/receipts/<id>/download/`, `POST /admin/receipts/<id>/resend/`.

**List item** adds `is_anonymous` and `transaction_id`:

```json
{ "id": "uuid", "donor_name": "Meera Iyer", "donor_email": "meera@example.com", "is_anonymous": false,
  "campaign_name": "Education", "campaign_slug": "education", "amount_inr": 2000, "refunded_inr": 0,
  "frequency": "one_time|monthly", "status": "created|paid|failed|refunded|partially_refunded",
  "transaction_id": "TXN048210", "receipt_number": "BOH/2026-27/00042",
  "created_at": "…", "paid_at": "…" }
```

- **Anonymous donors**: when the donor ticked "stay anonymous", list endpoints, the dashboard and
  reports return `donor_name: "Anonymous donor"` and `donor_email: ""`, and search must not match
  their hidden name. Only the detail view returns the real donor (needed for the 80G receipt).
  Needs a `Donation.is_anonymous` field set from the donate form.
- **Causes**: the dashboard treats each donation's campaign as its cause and expects the five
  programs as campaigns with these slugs: `education`, `child-orphan-care`, `elderly-care`,
  `medical-support`, `social-services` (`src/lib/causes.ts`).
- Filters: `status`, `frequency`, `campaign__slug`, `from_date`, `to_date`, `search` (donor name,
  email, donation UUID or its first 8 characters, transaction ID), `page`.

**Detail** adds:

```json
{ "donor": { "id": 1, "full_name": "", "email": "", "phone": "", "pan_masked": "ABC••••14K", "city": "", "state": "" },
  "subscription": { "id": "sub_…", "status": "active", "paid_cycles": 4 } ,
  "receipt": { "id": 5000, "receipt_number": "", "financial_year": "2026-27", "status": "sent",
               "sent_to_email": "", "email_sent_at": "…", "pdf_ready": true },
  "transaction": { "id": "TXN048210", "razorpay_order_id": "", "razorpay_payment_id": "", "method": "upi",
                   "status": "success", "paid_at": "…" } }
```

Return `pan_masked`, never the full PAN. `subscription` and `receipt` may be `null`.

**Permissions**: export needs `donations.export`, resend needs `donations.manage` (§1).

**Done**: list/detail fields, anonymous masking and search, `pan_masked`, `transaction` (its `id`
is the donation UUID). Receipt downloads return the PDF in development and `{url}` in production;
`download()` in `src/lib/api/client.ts` handles both.

## 4. Transactions and refunds (new)

A transaction is one Razorpay payment attempt. Today that is a `Donation` row, so these
endpoints can read from `Donation` without a new table; `id` is a stable display ID (e.g.
`TXN` + a zero-padded sequence) or the donation UUID.

Store two things the backend doesn't keep yet, from the Razorpay payment entity in the
`payment.captured` / `payment.failed` webhooks: `method` (`upi|card|netbanking|wallet`) and
`error_description` (as `failure_reason`).

### `GET /admin/transactions/` (`transactions.view`)

Filters: `status=success|failed|pending|refunded` (`refunded` also matches
`partially_refunded`), `from_date`, `to_date`, `search` (transaction ID, Razorpay payment or
order ID, donor), `page`.

```json
{ "id": "TXN048210", "donation_id": "uuid", "razorpay_order_id": "order_…", "razorpay_payment_id": "pay_…",
  "donor_name": "", "donor_email": "", "is_anonymous": false, "amount_inr": 500, "refunded_inr": 0,
  "method": "card", "status": "success|pending|failed|refunded|partially_refunded",
  "gateway_status": "created|captured|failed|refunded", "failure_reason": "",
  "created_at": "…", "paid_at": "…", "has_pending_refund": false }
```

Status mapping from `Donation.status`: `created→pending`, `paid→success`, `failed→failed`,
`partially_refunded→partially_refunded`, `refunded→refunded`.

### `GET /admin/transactions/<id>/` (`transactions.view`)

The list fields (with the real donor name and email) plus:

```json
{ "campaign_name": "Education", "refundable_inr": 500,
  "refunds": [ { "id": "", "razorpay_refund_id": "rfnd_…", "amount_inr": 500, "reason": "",
                 "status": "pending|processed|failed", "requested_by": "Ramesh Iyer",
                 "requested_at": "…", "processed_at": null } ] }
```

`refundable_inr` = amount − processed refunds − pending refunds (0 unless the payment succeeded).

### `POST /admin/transactions/<id>/refunds/` (`transactions.refund`)

Request `{ "amount_inr": 500, "reason": "Donor was charged twice" }`; `reason` is required.

1. Reject unless the transaction is `success` or `partially_refunded` → 400.
2. Reject if a refund for it is already `pending` → **409** (plus the existing cache lock against double clicks).
3. Validate `0 < amount_inr ≤ refundable_inr` → 400 with `errors.amount_inr`.
4. Call Razorpay `create_refund`, then save a new `Refund` row with `status: "pending"` and the
   Razorpay refund ID. **Do not touch `Donation.refunded_paise` or its status here.**
5. Respond `{ "success": true, "message": "…", "refund": { … } }`.

The `refund.processed` webhook sets the row to `processed`, sets `processed_at` and only then
applies the amount to the donation (`apply_refund`, once per refund ID as today);
`refund.failed` sets it to `failed`. New model: `Refund(donation FK, razorpay_refund_id unique,
amount_paise, reason, status, requested_by FK user, requested_at, processed_at)`.

> **Change to existing code:** `AdminDonationRefundView` currently calls `apply_refund`
> straight after `create_refund`, so a donation is marked refunded before Razorpay confirms it.
> Replace it with the flow above and remove `POST /admin/donations/<uuid>/refund/`.

## 5. Contact enquiries

Existing `AdminInquiryViewSet` at `/admin/inquiries/` (`enquiries.manage`).

**Done** (statuses migrated, delete allowed).

- Statuses become `new | in_progress | resolved`. Migrate `responded` and `closed` to `resolved`.
- Allow `DELETE /admin/inquiries/<id>/` (add `"delete"` to `http_method_names`) → 204.
- Filters used: `status`, `search` (name, email, subject, organisation), `page`.
- `GET /admin/inquiries/<id>/` (already provided by the viewset) is used for direct links.

## 6. Admin accounts

Existing `/admin/users/` views (`admins.manage`).

- `role` accepts the two roles (§1). Filters `role`, `is_active=true|false`, `search`.
- **Create** (done) takes `{first_name, last_name, username, email, role}` and **no password**
  (sign-in is by emailed code, §12). The user gets an unusable password. `email` must be unique
  case-insensitively → 400 `errors.email`.
- **Welcome email** (done, `apps/accounts/welcome.py`): straight after create, the new user is
  emailed through Resend (tag `category=dashboard_welcome`). The email says who added them, their
  role and what it covers, and how to sign in: open `<ADMIN_URL>/login`, enter this email, then
  enter the 6-digit code. It's sent inside the request, so it arrives in seconds. If Resend refuses
  it, the user is still created. Response: the user plus `"welcome_email_sent": true|false` and a
  `message`, e.g. "Priya S was added. A welcome email with sign-in steps was sent to …", or a
  message saying the email couldn't be sent, with the sign-in URL to pass on.
- **Activate / deactivate** (done): `POST` (or `PATCH`) `/admin/users/<id>/activate/` and `/deactivate/`,
  body `{ "notify": true|false }` (default `true`). With `notify`, and only when the status actually
  changes, the user is emailed through Resend (tags `dashboard_deactivated` / `dashboard_reactivated`):
  who turned their access off and on which date, and who to contact (no reason given); or that it's
  back on, with the sign-in steps. The change stands even if the email fails. Response:
  `{success, message, email_sent: true|false|null}`, where `null` means no email was asked for.
- **Resend sign-in email** (done): `POST /admin/users/<id>/resend-welcome/` sends the welcome email
  again → `{success, message}`. 400 for deactivated users, 503 if Resend refuses it.
- **PATCH** `{first_name, last_name, email, role}`; usernames are read-only. Refuse changing
  your own role (400).
- **Deactivate** must also blacklist the user's outstanding refresh tokens (simplejwt
  `OutstandingToken` / `BlacklistedToken`) so they're signed out everywhere. Refuse
  deactivating yourself (400).

## 7. Reports (new, `reports.view`)

### `GET /admin/reports/<type>/?from_date=&to_date=`

`type`: `daily | monthly | yearly | cause | transactions | refunds`. Missing or reversed dates → 400.

```json
{ "type": "monthly", "from_date": "2026-04-01", "to_date": "2026-11-02",
  "columns": [ { "key": "period", "label": "Month", "kind": "text" },
               { "key": "net_inr", "label": "Net", "kind": "inr" } ],
  "rows": [ { "period": "Apr 2026", "donations": 17, "gross_inr": 60000, "refunds_inr": 0, "net_inr": 60000 } ],
  "summary": [ { "label": "Net received", "value": 484000, "kind": "inr" } ] }
```

`kind` is `text | number | inr | date | percent`; the page renders any report from this shape.
What each type returns (the sample backend's `report()` is the reference implementation):

| Type | Rows | Summary |
|---|---|---|
| daily / monthly / yearly | Per day with data / per month / per calendar year: donations, gross, refunds, net | count, gross, refunded, net |
| cause | One per cause: donations, distinct donors, gross, net | as above |
| transactions | One per status: count, amount | total, successful, failed, success rate (failed ÷ settled) |
| refunds | One per refund requested in range: date, transaction, donor, amount, reason, status | count, processed amount, pending amount |

Successful donations are counted by `paid_at`; transactions and refunds by `created_at` / `requested_at`.

### `GET /admin/reports/<type>/export/?format=csv|xlsx|pdf&from_date=&to_date=`

Returns the same report as a file with `Content-Disposition: attachment; filename="<type>-report-<from>-to-<to>.<ext>"`.
Use `openpyxl` for `.xlsx` and the existing ReportLab setup (`receipts/pdf_generator.py`) for PDF.
The sample backend sends Excel 2003 XML (`.xls`) because it can't build `.xlsx` in the browser.

## 8. Foundation settings (new, `settings.foundation`)

### `GET / PATCH /admin/settings/foundation/`

Singleton model; seed it from the existing `ORG_*` environment variables.

```json
{ "name": "Bridge of Hope Foundation", "contact_email": "", "phone": "", "address": "",
  "logo": "https://…/logo.png", "updated_at": "…" }
```

`PATCH` is JSON, or multipart when a new `logo` file is attached. `name` and `contact_email` are
required. Receipt PDFs and donor emails should read from here. Never return Razorpay keys or
other secrets from this or any settings endpoint.

## 9. Profile, sessions, notification preferences (new)

- `GET / PATCH /auth/me/`: `PATCH {first_name, last_name, email}` updates the signed-in user.
  The profile also returns `password_changed_at` (store it when the password changes).
- `PUT /auth/change-password/` exists. Field errors come back as `errors.old_password` /
  `errors.new_password`; the form shows them inline. The current validators require 12+
  characters, not entirely numeric, not common, not similar to the user's details.
- `GET /auth/sessions/` → `[{ "id", "device", "ip_address", "last_active", "current" }]`, built
  from simplejwt's `OutstandingToken` plus the user agent and IP recorded at sign-in.
  `POST /auth/sessions/<id>/revoke/` blacklists one (400 for the current one);
  `POST /auth/sessions/revoke-others/` blacklists all but the current one.
- `GET / PATCH /auth/notification-preferences/` →
  `{ "payment_failed": true, "refund_updates": true, "new_enquiry": true, "admin_changes": false }`.
  The Celery email tasks check these before emailing each admin, and only for capabilities the
  admin has (e.g. `new_enquiry` needs `enquiries.manage`).

## 10. Notifications feed (new)

- `GET /admin/notifications/` → the 12 most recent items for the signed-in admin, filtered by capability:

```json
[ { "id": "enq-120", "kind": "enquiry|payment_failed|refund|admin", "title": "New enquiry",
    "body": "Meera Iyer: Receipt not received", "href": "/enquiries?open=120",
    "created_at": "…", "read": false } ]
```

  Sources: new enquiries (`enquiries.manage`); failed payments in the last 21 days and processed
  refunds (`transactions.view`); admins added, activated or deactivated (`admins.manage`).
  `href` uses the dashboard's `?open=<id>` deep links.
- `POST /admin/notifications/mark-read/` marks everything currently in the feed as read for this admin.

## 11. Audit trail (new)

Record who did what for: refunds requested and confirmed, receipt resends, exports, admin
created / edited / role changed / activated / deactivated / reset link sent, enquiry status
changes and deletions, and foundation settings changes. Store actor, action, object type and ID,
changed fields (old → new), IP and time. Also record website content created / updated / deleted. The dashboard's Audit log page
reads it through §16.

## 12. Email sign-in and emailed codes (built: `apps/accounts/otp.py`)

The dashboard has **no passwords**. Super Admins and Staff sign in with their email address and a
6-digit code **sent by email**. Emails must be unique per dashboard user, compared case-insensitively.

- `POST /auth/otp/request/` (AllowAny, throttled): `{ "email" }` → always 200
  `{ "mfa_required": true, "mfa_token": "<signed, 10-min>", "email_hint": "a•••@bridgeofhope.org" }`.
  An active `is_staff` / `is_superuser` user gets a code (valid 10 minutes). Unknown or
  non-dashboard emails get the same shape with a token that never verifies, so emails can't be probed.
  `mfa_token` is a `django.core.signing` value holding a challenge ID, not a JWT; the code itself is
  kept in the cache as an HMAC.
- `POST /auth/2fa/verify/` (AllowAny, throttled): `{ "mfa_token", "code" }`. On success
  `{access, refresh, user}`; on failure 400 `{ "success": false, "message": "That code is not right…" }`.
  A code works once; 5 wrong codes end the attempt.
- `POST /auth/2fa/resend/` (AllowAny): `{ "mfa_token" }` → `{ "success": true }`, emailing a fresh
  code that replaces the old one. At most once every 30 seconds.
- Removed: `POST /auth/token/` (password login), `PUT /auth/change-password/`, and the set-password
  invite / reset links (`auth/password-setup/*`, `admin/users/<id>/password-reset/`,
  `admin/users/<id>/resend-invite/`). A new admin signs in as soon as they're added.
- The code email (plain text + HTML, tagged `category=dashboard_otp`) is sent through the Resend
  API with the official `resend` Python SDK (`apps/accounts/mailer.py`), from `DEFAULT_FROM_EMAIL`
  using `RESEND_API_KEY`. That's on by default whenever the key is set; in development it's off and
  the code is printed in the runserver log unless `SEND_EMAIL_VIA_RESEND=True`. If Resend can't take
  the email, `otp/request/` and `2fa/resend/` answer 503 `{ "success": false, "message" }` and no
  new code is stored. `DEFAULT_FROM_EMAIL` must be on a domain verified in Resend.
- Changing a user's email (profile or admin PATCH) changes how they sign in; reject an email
  another account already uses.

## 13. Website content (exists, `content.manage`)

The dashboard uses the existing `ContentViewSet` routes as they are: `admin/content/programs/`,
`gallery/` (paginated; filter `program__slug`, `is_active`), `hero/`, `impact-stats/`, `about/`,
`team/`. Lists are ordered by `display_order` (gallery: then newest first). Create and update
accept JSON, or multipart when an image is attached (`cover_image`, `image`, `background_image`,
`photo`). A gallery photo's `program` is the program **slug** (the existing `SlugRelatedField`),
sent as `""` for a general photo; the dashboard also sets `category` to the same slug.
Photos are JPG, PNG or WebP up to **10 MB**: make sure the web server's request limit
(nginx `client_max_body_size`, default 1 MB) allows that, or uploads fail with a 413.
Programs are created (`POST admin/content/programs/` with `name`, `slug`, `description`, optional
`tagline`, `icon`, `cover_image`, `display_order`, `is_active`), edited, and deleted
(`DELETE admin/content/programs/<id>/`, after typing the program's name to confirm). Deleting removes
its stats; its campaign (`Campaign.program`) and gallery photos (`GalleryImage.program`) are kept and
unlinked (`SET_NULL`), so donations are untouched. A new program has no donation campaign: the public
donate page and campaigns are separate (`admin/campaigns/`).

## 14. Monthly donations (`subscriptions.manage`)

`GET /admin/subscriptions/` (exists; filter `status`, `search`) and
`POST /admin/subscriptions/<uuid>/cancel/` (exists), both `subscriptions.manage` (§1).

## 15. Reconciliation (new, `reconciliation.view`)

New model `ReconciliationRun(run_date unique, db_total_paise, razorpay_total_paise,
difference_paise, status: matched|mismatch|failed, unmatched jsonb)` and a nightly task that
compares the day's captured donations with Razorpay's settlement/payments report.

- `GET /admin/reconciliation/` (filter `status`) →
  `{id, run_date, db_total_inr, razorpay_total_inr, difference_inr, status, unmatched: [{razorpay_payment_id, amount_inr, side: "razorpay"|"database"}]}`,
  newest first.
- `POST /admin/reconciliation/run/` runs today's check now →
  `{success, message, run}`. Replaces today's row if one exists.

## 16. Notification log and audit log (new, `logs.view`)

- New model `NotificationLog(donation, recipient, channel: email|whatsapp, template, status:
  queued|sent|failed, error, sent_at, created_at)`, written by the receipt and WhatsApp tasks.
  `GET /admin/notification-log/` (filter `channel`, `status`, `search`) and
  `POST /admin/notification-log/<id>/retry/` (failed only; re-queues the task) → `{success, message}`.
- `GET /admin/audit-log/` (filter `entity_type`, `user`, `search`) →
  `{id, user_name, action, entity_type, entity_label, old_value, new_value, created_at}`,
  newest first. Read-only: no update or delete routes.

