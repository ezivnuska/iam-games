## iameric.me/games

A real-time multiplayer games platform, reverse-proxied at **iameric.me/games**. Part of a monorepo with [iam-next-mongo](../iam-next-mongo), which owns the shared packages and main domain.

### Games

- **Poker** — multiplayer Texas Hold'em with guest support
- **Tiles** — single-player sliding puzzle with leaderboard
- **Tic-Tac-Toe** — two-player vs AI

### Tech Stack

- **Next.js 16** (App Router, `basePath: '/games'`)
- **React 19**
- **Socket.IO** for real-time multiplayer
- **MongoDB** with Mongoose ODM (via `@iam/db`)
- **Tailwind CSS v4**
- **TypeScript**
- **Custom Node.js server** — Next.js + Socket.IO in one process on port 3002

---

## Monorepo Packages

Shared packages are owned by iam-next-mongo and symlinked here:

| Package | Symlink target | Purpose |
|---------|---------------|---------|
| `@iam/ui` | `../iam-next-mongo/packages/ui` | Shared React components and hooks |
| `@iam/db` | `../iam-next-mongo/packages/db` | Mongoose models and DB connection |
| `@iam/shared-types` | `../iam-next-mongo/packages/shared-types` | Wire-format TypeScript types, rate limiter |

The build uses `--webpack` because Turbopack cannot resolve symlinks that point outside the project root.

---

## Architecture

### basePath

This app is built with `basePath: '/games'`. All routes, API calls, and static assets are served under `/games`. The `next build` output is designed to run behind nginx's `location /games` proxy block, which forwards requests from `iameric.me/games` to port 3002 without stripping the path prefix.

Client-side `fetch` calls must always use the full `/games/api/...` prefix — Next.js does not auto-prepend `basePath` to `fetch`.

### Auth

Authentication is shared with iam-next-mongo via a NextAuth JWE cookie scoped to `.iameric.me`. Signing in from `/games` issues a cookie that works on the main domain too, and vice versa. The sign-in flow opens an in-place modal rather than redirecting to `/signin`.

### Request routing (`server.ts`)

```
Incoming request
  ├── /games/api/socket/io  → Socket.IO server    ← WebSocket clients
  └── everything else       → Next.js             ← web browser
```

---

## Custom Server

`server.ts` runs Next.js and Socket.IO on the same port (3002).

```bash
# Development
npm run dev

# Production
npm run build && npm start

# Next.js dev server only (no Socket.IO)
npm run next:dev
```

---

## Configuration

Copy `.env.local.example` to `.env.local` and fill in each variable:

```bash
cp .env.local.example .env.local
```

Key variables:

| Variable | Description |
|----------|-------------|
| `MONGO_URI` | MongoDB connection string |
| `AUTH_SECRET` | Same value as iam-next-mongo's `AUTH_SECRET` — required to read/issue the shared NextAuth cookie |
| `NEXT_PUBLIC_APP_URL` | Full public URL of iam-next-mongo (e.g. `https://iameric.me`) |

`AUTH_SECRET` must match between both apps for cookie sharing to work.

---

## Deployment

Runs on port 3002 via PM2, behind nginx on the same server as iam-next-mongo.

```bash
# Start with PM2
pm2 start ecosystem.config.js --env production

# Or use the deploy script from iam-next-mongo root
./deploy.sh
```

### Nginx proxy

The nginx config for `iameric.me` includes:

```nginx
location /games {
    proxy_pass http://localhost:3002;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_read_timeout 86400;
}
```

`games.iameric.me` redirects to `iameric.me/games` with a 301.
