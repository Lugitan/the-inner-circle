import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import seedrandom from "seedrandom";
import {
	EndgameChallengeResultSchema,
	type ResolveEndgameChallenge,
	type RoundResultJson,
} from "@repo/shared";
import { RoundRepository, GameRepository } from "@repo/db";
import { messageBroker } from "../websocket/handler";

export async function registerEndgameRoutes(fastify: FastifyInstance) {
	// Split teams for endgame
	fastify.post<{ Params: { gameId: string } }>(
		"/games/:gameId/endgame/split-teams",
		async (
			request: FastifyRequest<{ Params: { gameId: string } }>,
			reply: FastifyReply,
		) => {
			try {
				const gameId = request.params.gameId;

				const gameRepo = new GameRepository(fastify.prisma);
				const roundRepo = new RoundRepository(fastify.prisma);

				const game = await gameRepo.get(gameId);

				if (!game) {
					return reply.code(404).send({
						error: { code: "NOT_FOUND", message: "Game not found" },
					});
				}

				const round = await roundRepo.getLatestByGame(gameId);

				if (!round) {
					return reply.code(404).send({
						error: { code: "NOT_FOUND", message: "No active round" },
					});
				}

				// Get remaining players (those with status 'in')
				const players = await gameRepo.getPlayers(gameId);
				const remainingPlayers = players.filter((p) => p.status === "in");

				if (remainingPlayers.length < 6) {
					return reply.code(400).send({
						error: {
							code: "INVALID_STATE",
							message: "Need at least 6 players for endgame",
						},
					});
				}

				// Use seeded RNG from round
				const seed = round.seed || `${gameId}:endgame`;
				const rng = seedrandom(seed + ":endgame-split");

				// Fisher-Yates shuffle
				const shuffled = [...remainingPlayers].sort(() => rng() - 0.5);

				const teamA = shuffled
					.slice(0, Math.ceil(shuffled.length / 2))
					.map((p) => p.id);
				const teamB = shuffled
					.slice(Math.ceil(shuffled.length / 2))
					.map((p) => p.id);

				// Store teams in round result
				const resultJson =
					(round.resultJson as RoundResultJson) || ({} as RoundResultJson);
				resultJson.endgame = {
					teamA,
					teamB,
					splitAt: new Date(),
				};

				await roundRepo.setResult(round.id, resultJson);

				// Broadcast team split event
				await messageBroker.broadcastToGame(gameId, {
					type: "endgame_teams_split",
					gameId,
					roundId: round.id,
					payload: {
						teamA,
						teamB,
					},
					timestamp: new Date(),
				});

				return reply.code(200).send({ success: true, data: { teamA, teamB } });
			} catch (error) {
				console.error("Error splitting teams:", error);
				return reply.code(400).send({
					error: {
						code: "SPLIT_TEAMS_ERROR",
						message:
							error instanceof Error ? error.message : "Failed to split teams",
					},
				});
			}
		},
	);

	// Record endgame challenge result
	fastify.post<{ Params: { gameId: string }; Body: ResolveEndgameChallenge }>(
		"/games/:gameId/endgame/result",
		async (
			request: FastifyRequest<{
				Params: { gameId: string };
				Body: ResolveEndgameChallenge;
			}>,
			reply: FastifyReply,
		) => {
			try {
				const gameId = request.params.gameId;
				const body = request.body;

				const parsed = EndgameChallengeResultSchema.parse(body);

				const gameRepo = new GameRepository(fastify.prisma);
				const roundRepo = new RoundRepository(fastify.prisma);

				const round = await roundRepo.getLatestByGame(gameId);

				if (!round) {
					return reply.code(404).send({
						error: { code: "NOT_FOUND", message: "No active round" },
					});
				}

				// Eliminate losing team
				const losingTeamIds = parsed.losingTeamIds;

				for (const playerId of losingTeamIds) {
					await gameRepo.updatePlayerStatus(playerId, "outer");
				}

				// Update game status to finished
				const game = await gameRepo.update(gameId, { status: "finished" });

				// Broadcast game finished event
				await messageBroker.broadcastToGame(gameId, {
					type: "game_finished",
					gameId,
					roundId: round.id,
					payload: {
						winners: game,
					},
					timestamp: new Date(),
				});

				return reply.code(200).send({
					success: true,
					data: { message: "Game finished", game },
				});
			} catch (error) {
				console.error("Error recording endgame result:", error);
				return reply.code(400).send({
					error: {
						code: "ENDGAME_RESULT_ERROR",
						message:
							error instanceof Error
								? error.message
								: "Failed to record endgame result",
					},
				});
			}
		},
	);
}
