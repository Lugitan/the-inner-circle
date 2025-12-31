# Fastify Migration Guide

## Current Status

✅ **WebSocket Support:** Fully implemented with Fastify
✅ **Server Framework:** Migrated from Hono to Fastify
🚧 **Routes:** Placeholder implementations (need porting from Hono)

## What's Done

- Fastify server setup with native WebSocket support (@fastify/websocket)
- Session-based authentication for WebSocket connections
- Message broker for broadcasting real-time events
- Health check endpoint
- Error handling and graceful shutdown

## What Needs to be Done

The original Hono routes need to be ported to Fastify. The routes are currently returning 501 Not Implemented.

### Route Migration Pattern

**Hono Pattern:**
```typescript
// Original: apps/server/src/routes/game.ts
import { Hono } from "hono";

export const gameRoutes = new Hono();

gameRoutes.post("/", async (c) => {
  const body = await c.req.json();
  const prisma = c.get("prisma");
  // ... handler logic
  return c.json({ gameCode: "ABC123" });
});
```

**Fastify Pattern:**
```typescript
// New: apps/server/src/routes/game.ts (adapted for Fastify)
import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";

export async function registerGameRoutes(fastify: FastifyInstance) {
  fastify.post("/games", async (request: FastifyRequest, reply: FastifyReply) => {
    const body = request.body;
    const prisma = fastify.prisma;
    // ... handler logic
    return reply.send({ gameCode: "ABC123" });
  });
}
```

### Key Differences

| Hono | Fastify |
|------|---------|
| `c.json()` | `reply.send()` / `reply.code().send()` |
| `c.req.json()` | `request.body` (auto-parsed) or `await request.json()` |
| `c.req.param("id")` | `request.params.id` |
| `c.req.query()` | `request.query` |
| `c.get("prisma")` | `fastify.prisma` (decorated) |
| `c.set()` for state | Fastify decorators or request properties |
| Middleware: `app.use()` | Fastify hooks: `fastify.addHook()` |
| Error: `c.json({}, 404)` | `reply.code(404).send({})` |

### Routes to Migrate

1. **Game Routes** (`apps/server/src/routes/game.ts`)
   - `POST /games` - Create game
   - `GET /games` - List games
   - `GET /games/:id` - Get game
   - `POST /games/join` - Join game
   - `GET /games/:id/players` - Get players
   - `PATCH /games/:id` - Update game status

2. **Round Routes** (`apps/server/src/routes/round.ts`)
   - `POST /games/:gameId/rounds/start`
   - `POST /games/:gameId/rounds/:roundId/open-voting`
   - `POST /games/:gameId/rounds/:roundId/close`

3. **Vote Routes** (`apps/server/src/routes/vote.ts`)
   - `POST /games/:gameId/votes`
   - `GET /games/:gameId/votes/:roundId`

4. **Action Routes** (`apps/server/src/routes/action.ts`)
   - `POST /games/:gameId/actions`
   - `GET /games/:gameId/actions/:roundId`

5. **Challenge Routes** (`apps/server/src/routes/challenge.ts`)
   - `POST /games/:gameId/challenges/start`
   - `POST /games/:gameId/challenges/:attemptId/decide`
   - `GET /games/:gameId/challenges/:roundId`

6. **Counting Routes** (`apps/server/src/routes/counting.ts`)
   - `POST /games/:gameId/counting/count`
   - `POST /games/:gameId/counting/tie-result`

7. **Reentry Routes** (`apps/server/src/routes/reentry.ts`)
   - `POST /games/:gameId/reentry/decide`
   - `POST /games/:gameId/reentry/:roundId/set-chosen`

8. **Endgame Routes** (`apps/server/src/routes/endgame.ts`)
   - `POST /games/:gameId/endgame/split-teams`
   - `POST /games/:gameId/endgame/result`

### Migration Steps

1. **Option A: Gradual Migration**
   - Convert one route file at a time
   - Test each migrated route
   - Replace Hono app with Fastify route registration
   - Update `apps/server/src/index.ts` to register each new route

2. **Option B: Create Adapter**
   - Create a wrapper that converts Hono context to Fastify
   - Less refactoring but potentially more overhead
   - Not recommended for long-term maintenance

3. **Option C: Keep Hono for Routes (Not Recommended)**
   - Use Fastify only for WebSocket
   - Would require mounting Hono apps as Fastify plugins
   - Complex and couples two frameworks

**Recommended: Option A - Gradual Migration**

### Example: Migrating Game Routes

**Before (Hono):**
```typescript
// apps/server/src/routes/game.ts
import { Hono } from "hono";
import { GameRepository } from "@repo/db";
import { generateGameCode } from "../services/session";

export const gameRoutes = new Hono();

gameRoutes.post("/", async (c) => {
  const prisma = c.get("prisma");
  const gameRepo = new GameRepository(prisma);

  const gameCode = generateGameCode();
  const game = await gameRepo.create({ gameCode });

  return c.json({ gameCode: game.gameCode, gameId: game.id });
});
```

**After (Fastify):**
```typescript
// apps/server/src/routes/game.ts
import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { GameRepository } from "@repo/db";
import { generateGameCode } from "../services/session";

export async function registerGameRoutes(fastify: FastifyInstance) {
  fastify.post("/games", async (request: FastifyRequest, reply: FastifyReply) => {
    const gameRepo = new GameRepository(fastify.prisma);

    const gameCode = generateGameCode();
    const game = await gameRepo.create({ gameCode });

    return reply.send({ gameCode: game.gameCode, gameId: game.id });
  });
}
```

**Update index.ts:**
```typescript
// apps/server/src/index.ts
import { registerGameRoutes } from "./routes/game";

// ... other setup ...

await registerGameRoutes(fastify);
// ... register other routes ...
```

### Session and Guards in Fastify

**Session Extraction:**
```typescript
import { extractSessionFromCookie } from "./services/session";

fastify.addHook("preHandler", async (request, reply) => {
  const cookieHeader = request.headers.cookie || "";
  const session = extractSessionFromCookie(cookieHeader);
  request.session = session;
});
```

**Using Session in Routes:**
```typescript
fastify.post("/games/:gameId/votes", async (request, reply) => {
  const session = request.session;
  if (!session) {
    return reply.code(401).send({ error: "Unauthorized" });
  }
  // ... route logic ...
});
```

**Rate Limiting in Fastify:**
```typescript
import { createVoteRateLimitMiddleware } from "./middleware/rate-limit";

fastify.addHook("preHandler", async (request, reply) => {
  if (request.url.includes("/votes")) {
    const ip = request.ip;
    const playerId = request.session?.playerId;

    if (!isAllowed(`${ip}:${playerId}`)) {
      return reply.code(429).send({
        error: {
          code: "RATE_LIMITED",
          message: "Too many requests"
        }
      });
    }
  }
});
```

### Testing Routes

```bash
# Start the server
pnpm run dev

# Test health check
curl http://localhost:3001/health

# Test WebSocket (once implemented)
wscat -c ws://localhost:3001/ws/GAME_ID

# Test a POST route (once migrated)
curl -X POST http://localhost:3001/games \
  -H "Content-Type: application/json" \
  -d '{}'
```

### Resources

- [Fastify Documentation](https://www.fastify.io/docs/latest/)
- [Fastify Plugins](https://www.fastify.io/docs/latest/Plugins/)
- [Fastify Decorators](https://www.fastify.io/docs/latest/Decorators/)
- [Fastify Hooks](https://www.fastify.io/docs/latest/Hooks/)

### Next Steps

1. Start by migrating game routes (simplest)
2. Then migrate vote routes (includes rate limiting)
3. Then migrate challenge routes (includes moderator guard)
4. Finally migrate complex routes (counting, reentry, endgame)

Each migrated route should be tested before moving to the next.
