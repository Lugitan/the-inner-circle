import { GameRepository, RoundRepository } from "@repo/db";
import {
	type AddPlayer,
	AddPlayerSchema,
	type CreateGame,
	CreateGameSchema,
	type JoinGame,
	JoinGameSchema,
	type StringKeyRecord,
	type UpdateGameStatus,
	UpdateGameStatusSchema,
} from "@repo/shared";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { generateGameCode, generateSetCookieHeader } from "../services/session";

export async function registerGameRoutes(fastify: FastifyInstance) {
	// Create game (host creates the game)
	fastify.post<{ Body: CreateGame }>(
		"/games",
		async (
			request: FastifyRequest<{ Body: CreateGame }>,
			reply: FastifyReply,
		) => {
			try {
				const body = request.body;
				const parsed = CreateGameSchema.parse(body);
				const repo = new GameRepository(fastify.prisma);

				// Generate unique game code
				const gameCode = generateGameCode();
				const game = await repo.create({
					title: parsed.title,
					configJson: {
						...parsed.configJson,
						gameCode, // Store code in config for reference
					},
				});

				// Automatically add host as first player
				const hostPlayer = await repo.addPlayer(game.id, "Host");

				// Refetch game to include the host player
				const updatedGame = await repo.get(game.id);

				// Create session for host
				const sessionData = {
					gameId: game.id,
					playerId: hostPlayer.id,
					playerName: hostPlayer.name,
					gameCode,
				};

				// Set cookie in response
				const setCookieHeader = generateSetCookieHeader(sessionData);

				return reply.header("Set-Cookie", setCookieHeader).code(201).send({
					success: true,
					data: { ...updatedGame, gameCode },
				});
			} catch (error) {
				console.error("Error creating game:", error);
				return reply.code(400).send({
					error: {
						code: "CREATE_GAME_ERROR",
						message:
							error instanceof Error ? error.message : "Failed to create game",
					},
				});
			}
		},
	);

	// Join game with code and name
	fastify.post<{ Body: JoinGame }>(
		"/games/join",
		async (
			request: FastifyRequest<{ Body: JoinGame }>,
			reply: FastifyReply,
		) => {
			try {
				const body = request.body;
				const parsed = JoinGameSchema.parse(body);
				const repo = new GameRepository(fastify.prisma);

				// Find game by code (search through configJson)
				const games = await repo.list();
				const game = games.find(
					(g) => (g.configJson as StringKeyRecord).gameCode === parsed.gameCode,
				);

				if (!game) {
					return reply.code(404).send({
						error: { code: "GAME_NOT_FOUND", message: "Invalid game code" },
					});
				}

				// Add player to game
				const player = await repo.addPlayer(game.id, parsed.playerName);

				// Create session
				const sessionData = {
					gameId: game.id,
					playerId: player.id,
					playerName: player.name,
					gameCode: parsed.gameCode,
				};

				// Set cookie in response
				const setCookieHeader = generateSetCookieHeader(sessionData);

				return reply.header("Set-Cookie", setCookieHeader).code(201).send({
					success: true,
					data: { game, player, sessionData },
				});
			} catch (error) {
				console.error("Error joining game:", error);
				return reply.code(400).send({
					error: {
						code: "JOIN_GAME_ERROR",
						message:
							error instanceof Error ? error.message : "Failed to join game",
					},
				});
			}
		},
	);

	// List games
	fastify.get(
		"/games",
		async (_request: FastifyRequest, reply: FastifyReply) => {
			try {
				const repo = new GameRepository(fastify.prisma);
				const games = await repo.list();
				return reply.code(200).send({ success: true, data: games });
			} catch (error) {
				return reply.code(500).send({
					error: {
						code: "LIST_GAMES_ERROR",
						message: `Failed to list games! ${error}`,
					},
				});
			}
		},
	);

	// Get game
	fastify.get<{ Params: { id: string } }>(
		"/games/:id",
		async (
			request: FastifyRequest<{ Params: { id: string } }>,
			reply: FastifyReply,
		) => {
			try {
				const gameId = request.params.id;
				const repo = new GameRepository(fastify.prisma);
				const game = await repo.get(gameId);

				if (!game) {
					return reply.code(404).send({
						error: { code: "NOT_FOUND", message: "Game not found" },
					});
				}

				return reply.code(200).send({ success: true, data: game });
			} catch (error) {
				return reply.code(500).send({
					error: {
						code: "GET_GAME_ERROR",
						message: `Failed to get game! ${error}`,
					},
				});
			}
		},
	);

	// Add player to game (deprecated, use /join instead)
	fastify.post<{ Params: { id: string }; Body: AddPlayer }>(
		"/games/:id/players",
		async (
			request: FastifyRequest<{ Params: { id: string }; Body: AddPlayer }>,
			reply: FastifyReply,
		) => {
			try {
				const gameId = request.params.id;
				const body = request.body;
				const parsed = AddPlayerSchema.parse(body);
				const repo = new GameRepository(fastify.prisma);

				// Verify game exists
				const game = await repo.get(gameId);
				if (!game) {
					return reply.code(404).send({
						error: { code: "NOT_FOUND", message: "Game not found" },
					});
				}

				const player = await repo.addPlayer(gameId, parsed.name);
				return reply.code(201).send({ success: true, data: player });
			} catch (error) {
				console.error("Error adding player:", error);
				return reply.code(400).send({
					error: {
						code: "ADD_PLAYER_ERROR",
						message:
							error instanceof Error ? error.message : "Failed to add player",
					},
				});
			}
		},
	);

	// Get game players
	fastify.get<{ Params: { id: string } }>(
		"/games/:id/players",
		async (
			request: FastifyRequest<{ Params: { id: string } }>,
			reply: FastifyReply,
		) => {
			try {
				const gameId = request.params.id;
				const repo = new GameRepository(fastify.prisma);
				const players = await repo.getPlayers(gameId);

				return reply.code(200).send({ success: true, data: players });
			} catch (error) {
				return reply.code(500).send({
					error: {
						code: "GET_PLAYERS_ERROR",
						message: `Failed to get players! + ${error}`,
					},
				});
			}
		},
	);

	// Update game status
	fastify.patch<{ Params: { id: string }; Body: UpdateGameStatus }>(
		"/games/:id",
		async (
			request: FastifyRequest<{
				Params: { id: string };
				Body: UpdateGameStatus;
			}>,
			reply: FastifyReply,
		) => {
			try {
				const gameId = request.params.id;
				const body = request.body;
				const parsed = UpdateGameStatusSchema.parse(body);
				const repo = new GameRepository(fastify.prisma);
				const game = await repo.update(gameId, {
					status: parsed.status,
				});

				return reply.code(200).send({ success: true, data: game });
			} catch (error) {
				return reply.code(500).send({
					error: {
						code: "UPDATE_GAME_ERROR",
						message: `Failed to update game! ${error}`,
					},
				});
			}
		},
	);

	// Start game (transition from lobby to running, create first round)
	fastify.post<{ Params: { id: string } }>(
		"/games/:id/start",
		async (
			request: FastifyRequest<{ Params: { id: string } }>,
			reply: FastifyReply,
		) => {
			try {
				const gameId = request.params.id;
				const gameRepo = new GameRepository(fastify.prisma);
				const roundRepo = new RoundRepository(fastify.prisma);

				// Verify game exists
				const game = await gameRepo.get(gameId);
				if (!game) {
					return reply.code(404).send({
						error: { code: "NOT_FOUND", message: "Game not found" },
					});
				}

				// Only allow starting from lobby
				if (game.status !== "lobby") {
					return reply.code(400).send({
						error: {
							code: "INVALID_STATE",
							message: `Cannot start game from "${game.status}" state`,
						},
					});
				}

				// Must have at least 4 players (min config)
				const playerCount = game.players.length;
				if (playerCount < 4) {
					return reply.code(400).send({
						error: {
							code: "INSUFFICIENT_PLAYERS",
							message: `Need at least 4 players, have ${playerCount}`,
						},
					});
				}

				// Transition to running
				await gameRepo.update(gameId, { status: "running" });

				// Create first round
				const seedrandom = (await import("seedrandom")).default;
				const seed = seedrandom();
				const round = await roundRepo.create({
					gameId,
					index: 0,
					seed: seed().toString(),
				});

				// Update round to social phase
				await roundRepo.updateState(round.id, "social");

				// Broadcast game started event to all connected players
				const { messageBroker } = await import("../websocket/handler");
				await messageBroker.broadcastToGame(gameId, {
					type: "game_started",
					gameId,
					roundId: round.id,
					payload: {
						game: { ...game, status: "running" },
						round,
						message: `Game started with ${playerCount} players`,
					},
					timestamp: new Date(),
				});

				return reply.code(200).send({
					success: true,
					data: {
						game: { ...game, status: "running" },
						round,
						message: `Game started with ${playerCount} players`,
					},
				});
			} catch (error) {
				console.error("Error starting game:", error);
				return reply.code(500).send({
					error: {
						code: "START_GAME_ERROR",
						message:
							error instanceof Error ? error.message : "Failed to start game",
					},
				});
			}
		},
	);

	// Delete/Cancel game
	fastify.delete<{ Params: { id: string } }>(
		"/games/:id",
		async (
			request: FastifyRequest<{ Params: { id: string } }>,
			reply: FastifyReply,
		) => {
			try {
				const gameId = request.params.id;
				const repo = new GameRepository(fastify.prisma);

				// Verify game exists before deleting
				const game = await repo.get(gameId);
				if (!game) {
					return reply.code(404).send({
						error: { code: "NOT_FOUND", message: "Game not found" },
					});
				}

				await repo.delete(gameId);
				return reply.code(200).send({
					success: true,
					message: `Game "${game.title}" has been cancelled and deleted`,
				});
			} catch (error) {
				console.error("Error deleting game:", error);
				return reply.code(500).send({
					error: {
						code: "DELETE_GAME_ERROR",
						message:
							error instanceof Error ? error.message : "Failed to delete game",
					},
				});
			}
		},
	);
}
