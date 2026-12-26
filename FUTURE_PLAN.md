# Atrio — Future Roadmap & Technical Plan

This document captures the prioritized engineering roadmap for **Atrio**:
1. **Immediate Audit & Security Fixes** (prerequisites for safe multiplayer and data integrity).
2. **Pokémon-Style 2D Virtual Room ("Atrio World")** (tilemap, multiplayer sprites, interactive boards).
3. **NPCs & Retro Audio Engine** (ambient life, interactive room guide, BGM + Web Audio SFX).
4. **High-Impact "Wow Factor" Additions** (features that make the app memorable without increasing hosting cost).

---

## Phase 0: Critical Audit & Security Hardening (Do First)

Before adding multiplayer avatars or new features, resolve the critical defects found in the codebase audit:

- [ ] **Rotate & Secure Secrets (`backend/.env`, `backend/.gitignore`)**
  - [ ] *(Manual Ops)* Rotate MongoDB Atlas credentials and `JWT_SECRET` in Atlas/Render dashboards.
  - [x] Remove the trailing space in `backend/.gitignore` so `.env` is never tracked.
- [x] **Fix Fatal Cascade Delete Bug (`backend/src/models/room.ts`)**
  - Updated `RoomSchema.pre("findOneAndDelete")` to delete by `{ room: room._id }`, preventing orphaned `Note` and `Task` documents.
- [x] **Fix Broken Room Leave & Null Check (`backend/src/routes/rooms.ts`)**
  - Uses `assertRoomMember` to validate `roomId`, room existence, and membership via string-normalized IDs.
- [x] **Propagate `userId` on Login (`backend/src/routes/auth.ts`, `frontend/src/pages/Login.tsx`)**
  - Returns `userId` from `POST /api/auth/login` and persists session via `setAuthSession(res.data)`.
- [x] **Authorize Socket Editing Events & Clean Up Channels (`backend/src/socket.ts`)**
  - Verifies `socket.data.roomId` and `socket.rooms.has(roomKey)` on `note_editing_start` / `note_editing_stop`, validates handshake `passwordChangedAt`, and cleans up `socket.leave(roomKey)` + `editingNotes` on disconnect/leave.
- [x] **Add Missing Database Indexes & Route Code Splitting**
  - Added indexes on `Room.members`, `Room.createdBy`, `Note.room`, and `Note.user`.
  - Added `React.lazy` + `Suspense` in `frontend/src/App.tsx`.

---

## Phase 1: Pokémon-Style 2D Virtual Room ("Atrio World")

A top-down 2D pixel-art RPG room rendered on HTML5 `<canvas>` inside `frontend/src/features/world/`, keeping all existing React modals (`NoteEditorModal`, `TaskSidebar`, `InviteModal`) as 2D HUD overlays.

### Architecture & Mapping
- **Tile Grid & Collision:**
  - Each room renders a 2D tilemap (e.g., `20x15` tiles at `32x32` px) with a collision layer (`0` = walkable, `1` = wall/furniture, `2` = interactive trigger).
  - Use **open-license / CC0 pixel-art RPG assets** (e.g., *Modern Interiors* / Kenney.nl / itch.io) to achieve the classic GBA Pokémon aesthetic safely without copyrighted sprites.
- **Interactive World Objects:**
  - **Corkboard / Notice Board:** Walk up + press `E` (or click) → opens `NotesBoard` / `NoteEditorModal`.
  - **Study Desk / Quest Terminal:** Walk up + press `E` (or click) → toggles `TaskSidebar` styled as a retro RPG menu.
  - **Door / Exit Mat:** Walk onto it → prompts `LeaveRoomModal` or returns to `/rooms`.
- **Hybrid Productivity Toggle:**
  - Add a **World View ↔ Classic Board View** toggle in `RoomHeader.jsx` so users can switch instantly between walking around and pure productivity mode.
- **Mobile / PWA Support:**
  - Add **tap-to-walk** (simple grid BFS pathfinding) or an optional on-screen D-pad, plus automatic focus-pausing whenever an `<input>` or `<textarea>` is active so typing `"w"` in a note never moves the character.

### Multiplayer Position Sync (`backend/socket.js`)
- Store player positions **in memory only** (`Map<roomId, Map<userId, { x, y, dir }>>`), cleaned up on `leave_room` / `disconnect`.
- **Events:**
  - `player_move` (`{ roomId, x, y, dir }`) — client throttled to ~100ms, server verifies room membership and broadcasts `player_moved` to `roomId`.
  - `room_players_state` — emitted to a client upon `join_room` so they immediately see everyone already in the room.
- Render smooth pixel-walk interpolation on the client and show `username` tags + live `"✎ Editing..."` speech bubbles (wired to `editingUsers`) above active sprites.

---

## Phase 2: NPCs & Retro Audio Engine

### 1. Client-Side NPCs (Zero Backend Load)
- **Room Guide / Librarian NPC:**
  - Stands near the room entrance. Interacting opens a retro RPG dialogue box reading live room state:
    - *"Welcome to **[Room Name]**! There are **X tasks** remaining and **Y notes** pinned on the board."*
    - Includes quick-action buttons inside the dialogue (*"Open Tasks"*, *"New Note"*, *"Invite Friend"*).
- **Ambient Mascot / Pet NPC:**
  - A small pixel cat/companion that patrols walkable floor tiles with idle/sleep animations, making solo rooms feel cozy and alive.

### 2. Startup Music & Retro SFX (`useSound` hook)
- **Browser Autoplay Handling:**
  - Browsers block unmuted audio before user interaction. Start the cozy lo-fi/chiptune BGM loop on the **first user gesture** (e.g., clicking a room card or first keypress in `RoomView`).
- **Controls & Persistence:**
  - Add a `🔊 / 🔇` mute toggle in `RoomHeader.jsx` persisted in `localStorage`, defaulting to a subtle volume (`0.15–0.20`).
- **Zero-KB Retro SFX (Web Audio API):**
  - Synthesize crisp 8-bit UI blips (`AudioContext` oscillators) for:
    - Opening/closing RPG dialogue & modals.
    - Checking off a task in `TaskSidebar.jsx`.
    - Pinning a new note.

---

## Phase 3: "Wow Factor" Features

High-impact additions that make Atrio stand out as a portfolio/product experience without adding expensive infrastructure:

1. **Quick Pixel Emotes (`1`–`4` Hotkeys)**
   - Pressing `1`–`4` pops an animated pixel emote bubble above your character (`💡`, `❤️`, `☕`, `🎉`) broadcast via Socket.io (`player_emote`), letting teammates react silently while working.
2. **"Quest Complete!" Victory Banner & Jingle**
   - When all tasks in `TaskSidebar.jsx` reach `100%` completion, trigger a short 8-bit fanfare and a retro RPG `"ROOM QUEST COMPLETE!"` toast for everyone in the room.
3. **Dynamic Day / Evening / Night Lighting**
   - Automatically tint the 2D canvas based on local time (warm morning sun, bright afternoon, cozy lamp-lit evening with glowing windows at night) — 100% client-side.
4. **Selectable Room Map Themes**
   - Allow room creators to choose an interior theme (*Cozy Library*, *Retro Lab*, *Pixel Café*, *Rooftop Garden*) by swapping the tilemap layout and tileset palette.
5. **Trainer Avatar Selection**
   - Add an `avatarId` field to `User_Model.js` so users can pick from 4–6 pixel-art character sprites (stored on their profile and shown in every room).
6. **Shared Focus / Pomodoro Campfire**
   - A cozy campfire or study table in the room with a synced room Pomodoro timer (25m focus / 5m break) and optional ambient rain/fireplace audio.
7. **Interactive Note Previews on the Board**
   - Walking near the corkboard highlights nearby pinned notes and shows a mini pixel preview card before you even open the full note.

---

## Phase 4: External Extensions & In-App Utility Plugins

Extensions that connect Atrio to daily workflows without altering the core REST + Socket.io architecture:

1. **Telegram Capture Bot (`POST /api/webhooks/telegram`) — Zero-Hassle Mobile Capture**
   - Created via `@BotFather` in ~2 minutes (no Meta business verification, no dedicated phone number, \$0 forever).
   - **1-Click Account Linking:** Users click *"Connect Telegram"* in Atrio to open `https://t.me/<AtrioBot>?start=<oneTimeCode>`, automatically saving their `telegramChatId` on `User_Model.js`.
   - **Live Room Sync:** Texting `/note ...`, `/task ...`, or `/list` persists to MongoDB and broadcasts live via Socket.io (`note_created` / `task_created`) into their active room.
2. **Chrome / Browser Extension ("Web Clipper for Atrio")**
   - Manifest V3 extension with context-menu ("Pin selection to Atrio Room") and popup quick-add, authenticating via the user's JWT against `/api/notes/add` and `/api/rooms/:roomId/tasks`.
3. **PWA "Share to Atrio" (`share_target` in `manifest.json`)**
   - Registers the installed Atrio PWA in the mobile OS Share Sheet so users can share highlighted text or links from any app straight into a room with zero external bot APIs.
4. **In-App Room Plugins (Powered via Room Menu / Guide NPC)**
   - **AI Room Summarizer (Gemini API):** Summarize all notes in a room into a clean digest and auto-generate action items in `TaskSidebar`.
   - **Markdown / PDF Export:** One-click export of room notes and tasks as `.md` study notes or meeting minutes.
   - **Incoming Webhook Feed:** Allow dev rooms to pin GitHub commit/PR alerts as live notes.

---

## Phase 5: Live Proximity Voice Chat

Spatial voice communication built on top of the 2D tilemap coordinates:

1. **WebRTC Voice Transport**
   - **Option A (Small Rooms / \$0):** Peer-to-Peer WebRTC mesh using `backend/socket.js` for signaling (`webrtc_offer`, `webrtc_answer`, `webrtc_ice_candidate`) with a free TURN fallback (e.g., Metered/Cloudflare TURN) for strict NATs.
   - **Option B (Production / 5–25+ Users):** Managed WebRTC SFU (**LiveKit Cloud** or **Daily.co** free tier) with short-lived room tokens issued by Express after verifying `Room.members`.
2. **Proximity Audio Attenuation (Gather.town Style)**
   - Compute Euclidean tile distance between the local player and remote players in `features/world/`.
   - Dynamically scale each peer's Web Audio `GainNode` / `<audio>` volume: full volume (`1.0`) within 3–4 tiles, smoothly fading to `0.0` beyond 6–7 tiles.
   - Add a **Push-to-Talk / Mic Mute** toggle and speaking indicator ring around active trainer sprites.
3. **Async Voice-to-Note (Telegram / Mic Integration)**
   - Optional voice memo capture (via in-app mic or Telegram voice message webhook) transcribed into a text Note on the room board.

---

## Phase 6: Productivity & Architecture Utilities

### User-Facing Productivity Utilities
- [ ] **Command Palette (`Ctrl+K` / `Cmd+K`):** Quick launcher to switch rooms, create a note/task, toggle *World View ↔ Classic View*, or mute audio from the keyboard.
- [ ] **Markdown & Color-Coded Sticky Notes:** Upgrade `NoteCard.jsx` to render Markdown (headings, checklists, code blocks) with note color tags and search/filter.
- [ ] **1-Click Room Invite Links (`/join/:code`):** Shareable invite URLs as a faster alternative to email-only invites in `InviteModal.jsx`.
- [ ] **Offline PWA Mutation Queue:** Leverage `sw.js` to queue offline note/task creations and sync automatically when reconnected.

### Codebase & Architecture Utilities
- [ ] **`frontend/src/utils/storage.js`:** Centralize `localStorage` access (`token`, `username`, `userId`, `audioMuted`, `atrio_beta_seen`).
- [ ] **Toast / Error Notification Utility:** Surface network failures and optimistic rollbacks from `useNotes` / `useRoom` instead of swallowing them in `console.error`.
- [ ] **`backend/utils/verifyRoomMember.js`:** Extract repeated `Room.findOne({ _id: roomId, members: userId })` authorization checks across `notes.js`, `tasks.js`, `rooms.js`, and `socket.js`.
- [ ] **Pure Testable World Utilities (`pathfinding.js` & `sound.js`):** Grid BFS pathfinding (for mobile tap-to-walk) and Web Audio 8-bit SFX synthesis structured as pure functions with Jest unit tests alongside `layout.test.js` and `presence.test.js`.

---

## Hosting & Cost Summary
- **Frontend (Vercel):** \$0 extra — HTML5 `<canvas>`, sprite sheets, and Web Audio API run 100% in the browser.
- **Backend (Render):** Works on your existing Node.js + Socket.io server for small/medium rooms (5–20 concurrent users per room). Only upgrade to Redis (`@socket.io/redis-adapter`) if you scale across multiple backend instances.
- **Voice Chat:** \$0 for P2P WebRTC signaling (with free-tier TURN) or LiveKit/Daily free tier for managed SFU rooms.
