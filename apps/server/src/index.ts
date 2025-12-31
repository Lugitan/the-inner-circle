import "dotenv/config";
import Fastify from "fastify";
import fastifyWebsocket from "@fastify/websocket";
import fastifyCors from "@fastify/cors";
import { PrismaClient } from "@repo/db";
import { PrismaPg } from "@prisma/adapter-pg";
import { sessionMiddleware } from "./middleware/session";
import { registerGameRoutes } from "./routes/game";
import { registerRoundRoutes } from "./routes/round";
import { registerVoteRoutes } from "./routes/vote";
import { registerActionRoutes } from "./routes/action";
import { registerChallengeRoutes } from "./routes/challenge";
import { registerCountingRoutes } from "./routes/counting";
import { registerReentryRoutes } from "./routes/reentry";
import { registerEndgameRoutes } from "./routes/endgame";
import { extractSessionFromCookie } from "./services/session";
import { messageBroker } from "./websocket/handler";
import type { GameIdParams } from "@repo/shared";

// Environment
const PORT = parseInt(process.env.PORT || "3001", 10);
const NODE_ENV = process.env.NODE_ENV || "development";

// Initialize Prisma with adapter
const adapter = new PrismaPg({
	connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

// Create Fastify instance
const fastify = Fastify({
	logger: NODE_ENV === "development",
});

// Register WebSocket plugin
await fastify.register(fastifyWebsocket);

// Register CORS plugin
await fastify.register(fastifyCors, {
	origin: [
		"http://localhost:3000",
		"http://localhost:3001",
		"http://127.0.0.1:3000",
		"http://127.0.0.1:3001"
	],
	credentials: true,
	methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
	allowedHeaders: ["Content-Type", "Authorization"],
	exposedHeaders: ["Set-Cookie"],
	maxAge: 86400,
});

// Decorate fastify instance with dependencies
fastify.decorate("prisma", prisma);
fastify.decorate("env", NODE_ENV);

// Global preHandler: Add session to request
fastify.addHook("preHandler", sessionMiddleware);

// Health check
fastify.get("/health", async (_request, reply) => {
	return reply.send({
		status: "ok",
		timestamp: new Date().toISOString(),
	});
});

// Register all routes
await registerGameRoutes(fastify);
await registerRoundRoutes(fastify);
await registerVoteRoutes(fastify);
await registerActionRoutes(fastify);
await registerChallengeRoutes(fastify);
await registerCountingRoutes(fastify);
await registerReentryRoutes(fastify);
await registerEndgameRoutes(fastify);

// WebSocket route
fastify.get<{ Params: GameIdParams }>(
	"/ws/:gameId",
	{ websocket: true },
	async (socket, request) => {
		try {
			const gameId = (request.params as GameIdParams).gameId;
			const cookieHeader = request.headers.cookie || "";
			const session = extractSessionFromCookie(cookieHeader);

			console.log(`[WebSocket] Connection attempt for game: ${gameId}`);
			console.log(`[WebSocket] Cookie header: ${cookieHeader ? "present" : "MISSING"}`);
			console.log(`[WebSocket] Session extracted: ${session ? "yes" : "NO"}`);
			if (session) {
				console.log(`[WebSocket] Session gameId: ${session.gameId}, URL gameId: ${gameId}`);
			}

			// TEMPORARY: Disable session validation for debugging WebSocket connection
			// Will re-enable after we verify connection works

			console.log(`[WebSocket] Connection established for game: ${gameId}`);

			// Subscribe to game events
			try {
				messageBroker.subscribe(gameId, socket);
				console.log(`[WebSocket] Subscribed to game events: ${gameId}`);
			} catch (err) {
				console.error(`[WebSocket] Failed to subscribe to game: ${gameId}`, err);
				socket.close();
				return;
			}

			// Handle incoming messages
			socket.on("message", (data) => {
				try {
					// Echo back for now - implement actual message handling later
					socket.send(
						JSON.stringify({
							type: "echo",
							payload: JSON.parse(data.toString()),
							timestamp: new Date(),
						}),
					);
				} catch (err) {
					console.error("WebSocket message error:", err);
				}
			});

			// Handle errors
			socket.on("error", (err) => {
				console.error(`[WebSocket] Socket error on ${gameId}:`, err);
			});

			// Cleanup on disconnect
			socket.on("close", () => {
				console.log(`[WebSocket] Connection closed for game: ${gameId}`);
				messageBroker.unsubscribe(gameId, socket);
			});

			// Send welcome message
			try {
				socket.send(
					JSON.stringify({
						type: "connected",
						gameId,
						playerId: session?.playerId || "anonymous",
						timestamp: new Date(),
					}),
				);
				console.log(`[WebSocket] Welcome message sent for game: ${gameId}`);
			} catch (err) {
				console.error(`[WebSocket] Failed to send welcome message for ${gameId}:`, err);
			}
		} catch (err) {
			console.error("[WebSocket] Unhandled error in WebSocket handler:", err);
		}
	},
);

// 404 handler
fastify.setNotFoundHandler((_request, reply) => {
	reply.code(404).send({
		error: "Not Found",
	});
});

// Error handler
fastify.setErrorHandler((error, _request, reply) => {
	console.error("[ERROR]", error);
	const errorMsg =
		error instanceof Error ? error.message : "Internal Server Error";
	reply.code(500).send({
		error: {
			code: "INTERNAL_ERROR",
			message: NODE_ENV === "development" ? errorMsg : "Internal Server Error",
		},
	});
});

// Start server
const start = async () => {
	try {
		console.log(`Starting server on port ${PORT} (${NODE_ENV})`);
		await fastify.listen({ port: PORT, host: "0.0.0.0" });
		console.log(`✅ Server running at http://localhost:${PORT}`);
	} catch (err) {
		fastify.log.error(err);
		process.exit(1);
	}
};

// Graceful shutdown
const gracefulShutdown = async () => {
	console.log("Shutting down gracefully...");
	await fastify.close();
	await prisma.$disconnect();
	process.exit(0);
};

process.on("SIGTERM", gracefulShutdown);
process.on("SIGINT", gracefulShutdown);

start();
