# CodeArena - Real-Time AI Powered Hackathon Tournament Platform

CodeArena is a real-time tournament platform for solo and duo coding battles with AI-driven judging.

## Tech Stack

- Frontend: Next.js 15 (App Router), React, Tailwind CSS, shadcn/ui patterns, Framer Motion
- Backend: Node.js, Express, Socket.IO
- Database: MongoDB (Mongoose)
- Auth: JWT, bcrypt
- AI: Groq API

## Monorepo Structure

- apps/web - Next.js frontend
- apps/api - Express + Socket.IO backend
- packages/shared - shared types

## Environment Variables

### Backend

Create `apps/api/.env` using the template in `apps/api/.env.example`.

### Frontend

Create `apps/web/.env.local` using the template in `apps/web/.env.local.example`.

## Development

Install dependencies:

```
npm install
```

Run both apps:

```
npm run dev
```

Run apps individually:

```
npm run dev -w apps/web
npm run dev -w apps/api
```

## Deployment

### Frontend (Vercel)

- Set environment variables from `apps/web/.env.local.example`
- Build command: `npm run build -w apps/web`
- Output: Next.js default

### Backend (Render/AWS)

- Set environment variables from `apps/api/.env.example`
- Build command: `npm run build -w apps/api`
- Start command: `npm run start -w apps/api`

## Health Checks

- Basic: `GET /api/health`
- Details: `GET /api/health/details` (includes DB readiness)

## Ops Notes

- Ensure `MONGO_URI`, `JWT_SECRET`, and `GROQ_API_KEY` are set in the API environment.
- For prod, set `NODE_ENV=production` and use HTTPS.

## Notes

- The AI judge service expects Groq API compatibility and returns JSON-only responses.
- Socket.IO namespaces are ready for tournament and match rooms.
