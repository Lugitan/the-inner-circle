# Fastify WebSocket Implementation

## Overview

The server has been migrated from **Hono** to **Fastify** with native WebSocket support via `@fastify/websocket`. This document explains the implementation and how to use WebSocket events.

## What's Implemented

### ✅ Server-side WebSocket

**File:** `apps/server/src/index.ts`

```typescript
// WebSocket route with session validation
fastify.get("/ws/:gameId", { websocket: true }, async (socket, request) => {
  // Validates session from cookies
  // Subscribes to game events via message broker
  // Sends welcome message
  // Handles disconnections
});
```

### ✅ Message Broker

**File:** `apps/server/src/websocket/handler.ts`

```typescript
export interface IMessageBroker {
  subscribe(gameId: string, ws: WebSocket): void;
  unsubscribe(gameId: string, ws: WebSocket): void;
  broadcast(event: WSEvent): Promise<void>;
  broadcastToGame(gameId: string, event: WSEvent): Promise<void>;
}
```

**Current Implementation:** `NodeMessageBroker` (in-memory, single server)

### ✅ Session-based Authentication

WebSocket connections are authenticated using the same cookie-based session system:

1. Player joins game via `POST /games/join`
2. Server sets `__tic_session` cookie
3. WebSocket connection includes cookies
4. Server validates session before upgrading connection

### ✅ Error Handling

- `401 UNAUTHORIZED` - No valid session
- `403 FORBIDDEN` - Player not in requested game
- Graceful socket closure on auth failure

## How to Use

### Broadcasting from Routes

When a game event occurs (vote submitted, player eliminated, etc.), broadcast to all connected players:

```typescript
// In route handlers (once migrated to Fastify)
import { messageBroker } from "./websocket/handler";

// Example: Vote was submitted
await messageBroker.broadcastToGame(gameId, {
  type: "vote_submitted",
  gameId,
  roundId,
  payload: {
    voterId: playerId,
    targetId: targetPlayerId,
    timestamp: new Date(),
  },
  timestamp: new Date(),
});
```

### Event Types to Broadcast

```typescript
// When votes submitted
type: "vote_submitted"
payload: { votesCount: number, percentageComplete: number }

// When round starts
type: "round_started"
payload: { roundNumber: number, phaseId: string }

// When player eliminated
type: "player_eliminated"
payload: { playerId: string, playerName: string, voteCount: number }

// When outer action declared
type: "action_declared"
payload: { actionType: "block" | "protection" | "challenge", targetId: string }

// When challenge outcome decided
type: "challenge_decided"
payload: { challengeId: string, success: boolean, playerId: string }

// When reentry decided
type: "reentry_decided"
payload: { winnerId: string, winnerName: string }

// Generic game state update
type: "game_state_updated"
payload: { state: any }
```

### Frontend WebSocket Connection

**Example: React component**

```typescript
import { useEffect, useRef } from 'react';
import { useGameStore } from '@/stores/game-store';

export function GameConnection() {
  const gameId = useGameStore((s) => s.currentGame?.id);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!gameId) return;

    // Build WebSocket URL
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/${gameId}`;

    // Connect to WebSocket
    const ws = new WebSocket(wsUrl);

    ws.addEventListener('open', () => {
      console.log('Connected to game');
    });

    ws.addEventListener('message', (event) => {
      const wsEvent = JSON.parse(event.data);
      console.log('Event received:', wsEvent.type, wsEvent.payload);

      // Handle different event types
      switch (wsEvent.type) {
        case 'connected':
          console.log(`Connected as player: ${wsEvent.playerId}`);
          break;

        case 'vote_submitted':
          // Update vote count UI
          updateVoteProgress(wsEvent.payload.percentageComplete);
          break;

        case 'player_eliminated':
          // Show player elimination
          showEliminationNotification(wsEvent.payload);
          break;

        case 'action_declared':
          // Show action notification
          showActionNotification(wsEvent.payload);
          break;

        case 'challenge_decided':
          // Show challenge result
          showChallengeResult(wsEvent.payload);
          break;

        default:
          console.log(`Unknown event type: ${wsEvent.type}`);
      }
    });

    ws.addEventListener('error', (error) => {
      console.error('WebSocket error:', error);
    });

    ws.addEventListener('close', () => {
      console.log('Disconnected from game');
      // Optionally reconnect with exponential backoff
    });

    wsRef.current = ws;

    return () => {
      ws.close();
    };
  }, [gameId]);

  return null; // Non-visual component
}
```

**Custom Hook for easier usage:**

```typescript
// hooks/use-game-events.ts
import { useEffect, useCallback } from 'react';
import { useGameStore } from '@/stores/game-store';

export function useGameEvents(
  handlers: Partial<Record<string, (payload: any) => void>>
) {
  const gameId = useGameStore((s) => s.currentGame?.id);

  useEffect(() => {
    if (!gameId) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(
      `${protocol}//${window.location.host}/ws/${gameId}`
    );

    ws.addEventListener('message', (event) => {
      const wsEvent = JSON.parse(event.data);
      const handler = handlers[wsEvent.type];
      if (handler) {
        handler(wsEvent.payload);
      }
    });

    return () => ws.close();
  }, [gameId, handlers]);
}

// Usage in component
useGameEvents({
  vote_submitted: (payload) => {
    updateVoteCount(payload.votesCount);
  },
  player_eliminated: (payload) => {
    showNotification(`${payload.playerName} eliminated with ${payload.voteCount} votes`);
  },
});
```

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                   Frontend (React)                   │
│  WebSocket connections to /ws/:gameId               │
└──────────────────┬──────────────────────────────────┘
                   │
                   │ ws:// connection
                   ▼
┌─────────────────────────────────────────────────────┐
│              Fastify Server (Port 3001)             │
│                                                     │
│  /ws/:gameId (WebSocket route)                      │
│    ↓                                               │
│  Session validation (cookie-based)                 │
│    ↓                                               │
│  Message Broker (NodeMessageBroker)                │
│    ├─ subscribe(gameId, ws)                        │
│    ├─ unsubscribe(gameId, ws)                      │
│    └─ broadcastToGame(gameId, event)               │
│                                                     │
│  HTTP Routes (TBD: to be ported)                   │
│    ├─ POST /games/join (sets session cookie)       │
│    ├─ POST /games/:gameId/votes (broadcast event)  │
│    ├─ POST /games/:gameId/actions (broadcast)      │
│    └─ ... other routes ...                         │
└──────────────────┬──────────────────────────────────┘
                   │
                   │ Prisma ORM
                   ▼
         PostgreSQL Database
```

## Session Flow

1. **Join Game (HTTP)**
   ```
   POST /games/join { gameCode, playerName }
   ↓
   Sets __tic_session cookie (HttpOnly, 7-day expiry)
   ↓
   Response: { gameId, playerId, sessionToken }
   ```

2. **WebSocket Connection (WebSocket)**
   ```
   ws://localhost:3001/ws/{gameId}
   ↓
   Browser auto-includes __tic_session cookie
   ↓
   Server validates: session.gameId === gameId
   ↓
   Subscribe to game events
   ↓
   Send: { type: "connected", gameId, playerId }
   ```

3. **Receive Events**
   ```
   Server broadcasts event via messageBroker.broadcastToGame()
   ↓
   Event sent to all connected WebSockets for that game
   ↓
   Frontend receives and updates UI
   ```

## Multi-Server Scaling

For deployments with multiple servers, implement `RedisMessageBroker`:

```typescript
// Future: RedisMessageBroker implementation
export class RedisMessageBroker implements IMessageBroker {
  private redisClient: Redis;
  private subscribers: Map<string, Set<WebSocket>> = new Map();

  async subscribe(gameId: string, ws: WebSocket) {
    // Subscribe to Redis channel for this game
    await this.redisClient.subscribe(`game:${gameId}`);

    // Store local WebSocket
    if (!this.subscribers.has(gameId)) {
      this.subscribers.set(gameId, new Set());
    }
    this.subscribers.get(gameId)?.add(ws);
  }

  async broadcastToGame(gameId: string, event: WSEvent) {
    // Publish to Redis (all servers receive)
    await this.redisClient.publish(
      `game:${gameId}`,
      JSON.stringify(event)
    );

    // Also send to local connections immediately
    const sockets = this.subscribers.get(gameId);
    if (sockets) {
      for (const ws of sockets) {
        ws.send(JSON.stringify(event));
      }
    }
  }
}
```

## Current Limitations

1. **HTTP Routes:** Still need porting from Hono to Fastify (returning 501)
2. **Single Server:** In-memory broker doesn't work across multiple servers
3. **No Message Persistence:** WebSocket events are not logged for replay

## Testing

### Manual WebSocket Test

```bash
# Install wscat
npm install -g wscat

# Connect to WebSocket (after joining a game)
wscat -c ws://localhost:3001/ws/GAME_ID

# Should receive:
# {"type":"connected","gameId":"GAME_ID","playerId":"PLAYER_ID","timestamp":"2024-..."}
```

### Test Broadcast

```typescript
// In route handler
import { messageBroker } from "./websocket/handler";

// After processing a vote
await messageBroker.broadcastToGame(gameId, {
  type: "vote_submitted",
  gameId,
  roundId,
  payload: { votesCount: 5 },
  timestamp: new Date(),
});
```

## Files Changed

- ✅ `apps/server/package.json` - Added Fastify dependencies
- ✅ `apps/server/src/index.ts` - Replaced Hono with Fastify
- ✅ `apps/server/src/websocket/handler.ts` - Updated for Fastify compatibility
- ✅ `README.md` - Updated WebSocket documentation
- 📄 `FASTIFY_MIGRATION_GUIDE.md` - Guide for porting routes

## Next Steps

1. **Port Game Routes** → `POST /games/join` with session setup
2. **Port Vote Routes** → Add rate limiting, broadcast `vote_submitted` events
3. **Port Challenge Routes** → Add moderator guard, broadcast challenge events
4. **Port Other Routes** → Remaining CRUD routes
5. **Implement RedisMessageBroker** → For multi-server support
6. **Frontend Integration** → Connect React components to WebSocket events
