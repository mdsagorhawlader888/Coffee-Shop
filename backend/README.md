# Aether Coffee — Backend API (Node.js + MySQL 8.x)

## Quick Start (Local MySQL / XAMPP / Cloud MySQL)

1. Install dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your MySQL credentials & strong `ADMIN_PASSWORD`:
   ```bash
   cp .env.example .env
   ```
   *(For free cloud MySQL like Aiven or TiDB Cloud Serverless, set `DB_SSL=true`.)*
3. Initialize the MySQL database, seed 12 menu items, and create the initial Admin user:
   ```bash
   npm run db:init
   ```
4. Start the API server:
   ```bash
   npm start
   ```
   Default URL: `http://127.0.0.1:3001`

## Verification

- Run isolated smoke tests (no live MySQL required):
  ```bash
  npm run test:api
  ```
- Health check: `GET /api/health` → `{ "status": "ok", "db": "connected" }`

## Production Deployment

Cloudflare Pages hosts `frontend/` statically, while this Node.js API can be deployed to **Render**, **Railway**, **Fly.io**, or a VPS connected to your MySQL 8.x database. Then set `window.AETHER_API_BASE` inside `frontend/config.js` to your live API URL.
