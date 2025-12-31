import { WebSocket } from "ws";

/**
 * WebSocket event types
 * Using 'any' for flexible payload handling is intentional here
 * Different event types carry different payload structures
 */
export interface WSEvent {
	type: string;
	gameId: string;
	roundId?: string;
	payload: unknown;
	timestamp: Date;
}

/**
 * Message broker interface for abstraction
 * Allows switching between in-memory, Redis, etc.
 */
export interface IMessageBroker {
	subscribe(gameId: string, ws: WebSocket): void;
	unsubscribe(gameId: string, ws: WebSocket): void;
	broadcast(event: WSEvent): Promise<void>;
	broadcastToGame(gameId: string, event: WSEvent): Promise<void>;
}

/**
 * In-memory message broker for Node.js WebSockets
 * For production with multiple servers, migrate to Redis pub/sub
 *
 * Compatible with both ws library (Node.js) and Fastify's WebSocket
 */
export class NodeMessageBroker implements IMessageBroker {
	private subscribers: Map<string, Set<WebSocket>> = new Map();

	subscribe(gameId: string, ws: WebSocket): void {
		if (!this.subscribers.has(gameId)) {
			this.subscribers.set(gameId, new Set());
		}
		this.subscribers.get(gameId)?.add(ws);
	}

	unsubscribe(gameId: string, ws: WebSocket): void {
		const set = this.subscribers.get(gameId);
		if (set) {
			set.delete(ws);
			if (set.size === 0) {
				this.subscribers.delete(gameId);
			}
		}
	}

	async broadcast(event: WSEvent): Promise<void> {
		const message = JSON.stringify(event);
		const sockets = this.subscribers.get(event.gameId);

		if (sockets) {
			for (const ws of sockets) {
				try {
					if (ws.readyState === WebSocket.OPEN) {
						ws.send(message);
					}
				} catch (err) {
					console.error("Error broadcasting message:", err);
				}
			}
		}
	}

	async broadcastToGame(gameId: string, event: WSEvent): Promise<void> {
		const message = JSON.stringify(event);
		const sockets = this.subscribers.get(gameId);

		if (sockets) {
			for (const ws of sockets) {
				try {
					if (ws.readyState === WebSocket.OPEN) {
						ws.send(message);
					}
				} catch (err) {
					console.error("Error broadcasting to game:", err);
				}
			}
		}
	}
}

/**
 * Global message broker instance
 * In production, this should be injected via dependency injection
 *
 * For multi-server deployments, implement RedisMessageBroker:
 * - Pub/sub on Redis for cross-server broadcasting
 * - Subscribe locally to Redis channel
 * - Forward events to connected WebSockets
 */
export const messageBroker = new NodeMessageBroker();
