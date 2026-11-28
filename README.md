# Bridge of Hope Admin

Super Admin dashboard for Bridge of Hope Foundation: donations, Razorpay transactions,
contact enquiries, reports, administrator accounts and settings. Next.js 16 (App
Router) + TypeScript + Tailwind v4, built to talk to the Django API in `bridge-of-hope-backend`.

## Run it

```bash
cp .env.example .env.local
npm install
npm run dev
```

With `NEXT_PUBLIC_USE_MOCKS=true` (the default in `npm run dev` only; a production build never
uses sample data unless this is set to `true`) every request is answered by an in-memory
sample backend (`src/lib/api/mocks/backend.ts`) and no Django server is needed. Sign in with one
of these emails (there are no passwords), then enter `000000` as the emailed code:

| Email | Role |
|---|---|
| `rathinamakshaya4@gmail.com` | Super Admin |
| `priya@bridgeofhope.example` | Admin |

Changes you make last until the page reloads. Refunds aren't made here; they're issued in the
Razorpay dashboard and reach the backend through its `refund.processed` webhook.

The real API doesn't yet have the roles and several endpoints this dashboard uses.
`docs/backend-contract.md` lists every change and new endpoint. Once they're built, set
`NEXT_PUBLIC_USE_MOCKS=false` and run the backend (`python manage.py runserver`).

## Modules and roles

| Module | Super Admin | Admin |
|---|:-:|:-:|
| Dashboard | ✓ | ✓ |
| Admin Management | ✓ | |
| Donations | manage | manage |
| Transactions | view | view |
| Contact Enquiries | ✓ | ✓ |
| Reports | ✓ | ✓ |
| Settings | + foundation | profile |

The matrix lives in `src/lib/permissions.ts`. The sidebar, route access, buttons and the sample
backend all read it; the Django API must enforce the same rules (contract §1).

## Layout

- `src/app/login`: email, then a 6-digit emailed code (no passwords); `src/components/auth/AuthShowcase.tsx` is the animated left panel
- `src/app/(dashboard)/*`: one folder per module
- `src/components/layout/Shell.tsx`: sidebar (collapsible; a drawer on phones) and top bar
- `src/components/ui/`: shadcn/ui components (Radix), restyled to the brand
- `src/components/shared/`: app pieces built from them (data table, filters, detail sheet, stat cards, form fields)
- `src/lib/api/client.ts`: fetch wrapper (JWT, refresh on 401, file downloads)
- `src/lib/api/endpoints/`: typed API calls
- `src/lib/permissions.ts`, `src/lib/nav.ts`: roles and the seven modules
- `docs/backend-contract.md`: what the backend must add or change

## UI

Components come from [shadcn/ui](https://ui.shadcn.com) (`components.json`, Radix base). Add one with
`npx shadcn@latest add <name>`, then adjust its classes in `src/components/ui/`. The brand colours
live in `src/app/globals.css`: shadcn's semantic variables (`--primary` is orange, `--foreground` is
navy) plus brand utilities such as `bg-navy`, `bg-orange-soft` and the status tones.
