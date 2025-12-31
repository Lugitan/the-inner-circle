import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import {
	SubmitVoteForRoundSchema,
	type SubmitVoteForRound,
} from "@repo/shared";
import { VoteRepository, RoundRepository } from "@repo/db";
import { messageBroker } from "../websocket/handler";

export async function registerVoteRoutes(fastify: FastifyInstance) {
	// Submit vote for round
	fastify.post<{
		Params: { gameId: string; roundId: string };
		Body: SubmitVoteForRound;
	}>(
		"/games/:gameId/votes/:roundId",
		async (
			request: FastifyRequest<{
				Params: { gameId: string; roundId: string };
				Body: SubmitVoteForRound;
			}>,
			reply: FastifyReply,
		) => {
			try {
				const gameId = request.params.gameId;
				const roundId = request.params.roundId;
				const body = request.body;

				const parsed = SubmitVoteForRoundSchema.parse({
					...body,
					roundId, // Add roundId from URL params
				});

				const roundRepo = new RoundRepository(fastify.prisma);
				const voteRepo = new VoteRepository(fastify.prisma);

				// Verify round exists and is in voting state
				const round = await roundRepo.get(roundId);

				if (!round) {
					return reply.code(404).send({
						error: { code: "NOT_FOUND", message: "Round not found" },
					});
				}

				if (round.state !== "voting") {
					return reply.code(400).send({
						error: {
							code: "INVALID_STATE",
							message: "Round is not in voting state",
						},
					});
				}

				const vote = await voteRepo.create({
					roundId,
					voterId: parsed.voterId,
					targets: parsed.targets,
					honorCode: parsed.honorCode,
				});

				// Broadcast vote submitted event
				await messageBroker.broadcastToGame(gameId, {
					type: "vote_submitted",
					gameId,
					roundId,
					payload: {
						voterId: parsed.voterId,
						timestamp: new Date(),
					},
					timestamp: new Date(),
				});

				return reply.code(201).send({ success: true, data: vote });
			} catch (error) {
				console.error("Error submitting vote:", error);
				return reply.code(400).send({
					error: {
						code: "SUBMIT_VOTE_ERROR",
						message:
							error instanceof Error ? error.message : "Failed to submit vote",
					},
				});
			}
		},
	);

	// Get votes for round
	fastify.get<{ Params: { gameId: string; roundId: string } }>(
		"/games/:gameId/votes/:roundId",
		async (
			request: FastifyRequest<{
				Params: { gameId: string; roundId: string };
			}>,
			reply: FastifyReply,
		) => {
			try {
				const roundId = request.params.roundId;
				const repo = new VoteRepository(fastify.prisma);
				const votes = await repo.getByRound(roundId);

				return reply.code(200).send({ success: true, data: votes });
			} catch (error) {
				return reply.code(500).send({
					error: {
						code: "GET_VOTES_ERROR",
						message: "Failed to get votes",
					},
				});
			}
		},
	);
}
