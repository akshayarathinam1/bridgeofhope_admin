# Backend contract for preview modules

The dashboard already uses the existing `/api/v1/admin/` and `/api/v1/auth/` endpoints in
`bridge-of-hope-backend`. The endpoints below **don't exist yet**. Until they do, the dashboard
serves sample data when `NEXT_PUBLIC_USE_MOCKS=true` (pages show a "Preview data" badge).
Build them to these shapes and set `NEXT_PUBLIC_USE_MOCKS=false`.

All responses use the existing error envelope `{success, message, errors}` and
`PageNumberPagination` (`{count, next, previous, results}`, 20 per page). Every endpoint
below is **SuperAdmin only** (`IsSuperAdmin`) unless noted.

Client code: `src/lib/api/endpoints/preview.ts`, `src/lib/api/endpoints/auth.ts`.
Types: `src/types/api.ts`.

---

## 1. Phone sign-in codes (Twilio Verify)

Needs: a `phone` (E.164) on each dashboard user (profile model or custom user), the
`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID` env vars.

### `POST /auth/token/` (change)
After a correct password, **don't** return tokens. Start a Twilio Verify SMS and return:

```json
{ "mfa_required": true, "mfa_token": "<signed, 5-min, single-use>", "phone_hint": "+91 ••••• ••210" }
```

`mfa_token` should be a signed value (e.g. `django.core.signing`) holding the user id and an
expiry — not a JWT that grants API access.

### `POST /auth/2fa/verify/`  (AllowAny, throttled)
Request `{ "mfa_token": "...", "code": "123456" }`. Check the code with Twilio Verify
(`verification_checks`). On success return exactly what `/auth/token/` returns today:

```json
{ "access": "...", "refresh": "...", "user": { "id": 1, "username": "...", "role": "superadmin", ... } }
```

On failure: 400 `{ "success": false, "message": "That code is not right." }`. Lock after
5 wrong codes per `mfa_token`.

### `POST /auth/2fa/resend/`  (AllowAny, throttled 1/30s)
Request `{ "mfa_token": "..." }` → `{ "success": true }`.

### Users
Add `phone` to `AdminUserSerializer` (read/write). The dashboard's user form has the field
ready (currently disabled).

---

## 2. Settings — `GET/PATCH /admin/settings/`

Singleton model replacing the `ORG_*` env vars (keep env as the initial default). `GET` is
fine for Admin too if the public `/content/site-info/` reads from it.

```json
{
  "org_name": "", "org_email": "", "org_phone": "", "org_address": "",
  "org_pan": "", "org_80g_reg_no": "", "org_12a_reg_no": "", "org_darpan_id": "",
  "upi_id": "", "bank_account_name": "", "bank_account_number": "", "bank_ifsc": "", "bank_name": "",
  "social_facebook": "", "social_instagram": "", "social_linkedin": "", "social_youtube": "",
  "notify_emails": "a@x.org, b@x.org",
  "updated_at": "2026-11-02T10:00:00Z"
}
```

---

## 3. Audit log — `GET /admin/audit-log/`

Filters: `?action=&search=&page=`. Write a row from a mixin on every admin viewset
(`perform_create/update/destroy`) and from login, refund, cancel and export views.

```json
{
  "id": 1, "actor": "priya", "actor_role": "admin",
  "action": "create|update|delete|login|refund|cancel|export",
  "model": "GalleryImage", "object_id": "41", "object_repr": "Health camp, Madurai",
  "changes": { "field": ["old", "new"] },
  "ip_address": "103.21.4.10", "created_at": "..."
}
```

---

## 4. Notifications log — `GET /admin/notifications/`, `POST /admin/notifications/<id>/retry/`

Filters: `?channel=email|sms&status=queued|sent|failed&search=&page=`. Written by the Celery
email tasks (`send_donation_receipt`, `send_admin_notification`) and the SMS sender.

```json
{
  "id": 1, "channel": "email", "recipient": "meera@example.com",
  "template": "donation_receipt", "subject": "Your 80G receipt ...",
  "status": "sent", "error": "", "related": "Receipt BOH/2026-27/00042", "created_at": "..."
}
```

`retry` re-queues a failed email → `{ "success": true, "message": "Queued for retry." }`.

---

## 5. Reconciliation

### `GET /admin/webhook-events/` and `POST /admin/webhook-events/<id>/reprocess/`
Read-only list over the existing `PaymentEvent` model. Filter `?processed=true|false`.

```json
{ "id": 29, "razorpay_event_id": "evt_...", "event_type": "payment.captured",
  "processed": false, "processing_error": "Donation not found ...",
  "received_at": "...", "processed_at": null }
```

`reprocess` runs the stored payload through the webhook handler again (idempotent).

### `GET /admin/reconciliation/?from_date=YYYY-MM-DD&to_date=YYYY-MM-DD`
Fetch captured/refunded payments from Razorpay (`GET /v1/payments?from=&to=`, paginated)
and compare against `Donation` rows by `razorpay_payment_id`.

```json
{
  "from_date": "2026-10-03", "to_date": "2026-11-02",
  "razorpay_count": 128, "local_count": 127,
  "razorpay_total_inr": 412500, "local_total_inr": 409500,
  "mismatches": [
    { "id": "m1", "kind": "missing_locally|status_mismatch|amount_mismatch",
      "razorpay_payment_id": "pay_...", "donation_id": null,
      "razorpay_status": "captured", "local_status": null,
      "razorpay_amount_inr": 3000, "local_amount_inr": null, "captured_at": "..." }
  ]
}
```

---

## 6. Existing endpoints worth tightening

- `GET /admin/dashboard/` returns `recent_donations` (donor names and emails) to **staff**.
  The dashboard hides them for staff, but the API should drop that key for non-superusers.
- `GET /admin/donations/`, `/admin/donors/`, `/admin/subscriptions/` and `/admin/receipts/`
  are `IsAdmin`, so staff can read donor details through the API even though the dashboard
  doesn't link to them. Switch them to `IsSuperAdmin` if staff must never see donor names.
