# CodeArena Testing Guide

Last updated: 2026-05-26

## Prerequisites
- Node.js v18+
- MongoDB Atlas connection (configured in `apps/api/.env`)
- `npm install` at root
- Start both apps: `npm run dev` from root

---

## 1. Authentication

| Step | Action | Expected Result | Pass/Fail |
|------|--------|----------------|-----------|
| 1.1 | Go to `http://localhost:3000/auth/signup` | Signup form loads | |
| 1.2 | Fill username/email/password and submit | Redirected to dashboard, JWT stored in localStorage | |
| 1.3 | Refresh page | User remains logged in (localStorage persistence) | |
| 1.4 | Go to `http://localhost:3000/auth/login` | Login form loads | |
| 1.5 | Login with created credentials | Redirected to dashboard with user data | |
| 1.6 | Click logout in nav | Token cleared, redirected to landing | |
| 1.7 | Access `/dashboard` while logged out | Redirect to login page | |

---

## 2. Contest/Match Flow

| Step | Action | Expected Result | Pass/Fail |
|------|--------|----------------|-----------|
| 2.1 | Login as admin (`admin@codearena.dev`) | Admin nav items visible | |
| 2.2 | Go to `/admin`, create a question | Question appears in list | |
| 2.3 | Create two teams via API or `/teams` | Teams created with members | |
| 2.4 | Create tournament, register teams | Tournament with registered teams | |
| 2.5 | Generate bracket | Matches created for round 1 | |
| 2.6 | Open match page (`/match/{matchId}`) | Match arena loads with problem, editor | |
| 2.7 | Click "Start Timer" (admin only) | Timer starts counting down, status → "live" | |
| 2.8 | Write code and click "Submit" | Submission queued, appears in Live Submissions | |
| 2.9 | Admin triggers evaluation via API | AI judge evaluates, result appears | |

---

## 3. Anti-Cheat System

### 3.1 Tab Switch Detection
| Step | Action | Expected Result | Pass/Fail |
|------|--------|----------------|-----------|
| 3.1.1 | Start a live match, open editor | Editor loads in match room | |
| 3.1.2 | Switch to another browser tab | Warning: "Tab switch detected" appears | |
| 3.1.3 | Check violation log panel | Violation count increments | |

### 3.2 Window Blur Detection
| Step | Action | Expected Result | Pass/Fail |
|------|--------|----------------|-----------|
| 3.2.1 | Click outside the browser window | Warning: "Window lost focus" appears | |
| 3.2.2 | Return to browser | Violation logged, count increments | |

### 3.3 Fullscreen Enforcement
| Step | Action | Expected Result | Pass/Fail |
|------|--------|----------------|-----------|
| 3.3.1 | Match goes live | Fullscreen request prompt appears | |
| 3.3.2 | Click "Enter Fullscreen" | Browser enters fullscreen | |
| 3.3.3 | Press Escape to exit fullscreen | Violation: "Exited fullscreen during match" | |
| 3.3.4 | Fullscreen prompt reappears | User can re-enter fullscreen | |

### 3.4 Copy Prevention
| Step | Action | Expected Result | Pass/Fail |
|------|--------|----------------|-----------|
| 3.4.1 | Select code in editor, press Ctrl+C | Copy blocked, violation logged | |

### 3.5 External Paste Restriction
| Step | Action | Expected Result | Pass/Fail |
|------|--------|----------------|-----------|
| 3.5.1 | Copy text from external source, paste in editor | Paste blocked, violation logged | |
| 3.5.2 | Copy-paste within editor (internal) | Paste allowed (no violation) | |

### 3.6 Right-Click Disable
| Step | Action | Expected Result | Pass/Fail |
|------|--------|----------------|-----------|
| 3.6.1 | Right-click inside editor area | Context menu blocked, violation logged | |

### 3.7 Multiple Tab Detection
| Step | Action | Expected Result | Pass/Fail |
|------|--------|----------------|-----------|
| 3.7.1 | Open same match URL in second tab | Warning: "Multiple tabs detected" in first tab | |

### 3.8 Warning Threshold & Auto-Submit
| Step | Action | Expected Result | Pass/Fail |
|------|--------|----------------|-----------|
| 3.8.1 | Accumulate 3 violations | Yellow warning banner appears | |
| 3.8.2 | Accumulate 5 violations | Code auto-submitted, warning updated | |

---

## 4. Session Persistence (Refresh Recovery)

| Step | Action | Expected Result | Pass/Fail |
|------|--------|----------------|-----------|
| 4.1 | During live match, write code in editor | Code visible in editor | |
| 4.2 | Press F5 or Ctrl+R to refresh | Page reloads | |
| 4.3 | Check editor content | Code restored, "Session restored" message in console | |
| 4.4 | Verify language selector | Language restored to previous selection | |

---

## 5. Editor Stability

| Step | Action | Expected Result | Pass/Fail |
|------|--------|----------------|-----------|
| 5.1 | Load match page | Monaco editor loads without errors | |
| 5.2 | Switch languages (JS → Python → C++) | Editor updates with default code for each language | |
| 5.3 | Type 100+ lines of code | Editor performs smoothly, no lag | |
| 5.4 | Click "Run" | Mock output appears after ~800ms | |

---

## 6. Database Operations

| Step | Action | Expected Result | Pass/Fail |
|------|--------|----------------|-----------|
| 6.1 | Check API health: `GET /api/health/details` | Returns `{ status: "ok", db: "up" }` | |
| 6.2 | Create user via signup | User document in MongoDB | |
| 6.3 | Create tournament via admin | Tournament document created | |
| 6.4 | Submit code in match | Submission document created | |
| 6.5 | Log violation | Violation document created/updated | |

---

## 7. Realtime (Socket.IO)

| Step | Action | Expected Result | Pass/Fail |
|------|--------|----------------|-----------|
| 7.1 | Login and open dashboard | Socket connects, presence:join emitted | |
| 7.2 | Open match page | Socket joins match room | |
| 7.3 | Start match (admin) | All clients receive match:started event | |
| 7.4 | Submit code | All clients receive match:submission event | |
| 7.5 | Friend comes online | presence:update event received | |

---

## 8. GROQ AI Judge

| Step | Action | Expected Result | Pass/Fail |
|------|--------|----------------|-----------|
| 8.1 | Both teams submit code | Submissions stored in DB | |
| 8.2 | Admin evaluates match: `POST /api/matches/:id/evaluate` | AI judge returns winner, scores, report | |
| 8.3 | Check match status | Status → "completed", result stored | |
| 8.4 | View result on match page | Winner name, scores, report displayed | |

---

## 9. Admin Functionality

| Step | Action | Expected Result | Pass/Fail |
|------|--------|----------------|-----------|
| 9.1 | Login as admin, go to `/admin` | Admin dashboard loads | |
| 9.2 | List users | User table with ban toggle | |
| 9.3 | Ban a user | User marked as banned, can't login | |
| 9.4 | Create question | Question added to bank | |
| 9.5 | View match violations (via API) | `GET /api/anticheat/matches/:id/violations` returns violation list | |

---

## 10. Common Failure Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| API server down | Frontend shows "Request failed" errors gracefully |
| Invalid JWT token | 401 response, user redirected to login |
| Banned user tries to login | 403 "Account is banned" |
| Submit on completed match | 400 "Match is not live" |
| Submit without team membership | 403 "Not allowed to submit" |
| Groq API rate limited | Fallback tie result returned |
| Session storage full | Anti-cheat session save fails silently |
| BroadcastChannel unsupported | Multi-tab detection skipped |

---

## 11. End-to-End QA Script (Auth -> Team -> Tournament -> Match)

| Step | Action | Expected Result | Pass/Fail |
|------|--------|----------------|-----------|
| 11.1 | Signup a fresh user | Account created, redirect to dashboard |
| 11.2 | Create a solo team on `/teams` | Team created and listed |
| 11.3 | Login as admin in another session | Admin dashboard loads |
| 11.4 | Create a question in `/admin` | Question appears in question bank |
| 11.5 | Create a tournament in `/admin` | Tournament appears in list |
| 11.6 | Register the solo team on `/tournaments` | Tournament shows team count increment |
| 11.7 | Generate bracket (admin) | Round 1 matches created |
| 11.8 | Open match page from bracket | Match loads with timer + editor |
| 11.9 | Start timer (admin) | Timer ticks, match status live |
| 11.10 | Submit code from participant | Submission stored, live submissions updated |
| 11.11 | Evaluate match (admin) | Winner/result visible on match page |
| 11.12 | Verify tournament advance (admin) | Next round created or tournament completed |
