<p align="center">
  <img src="logo/MONO%20ICON.png" alt="FurRescue" width="120" />
</p>

<h1 align="center">FurRescue</h1>

<p align="center">
  Animal rescue, health monitoring, and adoption platform for Mati City, Davao Oriental.
</p>

<p align="center">
  <a href="https://furescue-web.vercel.app">Web app</a> ·
  <a href="https://github.com/furescue2026/furescue.2">Repository</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a>
</p>

FurRescue connects residents, rescuers, and administrators in one system: residents
report animals in need and apply to adopt, rescuers get assigned cases and update them
in the field, and admins verify reports, manage animals, review adoptions, and monitor
community health. The web app and API share one domain layer; the Expo app consumes the
same REST API.

---

## What the system does

| Area | Description |
| --- | --- |
| **Accounts & auth** | Email/password and Google sign-in, JWT sessions, role-based access (`community_user`, `rescuer`, `admin`). Rescuer accounts start `pending` until an admin approves them. |
| **Rescue reports** | Residents submit reports with photos, location, and details. Admins verify or reject them; verified reports are assigned to rescuers and move through `submitted → verified → assigned → in_progress → rescued`, with `unable_to_locate`, `rejected`, and `closed` as terminal states. |
| **Rescues** | Field cases for rescuers, including assignment, status updates, and case history. |
| **Animals** | Intake records, profiles, photos, and listings. Lifecycle is `reported → rescued → under_care → available → adoption_pending → adopted` (plus `returned_to_owner` and `deceased`); listings are moderated as `draft → pending_review → published` / `rejected` / `archived`. |
| **Adoptions** | Applications, review and approval, and post-adoption follow-ups. |
| **Health** | Medical records, vaccinations, treatments, and heart-rate logging for animals under care. |
| **Community** | Resident-submitted pet posts in a shared feed, backed by animal records created with `originType: community_post` (with owner edit/delete). |
| **Messaging** | Conversations between residents, rescuers, and admins, with assignment and realtime updates. |
| **Learning** | Learning modules with lessons and quizzes, plus per-user progress. |
| **Notifications** | In-app feed plus Expo push notifications (best-effort; a delivery failure never fails the write). The app shows a branded pre-permission explainer before the OS prompt. |
| **Analytics & audit** | Admin dashboards plus an audit trail of sensitive actions. |
| **Settings** | Admin profile and password settings. |

### Architecture at a glance

FurRescue is a **modular monolith**:

```
Expo screen ──HTTP──▶ apps/web/src/app/api/**
                              │
                              ▼
                    zod schema → service → repository → Prisma → Supabase PostgreSQL
```

- **Route / controller** parses input and calls a service. No SQL, no business rules.
- **Service** enforces permissions, lifecycle transitions, validation, notifications,
  audit trails, and transactions.
- **Repository** holds thin, typed Prisma queries.
- **Shared `zod` contracts** live in `@furescue/core` and are used by the web app and API.
- **Mobile** has no direct database access: its typed gateways under `apps/mobile/src/data`
  call the REST API.
- All business logic lives in `@furescue/core`; nothing there imports HTTP.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for layering rules and the module template.

---

## Tech stack

### Web (`apps/web`)

| Layer | Technology |
| --- | --- |
| Framework | **Next.js 16** (App Router, React Server Components) |
| UI runtime | **React 19** |
| Language | **TypeScript 5** |
| Styling | **Tailwind CSS 4** with the Turbopack integration |
| Animation | **Framer Motion** |
| Icons | **Lucide React** |
| Maps | **Leaflet** (report locations, rescue maps) |
| Auth / storage | **Supabase SSR** + **supabase-js** (Google OAuth, media buckets) |
| Sessions | **jsonwebtoken** (JWT) |
| Validation | **zod** |
| API | Next.js Route Handlers under `src/app/api/**` |
| Linting | **ESLint 9** + `eslint-config-next` |
| Domain layer | `@furescue/core` (workspace package) |

The web app includes the public site, the resident experience, the admin console
(dashboard, reports, rescues, animals, adoptions, health, users, messaging, community,
learning, notifications, analytics, audit, settings), and the REST API.

### Mobile (`apps/mobile`)

| Layer | Technology |
| --- | --- |
| Framework | **Expo SDK 58** (managed workflow, prebuild support) |
| Runtime | **React Native 0.88** + **react-native-web** (browser target) |
| UI runtime | **React 19** |
| Language | **TypeScript 6** |
| Navigation | **Expo Router** (file-based routing) |
| Native UI | **@expo/ui**, **expo-symbols**, **expo-glass-effect**, **expo-linear-gradient**, **expo-status-bar**, **expo-system-ui**, **expo-splash-screen** |
| Native plumbing | **react-native-safe-area-context**, **react-native-screens**, **react-native-svg**, **react-native-worklets**, **expo-device**, **expo-build-properties** |
| Animation | **React Native Reanimated 4** + **Gesture Handler** |
| Maps / location | **react-native-maps**, **expo-location** |
| Media | **expo-image**, **expo-image-picker**, **expo-file-system** |
| Secure storage | **expo-secure-store** (session tokens) |
| Notifications | **expo-notifications** (remote push, lazily loaded; unavailable in Expo Go) |
| Fonts / assets | **expo-font**, **@expo-google-fonts** (Geist, Instrument Serif) |
| Linking / OAuth | **expo-linking**, **expo-web-browser**, **expo-constants** |
| Builds | **EAS** (`eas.json`, `preview` = APK) + `expo run:android` / `expo run:ios` |
| Data layer | Typed REST gateways under `src/data/*` (no direct database access) |

The mobile app covers resident and rescuer flows: onboarding, auth, report submission,
assignments, field rescue updates, animal browsing, adoptions, community, chat, learning,
and profile — laid out under `src/features/*` and `src/app/*`.

### Shared / backend

| Layer | Technology |
| --- | --- |
| Domain core | `@furescue/core` — modular monolith (services, repositories, schemas, types) |
| ORM | **Prisma 7** (`@prisma/client`, `@prisma/adapter-pg`) |
| Database | **Supabase PostgreSQL** (pooled + direct connections) |
| Auth primitives | **bcryptjs**, **jsonwebtoken** |
| Realtime | **Supabase Realtime** broadcast for admin console refresh; **SSE** stream for direct messages |
| Storage | **Supabase Storage** (animal/report media) |
| Validation | **zod 4** |
| Runtime | **Node.js 20+**, **npm workspaces** |
| Tooling | **tsx** (scripts), **Prisma Studio**, **ESLint**, **TypeScript** |

---

## Brand assets

The client mark lives in [`logo/MONO ICON.png`](logo/MONO%20ICON.png) and is used consistently:

- **Web:** `apps/web/src/app/icon.png`, `favicon.ico`, `apple-icon.png`, and the
  `PawMark` component (`apps/web/public/brand/logo-mono.png`).
- **Mobile:** `icon.png`, `splash-icon*.png`, `favicon.png`, and the Android adaptive
  icon set under `apps/mobile/assets/images/`.

---

## Requirements

- **Node.js 20 or later**
- **npm** (workspace-aware; npm 10+ recommended)
- A **Supabase** project (PostgreSQL + Storage + Auth)
- Optional: Android Studio / Xcode for native builds
- Optional: the Expo Go app for quick JS previews (push notifications require a dev build)
- Optional: a Google Cloud OAuth client for Google sign-in
- Optional: an Expo account for EAS cloud builds

---

## Install

```bash
git clone https://github.com/furescue2026/furescue.2.git
cd furescue.2
npm install
```

`npm install` is a monorepo install (npm workspaces) and the `postinstall` hook
generates the Prisma client automatically.

---

## Environment setup

Copy the template and fill in real values:

```bash
cp .env.example .env        # macOS / Linux
copy .env.example .env      # Windows
```

Required values:

| Variable | Purpose |
| --- | --- |
| `APP_URL` | Base URL of the web app (e.g. `http://localhost:3000`). |
| `API_BASE_URL` | API root used by clients (e.g. `http://localhost:3000/api`). |
| `JWT_SECRET` | 32+ character signing secret for sessions. |
| `DATABASE_URL` | Pooled Postgres connection used by the running app (Supabase pooler, port `6543`). |
| `DIRECT_URL` | Direct/session connection used for migrations and seeding. |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (safe for clients). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key (safe for clients). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key. |
| `SUPABASE_SERVICE_ROLE_KEY` | Service-role key — **server only, never expose to clients**. |
| `SUPABASE_STORAGE_BUCKET` | Bucket for uploaded media. |

Notes:

- URL-encode special characters in the database password.
- Never commit `.env`; it is git-ignored. `.env.example` is the template.
- The mobile app has its own `.env`/`.env.example` under `apps/mobile` for **local**
  development (point it at your machine's LAN/Tailscale IP). Release builds get the
  deployed API URL from the `env` block of the matching profile in `eas.json`, not from
  the committed `.env`:

  ```bash
  # apps/mobile/.env — local development only
  EXPO_PUBLIC_API_URL=http://192.168.1.10:3000
  EXPO_PUBLIC_RESCUER_API=true
  ```

  Leave `EXPO_PUBLIC_API_URL` empty to auto-detect the Metro LAN host.

---

## Database

```bash
npm run db:generate    # regenerate the Prisma client
npm run db:deploy      # apply prisma/migrations to Supabase (uses DIRECT_URL)
npm run db:apply-init  # fallback: apply prisma/supabase-init.sql over the pooled connection
npm run db:seed        # seed roles + 26 Mati barangays
npm run db:seed-clinic # demo data for a small vet clinic (staff, animals, cases)
npm run db:verify      # print user, role, and barangay counts
npm run db:studio      # browse data in Prisma Studio
npm run db:migrate     # create a new migration during development
npm run db:reset       # reset the database (development only)
```

To provision a fresh environment, run `db:deploy` then `db:seed`.

Additional demo/seed scripts:

```bash
npm run db:seed-report        # pending rescue report
npm run db:seed-adoption      # adoption application
npm run db:seed-messaging     # conversations and messages
npm run db:seed-notifications # sample notifications
npm run db:seed-learning      # learning modules
npm run db:seed-community     # community posts
npm run db:create-admin       # create an admin account
```

---

## Run

```bash
npm run dev:web        # web app → http://localhost:3000
npm run dev:mobile     # Expo → scan the QR code, or press w for web

npm run build:web      # production build of the web app
npm run typecheck:core # type-check the shared domain package
```

Useful mobile commands (from `apps/mobile`):

```bash
npm run android
npm run ios
npm run web
npm run lint
```

If Metro serves stale code after switching branches or assets:

```bash
cd apps/mobile
npx expo start -c
```

---

## Notifications

- The mobile app shows a **brand-designed explainer sheet** the first time a signed-in
  user reaches the app, explaining the benefit before any system dialog appears.
- Only **Allow notifications** triggers the OS permission prompt; **Not now** is
  remembered on the device.
- Push tokens are registered only when permission is already granted, so login never
  produces an unexpected system alert.
- **Expo Go on Android (SDK 53+) cannot receive remote push.** Use a development build
  for real notifications:

  ```bash
  cd apps/mobile
  npx expo run:android
  ```

- The module is skipped entirely in Expo Go and on web, keeping the app free of
  "not fully supported" warnings.

---

## Build the Android APK

EAS cloud builds produce a shareable APK through the `preview` profile
(`eas.json` → `android.buildType: "apk"`).

```bash
cd apps/mobile

npx eas-cli login
npx eas-cli build --platform android --profile preview
```

When the build finishes, EAS prints a build URL with an **Install / Download** button.
The artifact download link is time-limited; the build page stays available under
`expo.dev → Projects → furescue → Builds`.

Other profiles:

| Profile | Output | Use |
| --- | --- | --- |
| `preview` | APK (internal distribution) | QA, demo devices, sideloading |
| `production` | APK | Release build |

> Push notifications need the `google-services.json` file (already tracked) and a
> development or production build — not Expo Go.

---

## Google sign-in

1. Enable **Google** under Supabase → Authentication → Providers.
2. Add the callback URLs under Authentication → URL Configuration:
   - `http://localhost:3000/api/auth/google/callback`
   - `https://your-domain.com/api/auth/google/callback`
3. In Google Cloud Console, use `https://<project-ref>.supabase.co/auth/v1/callback`
   as the authorised redirect URI.

Login with Google checks the `users` table first and sends unknown emails to sign-up;
sign-up with Google signs existing accounts in immediately and otherwise continues to
`/signup/complete`. Google OAuth started from mobile returns through the app's custom
scheme (`MOBILE_APP_SCHEME`, default `mobile`).

---

## Deployment

| Target | Platform | Notes |
| --- | --- | --- |
| **Web + API** | **Vercel** — https://furescue-web.vercel.app | Set the server env vars from `.env.example` (`DATABASE_URL`, `JWT_SECRET`, Supabase keys). |
| **Database** | **Supabase** | Run `npm run db:deploy` then `npm run db:seed` against the production project. |
| **Mobile** | **EAS Build** | Use the `production` profile; its `env` block already pins `EXPO_PUBLIC_API_URL` to the deployed API. |

Because the mobile app talks to the deployed API, run migrations and deploy the web app
before shipping a new APK.

---

## Project layout

```
apps/web              Next.js site, resident experience, admin/rescuer console, API routes
apps/mobile           Expo app (resident + rescuer field app)
packages/core         @furescue/core — domain modules: auth, reports, rescues, animals,
                      adoptions, health, messaging, learning, notifications, analytics,
                      audit, settings
prisma/schema.prisma  Full data dictionary → Supabase
prisma/migrations     Versioned schema migrations
prisma/seed.ts        Roles + 26 Mati barangays
scripts/              Seed, verification, admin and migration helper scripts
logo/                 Client brand assets (mono icon)
docs/ARCHITECTURE.md  Layering, conventions, integration guide
```

---

## Roles

| Role | Capabilities |
| --- | --- |
| **Resident** (`community_user`) | Report animals, apply to adopt, message, post in community, read learning content, receive notifications. |
| **Rescuer** | Everything a resident can do, plus assigned rescues, field status updates, and health logging. |
| **Admin** | Verify/reject reports, assign rescues, manage animals and listings, review adoptions, manage users and settings, view analytics and audit logs. |

---

## Troubleshooting

- **Prisma client errors after pulling changes** — run `npm run db:generate`.
- **Cannot connect during migrations** — `db:deploy` uses the direct connection
  (`DIRECT_URL`). On restricted networks, apply the SQL with `db:apply-init` or
  `db:apply-migration` over the pooled port instead.
- **Mobile can't reach the API** — set the API base URL to your machine's LAN IP, not
  `localhost`, when testing on a physical device.
- **Google sign-in redirect error** — confirm the callback URLs in both Supabase and
  Google Cloud Console match the running origin.
- **Notification warnings in Expo Go** — expected; remote push needs a development
  build. The app skips loading the module in Expo Go.
- **Stale icons/splash after rebranding** — the launcher icon and splash are native
  assets. Rebuild (`npx expo run:android` or a new EAS build); in-app logos refresh with
  `npx expo start -c`.
