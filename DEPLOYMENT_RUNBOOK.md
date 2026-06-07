# CodeArena Deployment Runbook

Last updated: 2026-05-26

## Overview
This runbook covers production deployment for the web app (Next.js) and API (Express + Socket.IO).

## Prerequisites
- Node.js v18+
- MongoDB connection string
- Groq API key
- Domain + TLS termination for production

## 1) Backend (apps/api)

### 1.1 Environment
Create `apps/api/.env` based on `apps/api/.env.example` with:
- `NODE_ENV=production`
- `PORT=4000` (or platform port)
- `MONGO_URI`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_TIMEOUT_MS`
- `CORS_ORIGIN` (comma-separated domains or `*`)
- `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX`
- `LOG_LEVEL`
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`

### 1.2 Build & Start
```
npm install
npm run build -w apps/api
npm run start -w apps/api
```

### 1.3 Health Check
- `GET /api/health`
- `GET /api/health/details`

### 1.4 Socket.IO
- Ensure load balancer supports WebSocket upgrades.
- Keep sticky sessions enabled if required by the platform.

## 2) Frontend (apps/web)

### 2.1 Environment
Create `apps/web/.env.local` based on `apps/web/.env.local.example` with:
- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_SOCKET_URL`

### 2.2 Build & Start
```
npm install
npm run build -w apps/web
npm run start -w apps/web
```

## 3) Domain & CORS
- `CORS_ORIGIN` must include the frontend domain.
- `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SOCKET_URL` must point to the API domain.

## 4) Post-Deploy Verification
- Signup/login
- Dashboard loads (friends, notifications)
- Tournament list loads
- Match room loads (timer + submission)
- Admin page loads for admin user

## 5) Rollback
- Redeploy previous build artifact and restart services.

## 6) Common Failures
- 401/403 on auth: verify `JWT_SECRET` and token expiry.
- CORS errors: verify `CORS_ORIGIN`.
- Socket connection failures: verify WebSocket support and `NEXT_PUBLIC_SOCKET_URL`.
- AI judge failures: verify `GROQ_API_KEY` and rate limits.
