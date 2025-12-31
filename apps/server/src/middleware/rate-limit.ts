import type { FastifyRequest, FastifyReply } from "fastify";
import type { FastifyRequestWithSession } from "@repo/shared";

export interface RateLimitConfig {
	windowMs: number; // Time window in milliseconds
	maxRequests: number; // Max requests per window
	keyGenerator?: (request: FastifyRequest) => string;
}

/**
 * In-memory rate limiter
 * For production with multiple servers, use Redis
 */
export class RateLimiter {
	private requests: Map<string, number[]> = new Map();

	isAllowed(key: string, config: RateLimitConfig): boolean {
		const now = Date.now();
		const windowStart = now - config.windowMs;

		if (!this.requests.has(key)) {
			this.requests.set(key, [now]);
			return true;
		}

		const timestamps = this.requests.get(key)!;
		const recentRequests = timestamps.filter((ts) => ts > windowStart);

		if (recentRequests.length < config.maxRequests) {
			recentRequests.push(now);
			this.requests.set(key, recentRequests);
			return true;
		}

		return false;
	}

	// Cleanup old entries periodically
	cleanup(): void {
		const now = Date.now();
		for (const [key, timestamps] of this.requests.entries()) {
			const recent = timestamps.filter((ts) => ts > now - 60 * 60 * 1000); // Keep 1 hour
			if (recent.length === 0) {
				this.requests.delete(key);
			} else {
				this.requests.set(key, recent);
			}
		}
	}
}

const globalLimiter = new RateLimiter();

// Cleanup every 10 minutes
setInterval(
	() => {
		globalLimiter.cleanup();
	},
	10 * 60 * 1000,
);

export function createRateLimitMiddleware(config: RateLimitConfig) {
	const defaultKeyGenerator = (request: FastifyRequest) => {
		// Use IP address as key
		return request.ip || "unknown";
	};

	const keyGenerator = config.keyGenerator || defaultKeyGenerator;

	return async (request: FastifyRequest, reply: FastifyReply) => {
		const key = keyGenerator(request);

		if (!globalLimiter.isAllowed(key, config)) {
			return reply.code(429).send({
				error: {
					code: "RATE_LIMITED",
					message: "Too many requests. Please try again later.",
				},
			});
		}
	};
}

/**
 * Vote-specific rate limiter (per player per second)
 */
export function createVoteRateLimitMiddleware() {
	return createRateLimitMiddleware({
		windowMs: 1000, // 1 second window
		maxRequests: 1, // 1 vote per second per player (prevents double-submit)
		keyGenerator: (request: FastifyRequest) => {
			// Combine IP + playerId from session for more granular control
			const ip = request.ip || "unknown";
			const session = (request as FastifyRequestWithSession).session;
			const playerId = session?.playerId || "unknown";
			return `${ip}:${playerId}`;
		},
	});
}
