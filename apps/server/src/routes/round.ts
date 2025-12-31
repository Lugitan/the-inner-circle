import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import {
	CreateRoundSchema,
	UpdateRoundStateSchema,
	type CreateRound,
	type UpdateRoundState,
} from "@repo/shared";
import { RoundRepository, GameRepository } from "@repo/db";
import seedrandom from "seedrandom";

export async function registerRoundRoutes(fastify: FastifyInstance) {
	// Create new round
	fastify.post<{ Params: { gameId: string }; Body: CreateRound }>(
		"/games/:gameId/rounds",
		async (
			request: FastifyRequest<{
				Params: { gameId: string };
				Body: CreateRound;
			}>,
			reply: FastifyReply,
		) => {
			try {
				const gameId = request.params.gameId;
				const body = request.body;

				CreateRoundSchema.parse(body);
				const roundRepo = new RoundRepository(fastify.prisma);
				const gameRepo = new GameRepository(fastify.prisma);

				// Verify game exists
				const game = await gameRepo.get(gameId);
				if (!game) {
					return reply.code(404).send({
						error: { code: "NOT_FOUND", message: "Game not found" },
					});
				}

				// Get latest round to compute next index
				const latest = await roundRepo.getLatestByGame(gameId);
				const nextIndex = latest ? latest.index + 1 : 0;

				// Generate seeded RNG
				const seed = seedrandom();
				const round = await roundRepo.create({
					gameId,
					index: nextIndex,
					seed: seed().toString(),
				});

				return reply.code(201).send({ success: true, data: round });
			} catch (error) {
				console.error("Error creating round:", error);
				return reply.code(400).send({
					error: {
						code: "CREATE_ROUND_ERROR",
						message:
							error instanceof Error ? error.message : "Failed to create round",
					},
				});
			}
		},
	);

	// Get round
	fastify.get<{ Params: { gameId: string; roundId: string } }>(
		"/games/:gameId/rounds/:roundId",
		async (
			request: FastifyRequest<{ Params: { gameId: string; roundId: string } }>,
			reply: FastifyReply,
		) => {
			try {
				const roundId = request.params.roundId;
				const repo = new RoundRepository(fastify.prisma);
				const round = await repo.get(roundId);

				if (!round) {
					return reply.code(404).send({
						error: { code: "NOT_FOUND", message: "Round not found" },
					});
				}

				return reply.code(200).send({ success: true, data: round });
			} catch (error) {
				return reply.code(500).send({
					error: {
						code: "GET_ROUND_ERROR",
						message: "Failed to get round",
					},
				});
			}
		},
	);

	// Update round state
	fastify.patch<{
		Params: { gameId: string; roundId: string };
		Body: UpdateRoundState;
	}>(
		"/games/:gameId/rounds/:roundId",
		async (
			request: FastifyRequest<{
				Params: { gameId: string; roundId: string };
				Body: UpdateRoundState;
			}>,
			reply: FastifyReply,
		) => {
			try {
				const roundId = request.params.roundId;
				const body = request.body;
				UpdateRoundStateSchema.parse(body);
				const repo = new RoundRepository(fastify.prisma);
				const round = await repo.updateState(roundId, body.state);

				return reply.code(200).send({ success: true, data: round });
			} catch (error) {
				return reply.code(500).send({
					error: {
						code: "UPDATE_ROUND_ERROR",
						message: "Failed to update round",
					},
				});
			}
		},
	);

	// List rounds for game
	fastify.get<{ Params: { gameId: string } }>(
		"/games/:gameId/rounds",
		async (
			request: FastifyRequest<{ Params: { gameId: string } }>,
			reply: FastifyReply,
		) => {
			try {
				const gameId = request.params.gameId;
				const repo = new RoundRepository(fastify.prisma);
				const rounds = await repo.getAllByGame(gameId);

				return reply.code(200).send({ success: true, data: rounds });
			} catch (error) {
				return reply.code(500).send({
					error: {
						code: "LIST_ROUNDS_ERROR",
						message: "Failed to list rounds",
					},
				});
			}
		},
	);
}
