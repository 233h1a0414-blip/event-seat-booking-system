# Seatline — Event Seat Booking

An event booking application built with React 19, TanStack Start, TypeScript, Tailwind CSS, and Lovable Cloud PostgreSQL/Auth. This is the **approved Lovable adaptation** of the Snovasys challenge, not a Flask/SQLAlchemy/Bootstrap or Render submission.

## Run locally

```sh
bun install
bun run dev
bun run lint
bunx vitest run src/test/app-routing.test.tsx src/test/hold-time.test.ts --maxWorkers=2
bunx vitest run src/test/booking.integration.test.ts --maxWorkers=2
```

Cloud bindings are provisioned by Lovable. The committed `.env` contains only public browser configuration. Private credentials are injected into server runtime by the platform. Never expose server credentials or commit private secrets.

Integration tests require `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in the test environment and otherwise skip explicitly. The tests create disposable, confirmed test identities through the privileged test client only; normal signup keeps email confirmation enabled. Test accounts, bookings, holds, and events are removed after execution. The real expiration test waits 121 seconds; allow about three minutes. Tests do not change auth settings.

## Application

- `/`: event catalog, search, category and availability filters.
- `/auth`: email registration/login, Google and Lovable sign-in, password-reset request.
- `/reset-password`: email-link password recovery.
- `/events/:eventId`: event details, quantity control, active hold countdown and confirmation.
- `/bookings`: personal active holds and confirmed/cancelled/expired history.
- `/organiser`: owned event inventory and bookings.
- `/create-event`: organiser-only creation (server enforced).

Registration stores names in `profiles` and grants **only attendee** access. Elevated roles are never derived from editable signup metadata. The platform owner must grant organiser access through a trusted database change. Ask Lovable to grant organiser access to the intended registered account. No hardcoded admin or test login is shipped.

## Database and relationships

The applied, source-controlled migration is `drizzle/migrations/0000_seatline_booking_foundations.sql`. Lovable owns migration application and journals; do not hand-edit generated migration metadata. For changes, ask Lovable to apply a new migration.

- `profiles`: name; identity linked to Auth user, cascade on account deletion.
- `user_roles`: separate protected role assignments; identity linked to Auth user.
- `events`: title, description, location, date, fixed capacity, category, image key, creator UUID.
- `holds`: owner UUID, event FK, positive quantity, status, creation and expiry timestamps.
- `bookings`: owner UUID, event FK, **unique hold FK**, **unique idempotency UUID**, quantity, status and cancellation time.

Capacity is normalized: available seats are **derived**, not a mutable duplicate counter. Every public table has explicit grants and RLS. Attendees can read only their profiles, roles and reservations. No attendee has direct table-write privileges on events, holds or bookings. Controlled security-definer RPCs own mutations, validate authentication and ownership, and use a fixed search path.

## Four hard gates

### G1 — no overselling

`hold_seats`, `confirm_hold`, and `cancel_reservation` acquire `SELECT ... FOR UPDATE` on the **event row first**, then reservation rows, in a consistent order. Quantity validation and insertion execute in the same PostgreSQL transaction. Under this serialized lock, inventory is summed from active, unexpired holds and confirmed bookings. There is no frontend-only capacity decision. Table-write permissions prevent callers bypassing these transactions.

### G2 — automatic two-minute expiration

A hold expires at database creation time plus 120 seconds. `list_events` counts only `status='active' AND expires_at > statement_timestamp()`. Expired seats therefore become available automatically on the very next read even with no worker, browser or scheduled task. `hold_seats` reconciles expired stored statuses under the event lock; confirmation always rejects expired timestamps. Personal history derives the expired label from the same stored deadline. No permanent polling cron is needed or configured.

This meets the brief’s **database-backed expiration process** option; status materialization may lag, but inventory release does not.

### G3 — idempotent confirmation

A UUID key is mandatory. Under the event lock, an existing key returns its original booking only if it belongs to the same hold and authenticated user. A different key after confirmation is rejected. Database uniqueness on both `hold_id` and `idempotency_key` prevents duplicates, including competing requests. A cancelled booking still returns the original row on same-key replay; replay never resurrects it.

### G4 — ownership

The authenticated server-function middleware validates the bearer session; SQL reads `auth.uid()`, never a body-supplied user ID. Confirmation and cancellation check the reservation owner under lock. REST handlers additionally validate the session with Auth `getUser`. RLS filters personal reads. Organisers may view bookings only for events they own.

## REST API and Postman

First-party REST endpoints preserve the challenge paths:

| Method | Path |
| --- | --- |
| POST | `/api/register`, `/api/login`, `/api/logout` |
| GET, POST | `/api/events` |
| GET | `/api/events/:id`, `/api/events/:id/availability` |
| POST | `/api/events/:id/hold` |
| GET | `/api/holds` |
| POST | `/api/holds/:id/confirm` |
| DELETE | `/api/holds/:id` |
| GET | `/api/bookings/my`, `/api/bookings/:id` |
| POST | `/api/bookings/:id/cancel` |

Confirmation requires an `Idempotency-Key` UUID header. See `docs/seatline.postman_collection.json`. This collection is for controlled first-party API testing, not an end-user integration mechanism. Login obtains the test session itself; never copy browser-session credentials into a third-party tool. The `/api/*` routes retain the hosting site-access boundary and are not promised as externally accessible integrations. App interactions use TanStack server functions. Delegated OAuth must be added if third-party end-user integrations are later requested.

## Deploy and GitHub

1. Connect this project to your GitHub repository from Lovable’s GitHub integration settings. Code is committed in the project; do not rewrite shared history.
2. Review the tests and security rules, create the real organiser account, and have organiser access provisioned.
3. Use **Publish** in Lovable. Cloud database/auth are already connected; private environment bindings are managed by Lovable.
4. Verify signup email redirects and a complete reservation on the published origin.
5. Configure a custom domain in Lovable if required.

The app has not been published and there is no live production URL yet. A Flask `requirements.txt`, Gunicorn `Procfile`, and Render configuration are intentionally not included because they do not execute this approved stack.

The six catalog events are fictional demonstration listings, not real ticket offers. No payment is charged. Photography is generated and stored through Lovable Assets.
