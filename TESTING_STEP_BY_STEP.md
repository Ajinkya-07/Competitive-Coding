# CodeArena Step-by-Step Testing Guide

Last updated: 2026-06-06

This guide is meant to restart testing from the beginning with the least manual friction possible. It uses the seeded QA data already in the project so you can move through the full flow without pasting API requests in the browser console.

## Test Accounts

Use these accounts for testing:

- Admin
  - Email: `admin@codearena.dev`
  - Password: `Admin!2026#Reset`

- Participant A
  - Email: `qa.alpha@codearena.dev`
  - Password: `Password123!`

- Participant B
  - Email: `qa.beta@codearena.dev`
  - Password: `Password123!`

- Optional extra test users
  - `qa.gamma@codearena.dev` / `Password123!`
  - `qa.delta@codearena.dev` / `Password123!`

If you create a brand-new user during testing, use any password you want and keep it for the rest of the session.

## Start Here

1. Make sure both apps are running.
   - Frontend: `http://localhost:3000`
   - Backend: `http://localhost:4000`
2. Open two browser sessions.
   - Session 1: admin
   - Session 2: participant
3. If the seeded data looks stale, run the API seed script before testing.
   - `npm run seed:test -w apps/api`

## Flow 1: Authentication

### 1.1 Signup a fresh participant
- Go to `/auth/signup`.
- Create a new user account.
- Expected: redirected to `/dashboard` and logged in.

### 1.2 Verify login persistence
- Refresh the page.
- Expected: still logged in.

### 1.3 Logout and re-login
- Click Logout.
- Go to `/auth/login`.
- Log back in with the same account.
- Expected: redirected to `/dashboard`.

## Flow 2: Team Setup

### 2.1 Create a solo team
- Go to `/teams`.
- Create a solo team for the participant account.
- Expected: team appears in the list.

### 2.2 Confirm team membership
- Open `/teams` again.
- Expected: the team is still listed and ready for tournament registration.

## Flow 3: Admin Setup

### 3.1 Log in as admin
- In Session 1, go to `/auth/login`.
- Log in with the admin account.
- Expected: admin dashboard loads.

### 3.2 Create a question
- Open `/admin`.
- In Question Intake, add a new problem.
- Suggested test question:
  - Title: `Merge K Sorted Lists`
  - Description: `You are given an array of k linked-lists lists, each linked-list is sorted in ascending order. Merge all the linked-lists into one sorted linked-list and return it.`
  - Difficulty: `hard`
  - Language tags: `linked-list,merge,heap`
  - Sample input: `[[1,4,5],[1,3,4],[2,6]]`
  - Sample output: `[1,1,2,3,4,4,5,6]`
- Expected: question appears in the question bank.

### 3.3 Create a tournament
- In `/admin`, use the new Tournament Builder.
- Fill:
  - Name: `QA Cup`
  - Mode: `solo`
  - Starts at: optional
- Click Create tournament.
- Expected: tournament appears in the tournament list.

## Flow 4: Tournament Registration

### 4.1 Register the solo team
- Switch to the participant session.
- Go to `/tournaments`.
- Open the `QA Cup` tournament.
- Select the solo team you created earlier.
- Click Register.
- Expected: registration succeeds and the tournament shows the team in the list.

### 4.2 Confirm bracket view
- Open the tournament detail page.
- Expected: the bracket view loads or shows that matches will appear once generated.

## Flow 5: Bracket Generation

### 5.1 Go back to admin
- In Session 1, open `/admin`.
- Find the Bracket Generator.

### 5.2 Generate the bracket
- Select the tournament you created.
- Add the question you created.
- Click Generate bracket.
- Expected: round 1 matches are created.

### 5.3 Open the match without console work
- In the tournament detail page, the match cards should now link directly to the match page.
- Click the match card.
- Expected: match arena opens.

## Flow 6: Match Play

### 6.1 Start the timer as admin
- In Session 1, open the same match page.
- Click Start Timer.
- Expected: match status changes to live and the timer starts.

### 6.2 Submit code as participant
- In Session 2, open the same match page.
- Type a small solution.
- Click Submit.
- Expected: submission appears in Live Submissions.

### 6.3 Evaluate the match
- Return to the admin session.
- If both teams have submitted, use Match Evaluation in `/admin`.
- Enter the match ID from the match page.
- Click Evaluate match.
- Expected: match completes and a result appears on the match page.

## Flow 7: Tournament Completion

### 7.1 Advance the round
- In `/admin`, use Advance Round if the bracket is ready for the next round.
- Enter the tournament and question ID(s).
- Click Advance round.
- Expected: next round appears or the tournament completes.

## Flow 8: Realtime Checks

### 8.1 Verify sockets on dashboard
- Open `/dashboard`.
- Expected: presence and notification updates load without errors.

### 8.2 Verify sockets on match page
- Open a live match page.
- Expected: timer, submission, and result updates appear in real time.

## Flow 9: Anti-Cheat Checks

Use these after a live match starts.

1. Switch tabs.
   - Expected: tab switch warning.
2. Blur the window.
   - Expected: focus warning.
3. Exit fullscreen.
   - Expected: fullscreen violation warning.
4. Copy in the editor.
   - Expected: copy is blocked or logged.
5. Paste external text into the editor.
   - Expected: external paste is blocked or logged.

## Flow 10: Common Login Map

Use this when you need a quick account switch.

- Admin workflow
  - `admin@codearena.dev` / `Admin!2026#Reset`

- Participant workflow
  - `qa.alpha@codearena.dev` / `Password123!`
  - `qa.beta@codearena.dev` / `Password123!`

- Optional backup participants
  - `qa.gamma@codearena.dev` / `Password123!`
  - `qa.delta@codearena.dev` / `Password123!`

## Recommended Testing Order

1. Signup a fresh participant.
2. Create a solo team.
3. Log in as admin.
4. Create a question.
5. Create a tournament.
6. Register the participant team.
7. Generate the bracket.
8. Open the match directly from the bracket.
9. Start the timer as admin.
10. Submit code as participant.
11. Evaluate the match.
12. Advance the round if needed.

## Notes

- The seeded QA accounts already exist in the database when the seed script is run.
- Bracket generation needs at least 2 teams.
- If you want a fresh bracket, use the seeded QA teams or create a second participant team.
- Match pages are now linked from the tournament detail page and the admin match list, so you should not need browser-console API calls for normal testing.
