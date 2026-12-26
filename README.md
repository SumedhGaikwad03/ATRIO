# Atrio

Lightweight real-time collaboration app for sticky notes and tasks — built for speed, simplicity, and zero friction.

**Live demo:** [atrio.sumedhgaikwad.com](https://atrio.sumedhgaikwad.com)

---

## Overview

Atrio is a real-time collaborative workspace organized into multi-user rooms where members can create, edit, and organize shared sticky notes and checklist tasks with changes syncing across every connected session. Persistence runs through a REST API backed by MongoDB, while Socket.io handles low-latency room broadcasts, online presence, and note editing locks.

## What it does

- **Shared room workspaces** — create rooms, invite collaborators, view live online member presence, and automatically clean up rooms plus their child notes and tasks when the last member leaves.
- **Real-time sticky notes** — create, edit, and delete notes on a collaborative board with live `"Editing..."` lock indicators and automatic edit-lock release if a user leaves or disconnects.
- **Live task checklists** — manage room tasks and completion status in a synchronized sidebar with instant updates across connected clients.
- **Optimistic UI & rollback** — note and task mutations update the UI immediately and perform item-level rollback on request failure without overwriting concurrent collaborator updates.
- **Hardened JWT authentication** — stateless Bearer JWT sessions using `bcryptjs` password hashing, `passwordChangedAt` token invalidation checked on both HTTP requests and Socket.io handshakes, and IP-based rate limiting on auth routes.
- **Performance & offline shell** — route-level code splitting with `React.lazy` and `Suspense`, plus a PWA service worker (`public/sw.js`) for static shell assets and safe `response.ok` non-API caching.

## Architecture

```
Client (React 18 + Vite + TS) ⇄ REST API (Express 5 + TS + Zod) ⇄ MongoDB (Mongoose 8)
       ⇅
Socket.io 4 (typed event maps, multi-tab presence & note editing locks)
```

- **Frontend (`frontend/`)** — Feature-sliced React 18 + TypeScript architecture built with Vite 6, isolating domain logic under `src/features/` (`auth`, `rooms`, `notes`, `tasks`, `realtime`), route-split screen coordinators under `src/pages/`, shared transport (`utils/api.ts`), error (`utils/error.ts`), and storage (`utils/storage.ts`) helpers, and colocated Jest tests (`15` suites, `57` tests).
- **Backend (`backend/`)** — Express 5 TypeScript API compiling to native ESM (`dist/`), with Zod runtime request/socket validation, centralized room-membership guards (`assertRoomMember`), Mongoose schema indexes and cascade cleanup hooks, a shared HTTP/Socket.io CORS configuration, and Jest tests (`2` suites, `8` tests).
- **Shared contracts (`shared/contracts/`)** — Reusable TypeScript DTOs, Socket.io client/server event maps, forward-compatible multiplayer collaboration types, and Zod schemas mirrored cleanly into `frontend/src/types/contracts/` and `backend/src/types/contracts/` and verified via `scripts/sync-contracts.mjs --check`.
- **Real-time layer (`backend/src/socket.ts` & `realtime/presenceStore.ts`)** — Strictly typed Socket.io rooms scoped by verified membership (`join_room`), tracking active connections per user across multiple tabs via reference-counted presence maps.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript 5, Vite 6, React Router v7, Tailwind CSS, Framer Motion, Axios |
| Backend | Node.js (ESM), Express 5, TypeScript 5 |
| Database | MongoDB, Mongoose 8 |
| Real-time | Socket.io 4 (typed event maps & session data) |
| Validation & Auth | Zod, JWT (`jsonwebtoken`, `jwt-decode`), `bcryptjs`, IP auth rate limiter |
| Testing | Jest (`15` suites / `57` tests in `frontend/`, `2` suites / `8` tests in `backend/`) |

## Engineering notes

- **Separated persistence & broadcast channels** — REST endpoints own database writes, validation, and authorization; Socket.io broadcasts typed DTOs only after persistence succeeds, keeping client reconciliation and error rollback predictable.
- **DTO & schema separation** — Database document types (`IUser`, `IRoom`, `INote`, `ITask`) stay inside backend persistence/mappers (`backend/src/mappers/dto.ts`), while API endpoints and Socket.io events exchange serialized wire DTOs and shared Zod validation contracts.
- **Item-level optimistic reconciliation** — Rather than restoring stale whole-array snapshots when an API request fails, optimistic create/update/delete handlers roll back only the affected item while preserving concurrent updates arriving over Socket.io.
- **Multi-tab presence deduplication** — `presenceStore` tracks reference-counted active sockets per `(roomId, userId)`, preventing premature offline flickers when a user closes one tab while remaining open in another, and cleans up stale note edit locks on disconnect.
- **Unified HTTP + WebSocket auth revocation** — Both REST middleware and the Socket.io handshake middleware validate `passwordChangedAt` timestamps against JWT `iat` claims, and room mutations/joins enforce membership through a single `assertRoomMember` guard.
- **Cascade lifecycle invariants** — `Room` deletion triggers a Mongoose `findOneAndDelete` hook to remove dependent `Note` and `Task` documents, paired with compound and query-targeted indexes across schemas.

## Project structure

```
ATRIO/
├── shared/contracts/                  # Canonical shared DTOs, Socket event maps & Zod schemas
├── scripts/sync-contracts.mjs         # Contract sync & parity checker (--check)
├── backend/
│   ├── jest.config.cjs                # Backend ts-jest configuration
│   ├── tsconfig.json                  # Strict NodeNext TypeScript build config (-> dist/)
│   └── src/
│       ├── config/                    # Env loader & shared Express/Socket CORS allowlist
│       ├── mappers/dto.ts             # Mongoose -> API DTO serialization helpers
│       ├── middleware/                # Bearer JWT + passwordChangedAt check & rate limiter
│       ├── models/                    # Typed Mongoose schemas, indexes & cascade hooks
│       ├── realtime/presenceStore.ts  # Multi-tab room presence registry
│       ├── routes/                    # auth, rooms, notes, and tasks API routers
│       ├── types/                     # Express Request augmentation & synced contracts
│       ├── utils/verifyRoomMember.ts  # Centralized room membership guard
│       ├── __tests__/                 # Backend Jest unit & Express integration tests
│       ├── server.ts                  # Express 5 + HTTP/Socket bootstrap
│       └── socket.ts                  # Typed Socket.io auth, rooms, presence & locks
└── frontend/
    ├── index.html                     # Vite HTML entry point
    ├── vite.config.ts                 # Vite 6 config with /api & /socket.io dev proxy
    ├── vercel.json                    # Production SPA routing fallback rewrites
    ├── jest.config.cjs                # Standalone Jest + jsdom + Babel TS/Vite env config
    ├── public/sw.js                   # PWA service worker
    └── src/
        ├── features/                  # Feature modules (auth, rooms, notes, tasks, realtime) + tests
        ├── pages/                     # Route-split pages (Login, Signup, Rooms, RoomView)
        ├── components/                # Shared UI (ErrorToast, ModalShell, PrivateRoute, BetaModal)
        ├── styles/                    # Route & modal stylesheets
        ├── types/contracts/           # Synced shared TypeScript contracts & Zod schemas
        ├── utils/                     # API transport, JWT auth, error extraction & storage
        ├── sockets.ts                 # Typed Socket.io client singleton
        ├── App.tsx                    # Route definitions & Suspense boundary
        └── index.tsx                  # App entry point & service worker registration
```

## Local Development & Testing

Verify shared contracts from the repository root with:
```bash
node scripts/sync-contracts.mjs --check
```

### Backend
Configure the required environment variables in `backend/.env`:
- Required: `MONGO_URI`, `JWT_SECRET`
- Optional: `PORT` (defaults to `5000`), `CLIENT_ORIGIN`, `USER_LIMIT_ENABLED`, `USER_LIMIT`

Then run:

```bash
cd backend
npm install
npm run dev                      # Watch mode via tsx
npm run typecheck                # Strict TypeScript check
npm run build                    # Compile ESM build to dist/
npm test                         # Run backend Jest suites
npm start                        # Start compiled dist/server.js
```

### Frontend
Configure `VITE_API_URL` in `frontend/.env.development` / `frontend/.env.production` (or rely on the built-in `/api` and `/socket.io` Vite dev proxy), then run:

```bash
cd frontend
npm install
npm run dev                      # Start Vite dev server on http://localhost:5173
npm test -- --watchAll=false     # Run frontend Jest suites
npm run typecheck                # Strict TypeScript check
npm run build                    # Typecheck + build Vite bundle to dist/
```

## Deployment Notes

- **Frontend (Vercel, Root Directory `frontend`):** Uses Framework Preset **Vite** with Output Directory `dist`, SPA route rewrites in `frontend/vercel.json`, and `VITE_API_URL` set in environment variables.
- **Backend (Render, Root Directory `backend`):** Runs `npm install && npm run build` to compile native ESM output to `dist/` and starts via `npm start` (`node dist/server.js`).

---

Built by [Sumedh Gaikwad](https://github.com/SumedhGaikwad03) — [Portfolio](https://sumedh-portfolio-cyan.vercel.app/)
