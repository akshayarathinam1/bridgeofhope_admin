# Bridge of Hope Admin

Admin dashboard for the Bridge of Hope website. Next.js 16 (App Router) + TypeScript +
Tailwind v4, talking to the Django API in `bridge-of-hope-backend`.

## Run it

```bash
cp .env.example .env.local
npm install
npm run dev
```

With `NEXT_PUBLIC_USE_MOCKS=true` (the default) the whole dashboard runs on in-memory sample
data from `src/lib/api/mocks/` and no backend is needed. Sign in as `dev_superadmin` or
`dev_staff` with any password, then enter `000000` as the phone code. Changes you make last
until the page reloads.

To use the real API, set `NEXT_PUBLIC_USE_MOCKS=false` and start the backend
(`python manage.py runserver` in `bridge-of-hope-backend`). Its development settings already
allow CORS from any origin. Sign in with a Django user that has `is_staff` (Staff) or
`is_superuser` (Superadmin).

## Roles

| Staff (admin) | Superadmin |
|---|---|
| Overview with donation totals only | Everything Staff has |
| Gallery, Programs, Site text | Donations (refunds, receipts, CSV), Monthly donations |
| Contact messages | Campaigns, Reconciliation, Notifications log |
| | Users and roles, Settings, Audit log |

Menu entries and route access both come from `src/lib/nav.ts`. The backend's
`IsAdmin` / `IsSuperAdmin` permissions are the real enforcement.

## Layout

- `src/app/login` — password, then phone code
- `src/app/(dashboard)/*` — one folder per module
- `src/lib/api/client.ts` — fetch wrapper (JWT, refresh on 401, file downloads)
- `src/lib/api/endpoints/` — typed API calls; `preview.ts` holds modules served from sample data
- `src/components/content/` — generic CMS list and form editors
- `docs/backend-contract.md` — endpoints the backend still needs to add
