import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import {
	TieResultSchema,
	type StartCounting,
	type RoundEntity,
	type TieResultBody,
	type RoundResultJson,
} from "@repo/shared";
import { RoundRepository, VoteRepository, GameRepository } from "@repo/db";
import { runCountingPipeline } from "../services/counting";
import { messageBroker } from "../websocket/handler";

export async function registerCountingRoutes(fastify: FastifyInstance) {
	// Run counting pipeline
	fastify.post<{ Params: { gameId: string }; Body: StartCounting }>(
		"/games/:gameId/counting/count",
		async (
			request: FastifyRequest<{
				Params: { gameId: string };
				Body: StartCounting;
			}>,
			reply: FastifyReply,
		) => {
			try {
				const gameId = request.params.gameId;
				const body = request.body;

				const roundRepo = new RoundRepository(fastify.prisma);
				const voteRepo = new VoteRepository(fastify.prisma);

				// Get round
				const round = await roundRepo.get(body.roundId);

				if (!round) {
					return reply.code(404).send({
						error: { code: "NOT_FOUND", message: "Round not found" },
					});
				}

				if (round.state !== "voting") {
					return reply.code(400).send({
						error: {
							code: "INVALID_STATE",
							message: "Cannot count votes outside voting phase",
						},
					});
				}

				// Get votes for the round
				const votes = await voteRepo.getByRound(round.id);

				// Cast to RoundEntity type
				const roundEntity = round as unknown as RoundEntity;

				// Run counting pipeline
				const result = await runCountingPipeline(
					fastify.prisma,
					roundEntity,
					votes,
				);

				// Broadcast counting completed event
				await messageBroker.broadcastToGame(gameId, {
					type: "round_counted",
					gameId,
					roundId: round.id,
					payload: result,
					timestamp: new Date(),
				});

				return reply.code(200).send({ success: true, data: result });
			} catch (error) {
				console.error("Error running counting:", error);
				return reply.code(400).send({
					error: {
						code: "COUNTING_ERROR",
						message:
							error instanceof Error ? error.message : "Failed to run counting",
					},
				});
			}
		},
	);

	// Record physical tie result
	fastify.post<{ Params: { gameId: string }; Body: TieResultBody }>(
		"/games/:gameId/counting/tie-result",
		async (
			request: FastifyRequest<{
				Params: { gameId: string };
				Body: TieResultBody;
			}>,
			reply: FastifyReply,
		) => {
			try {
				const body = request.body;

				const parsed = TieResultSchema.parse(body);

				const roundRepo = new RoundRepository(fastify.prisma);
				const round = await roundRepo.get(body.roundId);

				if (!round) {
					return reply.code(404).send({
						error: { code: "NOT_FOUND", message: "Round not found" },
					});
				}

				// Store tie result (this would typically be stored in resultJson or a dedicated field)
				const resultJson =
					(round.resultJson as RoundResultJson) || ({} as RoundResultJson);
				resultJson.tieResult = {
					context: parsed.context,
					result: parsed.result,
					chosenId: parsed.chosenId,
					recordedAt: new Date(),
				};

				await roundRepo.setResult(round.id, resultJson);

				return reply.code(200).send({
					success: true,
					data: { message: "Tie result recorded" },
				});
			} catch (error) {
				console.error("Error recording tie result:", error);
				return reply.code(400).send({
					error: {
						code: "TIE_RESULT_ERROR",
						message:
							error instanceof Error
								? error.message
								: "Failed to record tie result",
					},
				});
			}
		},
	);

	// Finalize round and update player statuses
	fastify.patch<{ Params: { gameId: string; roundId: string } }>(
		"/games/:gameId/rounds/:roundId/finalize",
		async (
			request: FastifyRequest<{
				Params: { gameId: string; roundId: string };
			}>,
			reply: FastifyReply,
		) => {
			try {
				const gameId = request.params.gameId;
				const roundId = request.params.roundId;

				const roundRepo = new RoundRepository(fastify.prisma);
				const voteRepo = new VoteRepository(fastify.prisma);
				const gameRepo = new GameRepository(fastify.prisma);

				// Get round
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
							message: "Round must be in voting state to finalize",
						},
					});
				}

				// Get votes for the round
				const votes = await voteRepo.getByRound(roundId);

				// Cast to RoundEntity type
				const roundEntity = round as unknown as RoundEntity;

				// Run counting pipeline
				const result = await runCountingPipeline(
					fastify.prisma,
					roundEntity,
					votes,
				);

				// Update eliminated players' status to "outer"
				if (result.eliminated && result.eliminated.length > 0) {
					for (const eliminatedId of result.eliminated) {
						await gameRepo.updatePlayerStatus(eliminatedId, "outer");
					}
				}

				// Update round with results
				await roundRepo.setEliminated(roundId, result.eliminated || []);
				await roundRepo.setResult(roundId, result);
				await roundRepo.updateState(roundId, "results");

				// Broadcast elimination results
				await messageBroker.broadcastToGame(gameId, {
					type: "elimination_results",
					gameId,
					roundId,
					payload: {
						eliminated: result.eliminated || [],
						result: result,
						timestamp: new Date(),
					},
					timestamp: new Date(),
				});

				return reply.code(200).send({
					success: true,
					data: {
						round: await roundRepo.get(roundId),
						eliminated: result.eliminated || [],
						result,
					},
				});
			} catch (error) {
				console.error("Error finalizing round:", error);
				return reply.code(400).send({
					error: {
						code: "FINALIZATION_ERROR",
						message:
							error instanceof Error
								? error.message
								: "Failed to finalize round",
					},
				});
			}
		},
	);
}
