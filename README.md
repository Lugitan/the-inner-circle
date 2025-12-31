# The Inner Circle - Silvester Voting Game

A fullstack multiplayer party game application built with React, TypeScript, Fastify, Prisma, and PostgreSQL.

## 📋 Project Overview

The Inner Circle is a sophisticated voting game designed for 25-28 players. Players engage in multiple rounds of voting to eliminate opponents while the outer circle (eliminated players) can influence outcomes through actions like blocks and protections. The game culminates in an endgame challenge for the final 6 players.

**Key Features:**
- Real-time round management and voting
- Outer circle influence system (blocks, protections, challenges)
- Reentry system with physical tie-breaker support
- 40+ mini-challenges with moderator verification
- Seed-based RNG for reproducible randomization
- EventLog audit trail

## 🏗️ Architecture

### Monorepo Structure

```
the-inner-circle/
├── apps/
│   ├── web/              # React SPA (Vite, Tailwind, Router)
│   └── server/           # Fastify API with WebSocket support
├── packages/
│   ├── shared/           # Zod schemas, types, challenge catalog
│   ├── db/               # Prisma client + repositories
│   ├── ui/               # Shadcn-based components
│   ├── ws/               # WebSocket message broker
│   └── config/           # Shared configs (tsconfig, etc.)
├── tools/
│   └── docker/           # Dockerfile templates
└── turbo.json            # Turborepo configuration
```

### Tech Stack

**Frontend:**
- React 18 + TypeScript
- Vite for bundling
- Tailwind CSS + Shadcn UI components
- TanStack Router for client-side routing
- TanStack Query (React Query) for server state
- Zustand for UI state management
- Zod for validation

**Backend:**
- Fastify (high-performance HTTP framework)
- Node.js 20+ runtime
- TypeScript with tsx for dev
- Prisma ORM + PostgreSQL
- Native WebSocket support (@fastify/websocket)
- Repository pattern for data access
- Seedrandom for reproducible RNG

**DevOps:**
- Docker + Docker Compose
- Turborepo for monorepo management
- pnpm for package management
- Biome for formatting/linting
- Lefthook for git hooks
- Vitest + Playwright for testing

## 🚀 Quick Start

### Prerequisites

- Node.js 20+
- pnpm 9+ (or `npm i -g pnpm`)
- Docker & Docker Compose

### Setup

1. **Install pnpm (if needed):**

```bash
npm install -g pnpm
```

2. **Clone and install:**

```bash
cd the-inner-circle
pnpm install
```

3. **Set up environment variables:**

```bash
cp .env.example .env
# Edit .env with your configuration
```

4. **Start Docker services:**

```bash
docker-compose up -d
```

5. **Run database migrations:**

```bash
pnpm run db:migrate:deploy
```

6. **Seed database (optional):**

```bash
pnpm run db:seed
```

7. **Start development servers:**

```bash
pnpm run dev
```

- Frontend: http://localhost:3000
- Backend: http://localhost:3001
- Database UI: `pnpm run db:studio`

## 📦 Packages

### `@repo/shared`

Shared types, schemas, and challenge catalog.

```typescript
import {
  VoteSchema,
  OuterActionSchema,
  CHALLENGES,
  GameEntity,
} from '@repo/shared';
```

### `@repo/db`

Prisma client and repository layer for data access.

```typescript
import {
  GameRepository,
  RoundRepository,
  VoteRepository,
} from '@repo/db';

const gameRepo = new GameRepository(prisma);
const game = await gameRepo.get(gameId);
```

### `@repo/ui`

Utility functions and component setup for Shadcn integration.

```typescript
import { cn } from '@repo/ui';
```

## 🎮 Game Flow

### Round Lifecycle

1. **Social Phase (0:00-0:19):** Players interact, outer circle declares actions
2. **Voting Phase (0:19-0:20):** Players cast 3 votes (must be distinct, no self-vote)
3. **Counting Phase (0:20-0:24):** Server runs pipeline (base → protections → blocks → elimination)
4. **Results Phase (0:24-0:25):** Announce eliminated, reentry candidates
5. **Reentry Phase:** 1 player may reenter via challenge or outer-circle vote

### Counting Pipeline

```
1. Validate ballots (3 distinct, no self-vote, honor code checkbox)
2. Sum base votes
3. Apply protections (+1 vote per protected player, max 1 per player)
4. Apply blocks (remove random votes using seeded RNG)
5. Resolve ties via physical coin toss (host records result)
6. Eliminate lowest-vote players
```

### Endgame (6 players remaining)

- Teams split via server RNG
- Team challenge executed
- Losing team eliminated
- Final 3 players win

## 🔐 Session & Authentication

**No traditional auth required!** The game uses a simpler, session-based approach:

1. **Host creates game:** `/POST /games` → receives 6-character `gameCode` (e.g., `"ABC123"`)
2. **Players join game:** `POST /games/join` with `gameCode` + `playerName`
3. **Server responds with:** Session data + `Set-Cookie` header (HttpOnly, 7-day expiry)
4. **On reconnect:** Browser sends cookie, player automatically re-identified

**Cookie Format:**
- Base64-encoded JSON: `{ gameId, playerId, playerName, gameCode }`
- Stored in `__tic_session` cookie
- Persists across page reloads/reconnects

**Session Validation:**
- All routes with game context validate session via `requireGameSession()`
- Ensures player belongs to the game they're accessing
- Rate limiting uses playerId from session

## 🔌 API Endpoints

### Game Management

- `POST /games` - Create game (returns gameCode)
- `GET /games` - List games
- `GET /games/:id` - Get game
- `POST /games/join` - Join game with code + name (sets cookie)
- `POST /games/:id/players` - Add player (deprecated, use /join)
- `GET /games/:id/players` - Get players
- `PATCH /games/:id` - Update status

### Round Management

- `POST /games/:gameId/rounds/start` - Start round
- `POST /games/:gameId/rounds/:roundId/open-voting` - Open voting
- `POST /games/:gameId/rounds/:roundId/close` - Close round
- `PATCH /games/:gameId/rounds/:roundId/state` - Update state

### Voting & Actions

- `POST /games/:gameId/votes` - Submit vote
- `GET /games/:gameId/votes/:roundId` - Get votes
- `POST /games/:gameId/actions` - Declare action
- `GET /games/:gameId/actions/:roundId` - Get actions

### Counting & Results

- `POST /games/:gameId/counting/count` - Run counting pipeline
- `POST /games/:gameId/counting/tie-result` - Record tie result
- `POST /games/:gameId/reentry/decide` - Create reentry decision
- `POST /games/:gameId/reentry/:roundId/set-chosen` - Set chosen reentry

### Challenges

- `POST /games/:gameId/challenges/start` - Start challenge (validates moderator is from outer circle)
- `POST /games/:gameId/challenges/:attemptId/decide` - Decide challenge
- `GET /games/:gameId/challenges/:roundId` - Get challenges

## 🌐 WebSocket (Real-time Events)

**Status:** ✅ **Implemented with Fastify**

WebSocket support is fully implemented using Fastify's native `@fastify/websocket` plugin. Real-time events are broadcast to connected players for:
- Vote submissions and counts
- Action declarations (blocks, protections)
- Challenge outcomes
- Game state updates
- Round transitions

### Connecting to WebSocket

```typescript
// Frontend WebSocket connection
const ws = new WebSocket('ws://localhost:3001/ws/GAME_ID');

ws.onmessage = (event) => {
  const wsEvent = JSON.parse(event.data);
  console.log(`Received: ${wsEvent.type}`, wsEvent.payload);
};

// Session-based authentication
// Your session cookie automatically authenticates the connection
```

### Message Broker Architecture

The `IMessageBroker` interface abstracts the messaging layer for flexibility:

```typescript
export interface IMessageBroker {
  subscribe(gameId: string, ws: WebSocket): void;
  unsubscribe(gameId: string, ws: WebSocket): void;
  broadcast(event: WSEvent): Promise<void>;
  broadcastToGame(gameId: string, event: WSEvent): Promise<void>;
}
```

Current implementations:
- `NodeMessageBroker` - In-memory (for single server, current)
- `RedisMessageBroker` - Redis pub/sub (for multi-server deployments)

### Broadcasting Events from Routes

```typescript
import { messageBroker } from "./websocket/handler";

// Broadcast to all players in a game
await messageBroker.broadcastToGame(gameId, {
  type: "vote_submitted",
  gameId,
  roundId,
  payload: { votesCount: 25 },
  timestamp: new Date(),
});
```

### Scaling to Multiple Servers

For multi-server deployments, implement `RedisMessageBroker`:
1. Subscribe to Redis channel in each server
2. Forward WebSocket events to local connections
3. Incoming WebSocket messages publish to Redis
4. All servers receive cross-server events

This allows WebSocket connections to any server and still receive game updates.

## 🚫 Rate Limiting

**Vote Submission Rate Limit:**
- **Window:** 1 second
- **Limit:** 1 vote per second per IP + playerId
- **Purpose:** Prevent double-submit, network spam

**Response on rate limit exceeded:**
```json
{
  "error": {
    "code": "RATE_LIMITED",
    "message": "Too many requests. Please try again later."
  }
}
```

**Configuration:**
- Stored in-memory, cleanup every 10 minutes
- For distributed deployments, migrate to Redis rate limiter

## 🛡️ Guards & Validation

### Moderator Guard
**Challenge routes validate:** Moderator must have `status === "outer"`

```typescript
// Automatically checked on /challenges/start
await requireModeratorGuard(c, moderatorId, gameId);
```

**Error responses:**
- `403 FORBIDDEN_MODERATOR` - Player still in game
- `404 MODERATOR_NOT_FOUND` - Player not found

### Session Guards
- `requireSession()` - Check valid session exists
- `requireGameSession(gameId)` - Check player in specific game
- `requireValidChallengeInitiator()` - Challenge initiator must match session

## 🔒 Security Considerations

1. **Session Cookies:** HttpOnly, SameSite=Lax, 7-day expiry
2. **No Password:** Players identified by name + game code
3. **Game Code:** 6-char alphanumeric, randomly generated
4. **Rate Limiting:** Prevents vote spam
5. **Moderator Validation:** Backend verifies outer circle status
6. **Vote Validation:** 3 distinct targets, no self-vote enforced server-side

### Endgame

- `POST /games/:gameId/endgame/split-teams` - Split teams
- `POST /games/:gameId/endgame/result` - Record endgame result

## 🔐 Validation & Type Safety

All API requests/responses are validated with Zod schemas:

```typescript
const body = SubmitVoteSchema.parse(req.body);
// Type-safe: body has correct shape
const result = await voteRepo.create(body);
```

## 🗄️ Database Schema

Key tables:

- **Game:** Game metadata, status, configuration
- **Player:** Players in game, status (in/outer), reentry attempts
- **Round:** Round metadata, state, seed, results
- **Vote:** Individual votes (with validity flag)
- **OuterAction:** Blocks, protections, challenges
- **Protection:** Protection records with source tracking
- **ChallengeAttempt:** Challenge records with moderator & outcome
- **ReentryDecision:** Reentry candidates and winner
- **EventLog:** Audit trail of all game events

## 🔄 WebSocket Setup & Migration

**Current Status:** ⚠️ **Requires Framework Upgrade**

Node.js + Hono do not support WebSocket upgrades in route handlers. This is a known limitation.

**Recommended Path Forward:**

### 1. Quick Fix: Socket.io Integration
Add Socket.io for real-time features without changing the framework:

```bash
pnpm add socket.io
```

**Pros:** Works immediately, well-documented, large community
**Cons:** Different WebSocket protocol (not raw WebSockets)

### 2. Better Fix: Migrate to Fastify
Fastify has excellent WebSocket support:

```bash
pnpm add fastify @fastify/websocket
```

```typescript
// apps/server/src/index.ts (with Fastify)
import Fastify from "fastify";
import fastifyWebsocket from "@fastify/websocket";

const server = Fastify();
await server.register(fastifyWebsocket);

server.get("/ws/:gameId", { websocket: true }, (socket, request) => {
  // WebSocket handling here
});
```

**Pros:** Native WebSocket support, excellent performance, good Hono compatibility
**Cons:** Different framework than Hono

### 3. Revert to Bun (if preferred)
If Bun's performance/WebSocket support is important:

```bash
git checkout apps/server/package.json apps/server/src/index.ts
```

### Message Broker Design (Works with Any Framework)
The architecture is framework-agnostic via `IMessageBroker`:

```typescript
export interface IMessageBroker {
  broadcastToGame(gameId: string, event: WSEvent): Promise<void>;
  subscribe(gameId: string, ws: WebSocket): void;
  unsubscribe(gameId: string, ws: WebSocket): void;
}
```

**Implementations:**
- **NodeMessageBroker** - In-memory (current)
- **RedisMessageBroker** - Redis pub/sub (production multi-server)

## 📝 Seed Script

Populate database with demo game:

```bash
npm run db:seed
```

Creates 26 players and 1 round for testing.

## 🧪 Testing

### Unit Tests

```bash
npm run test
```

### Type Checking

```bash
npm run type-check
```

### Linting & Formatting

```bash
npm run lint
npm run format
```

## 🚢 Deployment

### Build

```bash
npm run build
```

### Docker

```bash
docker-compose up --build
```

### Environment Variables

Required:

```
DATABASE_URL=postgresql://...
NODE_ENV=production
PORT=3001
```

Optional:

```
WS_URL=ws://yourdomain.com/ws
VITE_API_URL=https://yourdomain.com
```

## 📊 Key Implementation Details

### Counting Pipeline - Blocks Algorithm

Uses seeded RNG for reproducibility:

```typescript
const rng = seedrandom(seed + ':blocks');
// Create token pool where each vote = 1 token
// Randomly remove N tokens without replacement
// Recount to get final totals
```

### Tie-Breaking

**Elimination Ties:** Host performs physical coin toss, records result in app
**Reentry Ties:** Outer circle votes (rank-vote system) → highest score reenters → if tied, physical coin toss

### Challenge Verification

- Moderator (from outer circle) confirms challenge success
- No app-side enforcement (trust players)
- Physical randomness challenges (dice, cards, coin): moderator records outcome

### Reentry Voting System

Multiple candidates qualified? Use rank-vote system:
- 1st choice = 3 pts
- 2nd choice = 2 pts
- 3rd choice = 1 pt
- Highest total reenters
- Ties resolved by physical coin toss

## 🛠️ Development

### Adding a New Route

```typescript
// apps/server/src/routes/my-route.ts
import { Hono } from 'hono';
import { MySchema } from '@repo/shared';

export const myRoutes = new Hono();

myRoutes.post('/', async (c) => {
  const body = await c.req.json();
  const parsed = MySchema.parse(body);
  // ... implement
});

// Register in apps/server/src/index.ts
app.route('/my-path', myRoutes);
```

### Adding a New Database Model

```typescript
// packages/db/prisma/schema.prisma
model MyModel {
  id String @id @default(cuid())
  // ... fields
}

// Run migration
npm run db:migrate:dev

// Create repository
// packages/db/src/repositories/my-model-repository.ts
export class MyModelRepository { ... }
```

## 📚 Documentation

- [Game Rules JSON](./packages/shared/src/challenges.ts)
- [Database Schema](./packages/db/prisma/schema.prisma)
- [API Routes](./apps/server/src/routes/)

## ⚙️ Configuration Files

- `turbo.json` - Monorepo build pipeline
- `.biome.jsonc` - Code formatting/linting
- `lefthook.yml` - Git hooks
- `tailwind.config.ts` - Tailwind CSS

## 🤝 Contributing

1. Format code: `npm run format`
2. Type check: `npm run type-check`
3. Test: `npm run test`
4. Commit following conventional commits

## 📄 License

MIT

## ❓ Support

For questions or issues, please refer to the project documentation or contact the development team.
