# AGENTS.md — FurRescue

Read this once. It contains everything needed to answer and edit this repo
without re-exploring it.

## Fast working style (read this first)

Optimize for a fast, correct answer — not for exploring the repository.

- **Never scan or read the repo at session start.** No tree walks, no "getting
  oriented". Open only the file(s) named in the request, plus at most one or two
  files you must change.
- **Never re-explore between turns.** The request is the scope; use what is
  already in context. If a symbol is unknown, do a single targeted `grep`/`glob`,
  then stop.
- **Batch independent reads/searches in one step.** Fire all needed
  `read`/`grep`/`glob` calls together.
- **Never read** `node_modules/`, `.next/`, `dist/`, or the whole repo. Search
  inside `apps/*/src` and `packages/core/src` only.
- **Read only the region you need** (use offset/limit on large files).
- **Do not re-read a file already in context**, and do not re-read after an edit
  to confirm it — trust the tool result.
- **Make the smallest change that fixes the issue, then stop.** No refactors,
  cleanup passes, extra tests, or codebase tours unless asked.
- **Skip `build` / `lint` / dev-server runs** unless the change is risky or the
  user asks. Run a verification command once, never in a loop.
- **Answer directly and briefly.** One short explanation plus the change. No
  long recap or per-file changelog.

### Next.js version note

`apps/web` uses **Next.js 16** with breaking changes vs. older versions. Only
open `apps/web/node_modules/next/dist/docs/` when about to use a framework API
you are unsure of (routing, metadata, caching, config). Skip it for plain
JSX/TSX/CSS edits. Do not delete the generated `nextjs-agent-rules` block in
`apps/web/AGENTS.md`; `next dev` re-adds it.

Scope-specific rules live in `apps/web/AGENTS.md` and `apps/mobile/AGENTS.md`
and take precedence inside those folders.

## Project in one paragraph

FurRescue — animal rescue, health monitoring, and adoption platform for Mati
City, Davao Oriental. **Modular monolith**: Next.js web app + REST API
(`apps/web`), Expo mobile app (`apps/mobile`), and one shared domain package
(`packages/core`, `@furescue/core`). Prisma 7 → Supabase PostgreSQL. Roles:
`community_user` (resident), `rescuer`, `admin`.

## Layout (no need to discover it)

```
apps/web        Next.js 16 App Router, React 19, Tailwind 4, API routes (src/app/api/**)
apps/mobile     Expo SDK 58, React Native 0.88, Expo Router, src/features/* + src/app/*
packages/core   @furescue/core — the only place for business logic
prisma/         schema.prisma (single schema owner), migrations, seed.ts
scripts/        seed / verify / migration helpers
docs/           ARCHITECTURE.md and per-feature plans
```

## Layering rules (non-negotiable)

```
HTTP route (apps/web/src/app/api/**) · Expo screen
        ↓
   zod schema → service → repository → Prisma → Supabase
```

- **Route / controller**: parse input with the module's zod schema, build an
  `Actor`, call one service method, map `AppError` to a response. No SQL, no
  business rules.
- **Service** (`*.service.ts`): the only layer allowed to enforce rules —
  permissions, lifecycle transitions, duplicates, notifications, audit,
  transactions.
- **Repository** (`*.repository.ts`): thin typed Prisma queries, no rules.
- **Types** (`*.types.ts`) and **Schema** (`*.schema.ts`): DTOs, include shapes,
  transition maps, zod contracts shared by web and mobile.
- **`index.ts`** is the module's public surface. Import from `@furescue/core` /
  `@furescue/core/modules/*`, never deep-path into files.
- Nothing in `@furescue/core` imports HTTP.

New domain module = `modules/<domain>/` with
`<domain>.types.ts`, `<domain>.schema.ts`, `<domain>.repository.ts`,
`<domain>.service.ts`, `index.ts`, exported from `packages/core/src/index.ts`.

## Contracts

- Success: `{ ok: true, data, meta? }`. Failure:
  `{ ok: false, error: { code, message, details } }`.
- Services throw `AppError` subclasses (`NotFoundError`, `ConflictError`, …);
  routes map them to status codes.
- Auth: HS256 JWT (`sub`, `role`, `type: "access"`) signed with `JWT_SECRET`.
  Route verifies with `verifyAccessToken()` and builds
  `{ userId, role, barangayId }`.
- DB: snake_case tables/columns via `@@map`/`@map`, UUID PKs, `timestamptz(6)`,
  soft deletes (`deleted_at`) on users/reports/animals/adoption requests/
  conversations/learning. Human codes (`RPT-2026-00001`, `FR-2026-0001`,
  `ADO-2026-00001`) come from Postgres sequences.

## UI rules (web)

- State-changing actions always confirm in an overlay (`ConfirmDialog` from
  `@/components/ui/confirm-dialog`, or `OverlayCard` for custom flows).
- On confirm: apply optimistic state, close the overlay synchronously, then fire
  the request in the background. Revert on failure and show a non-blocking
  `FormAlert`. Refresh server data only after success.
- Palette changes: edit CSS variables in `apps/web/src/app/globals.css` first;
  touch only the hardcoded colors that bypass them.
- Hydration mismatches showing different text/classnames are usually a stale
  bundle: clear `apps/web/.next` and restart, don't add
  `suppressHydrationWarning`.

## Mobile rules (summary — full rules in `apps/mobile/AGENTS.md`)

- Stay inside `apps/mobile` unless explicitly asked otherwise.
- SOLID, plus MVVM/Clean layering: UI → domain → data. No business logic in
  screens; network calls only through the repository/API layer.

## Commands

```bash
npm install                  # workspace install; postinstall runs prisma generate
npm run dev:web              # web → http://localhost:3000
npm run dev:mobile           # Expo (or npm run web/android/ios in apps/mobile)
npm run build:web
npm run typecheck:core
npm run db:generate          # after pulling schema changes
npm run db:deploy            # apply migrations (needs DIRECT_URL)
npm run db:seed              # roles + 26 barangays
npm run db:studio
```

## Conventions

- TypeScript strict, ESM in `packages/core`. No new deps without need.
- Match the naming, structure, and imports of the surrounding module.
- Comments only where the code is non-obvious; no comment noise.
- Never commit `.env`; `.env.example` is the contract. Never expose
  `SUPABASE_SERVICE_ROLE_KEY` or other server secrets to `NEXT_PUBLIC_*`.
