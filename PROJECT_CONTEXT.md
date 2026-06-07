# CodeArena Project Context

## Goal
Build CodeArena: a real-time AI-powered hackathon tournament platform with Next.js frontend and Node/Express/Socket.IO backend.

## Monorepo Structure
- apps/web: Next.js 15 App Router frontend
- apps/api: Express + Socket.IO backend
- packages/shared: shared types

## Architecture Snapshot
### Frontend (apps/web)
- Landing page with esports neon styling.
- Match experience at /match/[matchId] with Monaco editor, run/submit UX shell, and timer header.
- Admin console at /admin with live API wiring, question bank, and match builder.
- Admin console now supports tournament creation and quick match links.
- Web service clients now parse backend error JSON into friendly messages for user-facing alerts.
- Tournament hub at /tournaments and bracket detail at /tournaments/[tournamentId].
- Teams page at /teams for roster creation.
- **Anti-cheat system** with warning banners, fullscreen enforcement, violation logging, and session persistence.
- Auth state stored in localStorage via `useAuth` (per-component hook, no shared context).
- Socket.IO client uses a singleton connection in `services/socket.ts`.

### Frontend Flow Map
1. Auth: `/auth/signup` or `/auth/login` -> JWT saved -> redirect to `/dashboard`.
2. Dashboard: loads friends, requests, notifications, tournaments, history; listens for realtime notifications/presence.
3. Tournaments: list -> register with team -> `/tournaments/[tournamentId]` bracket view -> `/match/[matchId]` (pending matches link directly).
4. Teams: create solo/duo teams -> register in tournaments.
5. Match: load match + question -> start timer (admin) -> submit -> AI evaluation -> result.
6. Admin: users/ban, tournaments status, questions create, matches create.

### Backend-to-Frontend Mapping
- Auth: `/api/auth/login`, `/api/auth/signup` -> `services/auth.ts` -> auth pages + `useAuth`.
- Friends: `/api/friends/*` -> `services/friends.ts` -> Dashboard friends/requests.
- Notifications: `/api/notifications/*` -> `services/notifications.ts` -> Dashboard notifications.
- Teams: `/api/teams` -> `services/teams.ts` -> Teams page + tournament registration.
- Tournaments: `/api/tournaments` + `/api/tournaments/:id/matches` -> `services/tournaments.ts` -> tournaments pages.
- Matches: `/api/matches/:id`, `/api/matches/:id/result`, `/api/matches/submit`, `/api/matches/:id/start` -> match pages.
- Admin: `/api/admin/*` -> `services/admin.ts` -> Admin dashboard.
- Anti-cheat: `/api/anticheat/matches/:id/violations*` -> `useAntiCheat` in match editor.
- Realtime: Socket.IO `presence:*`, `friend:*`, `notification:new`, `match:*` -> Dashboard + Match pages.

### Reusable UI Components
- `Button`, `AuthCard`, `RequireAuth`, `RequireAdmin`.
- `MatchHeader`, `MatchArena` (feature components, reused in match flow only).
- `AdminDashboard` (feature component).

### Styling System
- Tailwind CSS with custom `neon` palette and `arena-grid` background.
- Global fonts use CSS variables (`--font-space-grotesk`, `--font-jetbrains-mono`) without Google font loading.
- Effects: scanline overlay, glow shadow, animated float keyframes.

### Routing Structure (web)
- `/` landing
- `/auth/login`, `/auth/signup`
- `/dashboard`
- `/tournaments`, `/tournaments/[tournamentId]`
- `/teams`
- `/match/[matchId]`
- `/admin`
- `/leaderboard`
- Missing routes referenced in UI: `/profile`.

### Backend (apps/api)
- Express REST API with JWT auth and rate limiting.
- Socket.IO for presence, match rooms, timers, and notifications.
- MongoDB models for Users, FriendRequests, Teams, Tournaments, Matches, Questions, Submissions, Results, Notifications, **Violations**.
- Groq AI judge integration for match evaluation.
- **Anti-cheat violation API** for logging and querying suspicious activity.

## Key Files
### API
- Server bootstrap: apps/api/src/server.ts
- Express app config: apps/api/src/app.ts
- Routes: apps/api/src/routes
- Controllers: apps/api/src/controllers
- Services: apps/api/src/services (aiJudgeService, bracketService)
- Socket handlers: apps/api/src/sockets
- Environment schema: apps/api/src/config/env.ts
- **Anti-cheat controller**: apps/api/src/controllers/antiCheatController.ts
- **Anti-cheat routes**: apps/api/src/routes/antiCheatRoutes.ts
- **Violation model**: apps/api/src/models/Violation.ts

### Web
- Landing page: apps/web/src/components/landing/landing.tsx
- Match page: apps/web/src/app/match/[matchId]/page.tsx
- Match arena: apps/web/src/components/match/match-arena.tsx
- Admin dashboard: apps/web/src/components/admin/admin-dashboard.tsx
- Admin API client: apps/web/src/services/admin.ts
- **Anti-cheat hook**: apps/web/src/hooks/useAntiCheat.ts
- Socket service (singleton): apps/web/src/services/socket.ts

## API Surface (Current)
### Auth
- POST /api/auth/signup
- POST /api/auth/login

### Tournaments
- GET /api/tournaments
- POST /api/tournaments
- POST /api/tournaments/:tournamentId/register
- POST /api/tournaments/:tournamentId/bracket
- POST /api/tournaments/:tournamentId/advance
- GET /api/tournaments/:tournamentId/matches

### Matches
- POST /api/matches/submit
- GET /api/matches/:matchId
- GET /api/matches/:matchId/result
- POST /api/matches/:matchId/start
- POST /api/matches/:matchId/evaluate

### Teams
- GET /api/teams
- POST /api/teams

### Friends
- GET /api/friends
- GET /api/friends/requests
- POST /api/friends/request
- POST /api/friends/accept
- POST /api/friends/reject
- POST /api/friends/remove

### Notifications
- GET /api/notifications
- POST /api/notifications/read

### History
- GET /api/history/matches
- GET /api/history/tournaments

### Admin (JWT + Admin role)
- GET /api/admin/users
- PATCH /api/admin/users/:userId/ban
- GET /api/admin/tournaments
- PATCH /api/admin/tournaments/:tournamentId/status
- GET /api/admin/questions
- POST /api/admin/questions
- GET /api/admin/teams
- POST /api/admin/matches

### Anti-Cheat (NEW)
- POST /api/anticheat/matches/:matchId/violations — Log violation (authenticated user)
- GET /api/anticheat/matches/:matchId/violations/me — Get user violation count
- GET /api/anticheat/matches/:matchId/violations — Admin: list all violations for match

### Leaderboard (NEW)
- GET /api/leaderboard — Public leaderboard with rankings, scores, submissions

## Socket Events (Current)
### Presence
- presence:join { userId }
- presence:update { userId, status }

### Match Rooms
- match:join { matchId }
- match:started { matchId, startsAt, endsAt }
- match:timer { matchId, endsAt }
- match:timer:tick { matchId, remainingMs }
- match:timer:end { matchId }
- match:submission { submission }
- match:completed { matchId, result }

### Tournament Rooms
- tournament:join { tournamentId }

### Notifications
- notification:new { notification }
- friend:request { friendRequest }
- friend:accepted { friendRequest }
- friend:removed { userId }

### Anti-Cheat
- match:violation { matchId, userId, type, count, totalViolations }

## Environment Variables
### Backend (apps/api/.env)
- NODE_ENV
- PORT
- MONGO_URI
- JWT_SECRET
- JWT_EXPIRES_IN
- GROQ_API_KEY
- GROQ_MODEL
- GROQ_TIMEOUT_MS
- CORS_ORIGIN
- RATE_LIMIT_WINDOW_MS
- RATE_LIMIT_MAX
- LOG_LEVEL
- ADMIN_EMAIL
- ADMIN_PASSWORD

### Frontend (apps/web/.env.local)
- NEXT_PUBLIC_API_URL
- NEXT_PUBLIC_SOCKET_URL

## Database Collections/Models
1. **User** — username, email, password (bcryptjs), rank, wins, losses, friends[], role, isBanned
2. **Team** — name, members[], mode (solo/duo)
3. **Tournament** — name, mode, status (draft/open/in_progress/completed), teams[], rounds, startsAt
4. **Match** — tournament, round, teamA, teamB, question, status (pending/live/completed), winner, startsAt, endsAt
5. **Question** — title, description, difficulty, languages[], testCases[]
6. **Submission** — match, team, language, code, timestamps
7. **Result** — match, winner, report, scores[]
8. **FriendRequest** — from, to, status
9. **Notification** — user, type, message, read
10. **Violation** — match, user, team, type, count, details (NEW)

## Anti-Cheat Features (NEW)
1. Tab switch detection (visibilitychange)
2. Window blur/focus detection
3. Fullscreen enforcement (exit = violation)
4. Copy prevention in editor area
5. External paste restriction (internal copy-paste allowed)
6. Right-click disable in editor
7. Multiple tab detection (BroadcastChannel)
8. Warning threshold system (3 warn, 5 auto-submit)
9. Violation logging to backend
10. Session persistence for accidental refresh recovery
11. DevTools detection: skipped (too many false positives)

## Current Progress
- Monorepo scaffold created with root workspaces and scripts.
- Frontend landing page with neon esports theme.
- Backend core: auth, Mongo models, Groq AI judge service.
- Tournament bracket generation and advancement endpoints.
- Friend system + notifications with real-time presence updates.
- Match rooms with start/end timer events and live submission/result updates.
- Coding IDE module UI shell with Monaco editor and match page.
- Admin tooling: backend moderation/management APIs and frontend admin dashboard shell.
- Admin dashboard wired to live APIs for users, tournaments, and questions.
- Build validated for API and web workspaces.
- Auth UI and session storage added (login/signup/dashboard).
- Dashboard wired to friends, requests, notifications, and tournaments APIs.
- Dashboard now listens to Socket.IO for live friend and notification updates.
- Match room wired to Socket.IO timer and submission events.
- Match room now loads match metadata and AI results.
- Landing page now pulls live tournaments and links to auth and dashboard.
- Tournament hub and bracket detail UI added.
- Team creation UI added.
- Admin question bank list and match builder added.
- Admin tournament creation UI and match quick links added.
- Comprehensive backend overhaul completed.
- **bcrypt replaced with bcryptjs** (fixed MODULE_NOT_FOUND crash on Node v22).
- **Socket singleton pattern** implemented (fixed 3x WebSocket connections per match page).
- **Throwaway socket removed** from handleStartTimer (was redundant with REST call).
- **Duplicate mongoose email index** removed.
- **Anti-cheat system** implemented (10 features — see above).
- **Violation model + API** added for server-side violation logging.
- Step-by-step testing guide added with seeded admin and QA participant accounts.
- **Session persistence** added for code recovery on refresh.
- **Testing guide** created (TESTING_GUIDE.md).

## Current Frontend Issues (Observed)
1. General accessibility improvements missing.

### Recently Resolved (2026-05-26)
- Removed dead `/match/preview` links and landing duplicate nav.
- Socket cleanup now removes listeners instead of disconnecting the singleton.
- Match timer start now emits socket tick events for live timer updates.
- Live submissions UI no longer expects code payloads.
- Auth state is now shared via a provider-backed `useAuth` context.
- Tournament detail now fetches a single tournament via GET `/tournaments/:id`.
- Run action now explicitly labeled as mocked output (no backend run endpoint).
- Teams page now uses friend picker for duo team creation.
- Friend request send UI added to dashboard.
- Admin controls added for bracket generation, advancing rounds, and match evaluation.
- Custom 404 page added.
- Landing stats/testimonials now reflect live tournament data.
- Mobile navigation added to top nav.
- Added labels/alerts for form inputs and focus-visible styles for nav links.
- Added aria-live updates and labels for match timer, console, and alerts.
- Added focus-visible styles to custom nav and match controls.
- Match result states clarified (pending/live/completed messaging).
- Team roster now displays member IDs and highlights current management limits.

### Updates (2026-06-07) — Timer, Mock Run, Violations, Leaderboard
- Timer: consolidated REST+socket into single REST call that auto-starts server timer.
- Timer: MatchHeader uses client-side countdown from server `endsAt` (no tick dependency).
- Timer: late joiners/reconnects get `endsAt` on `match:join`.
- Timer: removed `match:timer:start` socket event + `startMatchTimer` export.
- Timer: MatchHeader no longer creates redundant socket connection.
- Mock Run: removed button, handler, isRunning state, mock console note.
- Violations: backend emits `match:violation` socket event on log.
- Violations: admin dashboard has Violations section with real-time updates.
- Leaderboard: new `GET /api/leaderboard` endpoint.
- Leaderboard: new `/leaderboard` page with auto-refresh.
- Leaderboard: added nav link.
- Bug: fixed triple socket connections per match page.
- Bug: fixed MatchPage not syncing state on `match:started`.

### Updates (2026-06-07 #2) — AI Verdict, Violations, Tie Handling
- AI judge: now receives problem title, description, and test cases (was code-only).
- AI judge: prompt enforces correctness-first scoring (wrong solution = 0).
- AI judge: winner derived from scores, not AI choice (prevents random picks).
- AI judge: equal scores → tie, not random winner.
- Result model: `winner` nullable, new `isTie` field.
- evaluateMatch: no longer defaults tie to teamA.
- Violations: aggregate `$match` was comparing string userId to ObjectId → always returned 0.
- Violations: fixed with `new mongoose.Types.ObjectId(req.userId)` cast.
- Frontend: verdict shows "🤝 It's a Tie!" with yellow badge for ties.
## QA Checklist (Manual)
1. Auth: signup + login, verify JWT token returned.
2. Admin: create admin user (set role=admin in DB), access /admin and load data with token.
3. Tournaments: create tournament, register teams, generate bracket, advance round.
4. Matches: start match, submit code twice, evaluate match, verify result saved.
5. Friends: send request, accept, confirm both users in friends list.
6. Notifications: verify notification entries for friend actions.
7. Presence: connect socket and verify presence updates for friends.
8. Anti-cheat: start live match, test tab switch/blur/fullscreen/copy/paste/right-click.
9. Session: write code, refresh, verify code restored.

## QA Results (Latest)
- Health check OK.
- Signup/login OK (QA user).
- Admin login OK after reset via seed script.
- Admin APIs OK: list users, create question, list tournaments.
- Tournament create OK.
- Friend request + accept OK.
- Notifications list OK.
- Teams and admin match creation endpoints added for full bracket/match QA.
- API and web start without errors (bcryptjs fix verified).
- All pages compile without errors.

## Active Backlog (Numbered)
1. Add match result UI polishing and error states
2. Tournament UI flow and bracket view (in progress)
3. Team management UI
4. Admin question bank and match creation UI (in progress)

## Notes
- Backend socket rooms: user, tournament, match.
- Env templates: apps/api/.env.example and apps/web/.env.local.example.
- Admin seed script: run `npm run seed:admin -w apps/api` after setting ADMIN_EMAIL and ADMIN_PASSWORD.
- Test seed script: run `npm run seed:test -w apps/api` after setting MONGO_URI (optional: SEED_PASSWORD, SEED_RESET_PASSWORD, SEED_BRACKET_SEED).
- Socket service uses singleton pattern — all components share one WebSocket connection.
- Anti-cheat is contest-mode only — activated only when match status is "live".
- Keep this file updated with progress after each step.
- Deployment runbook added in DEPLOYMENT_RUNBOOK.md.
