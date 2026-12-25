# Atrio

Lightweight real-time collaboration app for sticky notes and tasks — built for speed, simplicity, and zero friction.

**Live demo:** [notesy-gamma.vercel.app](https://notesy-gamma.vercel.app)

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
Client (React SPA) ⇄ REST API (Express 5) ⇄ MongoDB (Mongoose 8)
       ⇅
Socket.io 4 (room broadcasts, multi-tab presence & note editing locks)
```

- **Frontend (`frontend/`)** — Feature-sliced React 18 architecture isolating domain logic under `features/` (`auth`, `rooms`, `notes`, `tasks`, `realtime`), thin route-split screen coordinators under `pages/`, shared transport (`utils/api.js`) and storage (`utils/storage.js`) helpers, and colocated Jest tests (`14` suites, `54` tests).
- **Backend (`backend/`)** — Express 5 REST API with centralized room-membership guards (`assertRoomMember`), Mongoose schema indexes and cascade cleanup hooks, a shared HTTP/Socket.io CORS configuration, and graceful shutdown handling.
- **Real-time layer (`backend/socket.js` & `realtime/presenceStore.js`)** — Socket.io rooms scoped by verified membership (`join_room`), tracking active user connections across multiple browser tabs via reference-counted presence maps.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, React Router v7, Tailwind CSS, Framer Motion, Axios |
| Backend | Node.js (ESM), Express 5 |
| Database | MongoDB, Mongoose 8 |
| Real-time | Socket.io 4 |
| Auth & Security | JWT (`jsonwebtoken`, `jwt-decode`), `bcryptjs`, IP auth rate limiter |
| Testing | Jest (unit, hook, and service-contract suites in `frontend/`) |

## Engineering notes

- **Separated persistence & broadcast channels** — REST endpoints own database writes, validation, and authorization; Socket.io broadcasts state changes only after persistence succeeds, keeping client reconciliation and error rollback predictable.
- **Item-level optimistic reconciliation** — Rather than restoring stale whole-array snapshots when an API request fails, optimistic create/update/delete handlers roll back only the affected item while preserving concurrent updates arriving over Socket.io.
- **Multi-tab presence deduplication** — `presenceStore` tracks reference-counted active sockets per `(roomId, userId)`, preventing premature offline flickers when a user closes one tab while remaining open in another, and cleans up stale note edit locks on disconnect.
- **Unified HTTP + WebSocket auth revocation** — Both REST middleware and the Socket.io handshake middleware validate `passwordChangedAt` timestamps against JWT `iat` claims, and room mutations/joins enforce membership through a single `assertRoomMember` guard.
- **Cascade lifecycle invariants** — `Room` deletion triggers a Mongoose `findOneAndDelete` hook to remove dependent `Note` and `Task` documents, paired with compound and query-targeted indexes across schemas.

## Project structure

```
ATRIO/
├── backend/
│   ├── config/cors.js             # Shared Express & Socket.io CORS allowlist
│   ├── middleware/
│   │   ├── auth.js                # Bearer JWT + passwordChangedAt check
│   │   └── rateLimit.js           # IP-based auth rate limiter
│   ├── models/                    # Mongoose schemas, indexes & cascade hooks
│   ├── realtime/presenceStore.js  # Multi-tab room presence registry
│   ├── routes/                    # auth, rooms, notes, and tasks API routers
│   ├── utils/verifyRoomMember.js  # Centralized room membership guard
│   ├── server.js                  # Express 5 + HTTP/Socket bootstrap
│   └── socket.js                  # Socket.io auth, rooms, presence & edit locks
└── frontend/
    ├── public/sw.js               # PWA service worker
    └── src/
        ├── features/              # Domain modules (auth, rooms, notes, tasks, realtime) + Jest tests
        ├── pages/                 # Route-split pages (Login, Signup, Rooms, RoomView)
        ├── components/            # Shared UI (ErrorToast, ModalShell, PrivateRoute, BetaModal)
        ├── styles/                # Route & modal stylesheets
        ├── utils/                 # Transport (api.js), JWT (auth.js), storage (storage.js)
        ├── sockets.js             # Socket.io client singleton
        ├── App.jsx                # Route definitions & Suspense boundary
        └── index.js               # App entry point & service worker registration
```

## Local Development & Testing

### Backend
Configure the required environment variables in `backend/.env` (database URI, JWT secret, and optional server port or `USER_LIMIT`), then run:

```bash
cd backend
npm install
node server.js
```

### Frontend
```bash
cd frontend
npm install
npm start                        # Start local dev server
npm test -- --watchAll=false     # Run Jest unit/contract test suite
npm run build                    # Build production bundle
```

---

Built by [Sumedh Gaikwad](https://github.com/SumedhGaikwad03) — [Portfolio](https://sumedh-portfolio-cyan.vercel.app/)
