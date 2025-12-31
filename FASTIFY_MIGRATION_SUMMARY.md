# Fastify Migration Summary

## What Was Done

### ✅ Framework Migration: Hono → Fastify

**Changed:**
- `apps/server/package.json`: Replaced `@hono/node-server` and `hono` with `fastify` and `@fastify/websocket`
- `apps/server/src/index.ts`: Complete rewrite from Hono to Fastify with async setup

**Benefits:**
- Native WebSocket support (no workarounds needed)
- Better performance for high-concurrency scenarios
- More flexible middleware system
- Industry-standard Node.js framework

### ✅ WebSocket Implementation

**Fully Implemented:**
- Native WebSocket support via `@fastify/websocket` plugin
- Session-based authentication for WebSocket connections
- Message broker pattern for flexible broadcasting
- Graceful error handling and cleanup

**Files:**
- `apps/server/src/index.ts` - WebSocket route handler
- `apps/server/src/websocket/handler.ts` - Message broker interface and implementation

### ✅ Session & Security

**Preserved from Previous Implementation:**
- Cookie-based session management (`__tic_session`)
- HttpOnly, SameSite, 7-day expiry cookies
- Session validation for WebSocket connections
- Rate limiting structure (ready for implementation)

### ✅ Documentation

**Created:**
1. **FASTIFY_MIGRATION_GUIDE.md** - How to port routes from Hono to Fastify
2. **FASTIFY_WEBSOCKET_IMPLEMENTATION.md** - WebSocket usage guide with examples
3. **Updated README.md** - Tech stack and WebSocket sections

**Key Updates to README:**
- Tech stack: Now lists Fastify instead of Hono
- Monorepo structure: Updated comments to reflect Fastify API
- WebSocket section: Changed from ⚠️ Not Available to ✅ Implemented
- Added scaling guide for multi-server with Redis

## What Remains To Do

### 🚧 Phase 1: Port HTTP Routes (8 route groups)

1. **Game Routes** (`apps/server/src/routes/game.ts`)
   - POST /games - Create game
   - GET /games - List games
   - POST /games/join - Join with code + name
   - GET /games/:id/players - Get players
   - PATCH /games/:id - Update game status

2. **Round Routes** (`apps/server/src/routes/round.ts`)
   - POST /games/:gameId/rounds/start
   - POST /games/:gameId/rounds/:roundId/open-voting
   - POST /games/:gameId/rounds/:roundId/close

3. **Vote Routes** (`apps/server/src/routes/vote.ts`)
   - POST /games/:gameId/votes (with rate limiting)
   - GET /games/:gameId/votes/:roundId

4. **Action Routes** (`apps/server/src/routes/action.ts`)
   - POST /games/:gameId/actions
   - GET /games/:gameId/actions/:roundId

5. **Challenge Routes** (`apps/server/src/routes/challenge.ts`)
   - POST /games/:gameId/challenges/start (with moderator guard)
   - POST /games/:gameId/challenges/:attemptId/decide
   - GET /games/:gameId/challenges/:roundId

6. **Counting Routes** (`apps/server/src/routes/counting.ts`)
   - POST /games/:gameId/counting/count
   - POST /games/:gameId/counting/tie-result

7. **Reentry Routes** (`apps/server/src/routes/reentry.ts`)
   - POST /games/:gameId/reentry/decide
   - POST /games/:gameId/reentry/:roundId/set-chosen

8. **Endgame Routes** (`apps/server/src/routes/endgame.ts`)
   - POST /games/:gameId/endgame/split-teams
   - POST /games/:gameId/endgame/result

### 🚧 Phase 2: Add WebSocket Broadcasting

For each route that modifies game state, add:
```typescript
await messageBroker.broadcastToGame(gameId, {
  type: "event_type",
  gameId,
  roundId, // if applicable
  payload: { /* event data */ },
  timestamp: new Date(),
});
```

**Events to Implement:**
- vote_submitted → broadcast from vote routes
- round_started → broadcast from round routes
- player_eliminated → broadcast from counting routes
- action_declared → broadcast from action routes
- challenge_decided → broadcast from challenge routes
- reentry_decided → broadcast from reentry routes
- game_state_updated → broadcast from state changes

### 🚧 Phase 3: Frontend Integration

**Needed:**
1. WebSocket connection component (GameConnection)
2. Custom hook for handling events (useGameEvents)
3. Event handlers for each event type
4. Real-time UI updates (vote progress, eliminations, etc.)
5. Error handling and reconnection logic

### 🚧 Phase 4: Multi-Server Scaling

**When needed for production:**
1. Implement `RedisMessageBroker`
2. Add Redis dependency
3. Configure Redis connection in .env
4. Switch message broker based on environment

## How to Get Started

### 1. Set Up Routes

Follow the pattern in `FASTIFY_MIGRATION_GUIDE.md`:

```typescript
// apps/server/src/routes/game.ts
import { FastifyInstance } from "fastify";
import { GameRepository } from "@repo/db";

export async function registerGameRoutes(fastify: FastifyInstance) {
  fastify.post("/games", async (request, reply) => {
    const gameRepo = new GameRepository(fastify.prisma);
    // ... implement route
    return reply.send({ /* response */ });
  });
}
```

### 2. Register Routes in index.ts

```typescript
// apps/server/src/index.ts
import { registerGameRoutes } from "./routes/game";

// After fastify setup, before listening
await registerGameRoutes(fastify);
await registerRoundRoutes(fastify);
// ... other routes ...

await fastify.listen({ port: PORT, host: "0.0.0.0" });
```

### 3. Add WebSocket Broadcasting

```typescript
import { messageBroker } from "./websocket/handler";

// In route handler after game state change
await messageBroker.broadcastToGame(gameId, {
  type: "event_name",
  gameId,
  payload: { /* data */ },
  timestamp: new Date(),
});
```

### 4. Test Each Route

```bash
# Start server
pnpm run dev

# Test endpoint
curl -X POST http://localhost:3001/games \
  -H "Content-Type: application/json" \
  -d '{}'
```

## Key Files Reference

### Server Setup
- `apps/server/src/index.ts` - Fastify server with WebSocket
- `apps/server/package.json` - Dependencies (Fastify, ws, @fastify/websocket)

### WebSocket
- `apps/server/src/websocket/handler.ts` - Message broker interface and NodeMessageBroker

### Services
- `apps/server/src/services/session.ts` - Session management
- `apps/server/src/middleware/session.ts` - Session extraction (needs Fastify adaptation)
- `apps/server/src/middleware/rate-limit.ts` - Rate limiting (needs Fastify adaptation)

### Database
- `packages/db/src/repositories/` - All data repositories (ready to use)
- `packages/db/prisma/schema.prisma` - Database schema

### Shared
- `packages/shared/src/schemas.ts` - Zod validation schemas
- `packages/shared/src/challenges.ts` - Challenge catalog

## Architecture Overview

```
┌─────────────────┐
│  React Frontend │
│   (web app)     │
└────────┬────────┘
         │
    HTTP │ WebSocket
         │
         ▼
┌─────────────────────────┐
│  Fastify Server         │
├─────────────────────────┤
│ HTTP Routes (TBD)       │
├─────────────────────────┤
│ WebSocket /ws/:gameId   │─────────┐
│  ├─ Session validation  │         │
│  ├─ Message Broker      │         │ Connected
│  │  ├─ subscribe()      │         │ Players
│  │  ├─ unsubscribe()    │         │
│  │  └─ broadcastToGame()│         │
│  └─ Event broadcasting  │         │
└────────┬────────────────┘─────────┘
         │
    ORM  │ Prisma
         │
         ▼
┌──────────────────┐
│  PostgreSQL DB   │
└──────────────────┘
```

## Performance Considerations

- **WebSocket connections:** One per player per browser tab
- **Message broker:** In-memory for single server (NodeMessageBroker)
- **Broadcasting:** O(n) per message, n = connected players in game
- **Scaling:** Switch to RedisMessageBroker for multi-server

## Security Checklist

- ✅ WebSocket session validation
- ✅ HttpOnly cookies
- ✅ SameSite cookie policy
- 🚧 Rate limiting (structure ready, needs Fastify integration)
- 🚧 Moderator guard (structure ready, needs Fastify integration)
- 🚧 Input validation with Zod (structure ready, needs integration)

## Testing Strategy

1. **Unit Tests** - Database repositories and services
2. **Integration Tests** - Routes with database
3. **WebSocket Tests** - Connection, messaging, broadcast
4. **End-to-End Tests** - Full game flow with multiple players

## Documentation Files

- **FASTIFY_MIGRATION_GUIDE.md** - How to port routes
- **FASTIFY_WEBSOCKET_IMPLEMENTATION.md** - WebSocket usage
- **README.md** - Main project documentation (updated)

## Rollback Plan

If needed to revert to Hono or try Bun again:

```bash
# Revert to Node.js + Hono
git checkout apps/server/package.json apps/server/src/index.ts

# Or revert to Bun
git checkout -- apps/server/
git checkout apps/server/package.json
# Then manually restore Bun setup
```

## Next Priority

**Recommendation:** Start with game routes (`POST /games`, `POST /games/join`, `GET /games`)
- These are simplest (minimal dependencies)
- Establish the pattern for other routes
- Enable basic game creation and joining

Once game routes work, vote and challenge routes follow the same pattern.

---

**Status:** ✅ WebSocket & Framework Complete | 🚧 Routes To Port (8 groups)
