import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { CreateActionSchema, type CreateAction } from "@repo/shared";
import { OuterActionRepository, RoundRepository } from "@repo/db";
import { messageBroker } from "../websocket/handler";

export async function registerActionRoutes(fastify: FastifyInstance) {
	// Declare outer circle action
	fastify.post<{ Params: { gameId: string }; Body: CreateAction }>(
		"/games/:gameId/actions",
		async (
			request: FastifyRequest<{
				Params: { gameId: string };
				Body: CreateAction;
			}>,
			reply: FastifyReply,
		) => {
			try {
				const gameId = request.params.gameId;
				const body = request.body;

				const parsed = CreateActionSchema.parse(body);

				const roundRepo = new RoundRepository(fastify.prisma);
				const actionRepo = new OuterActionRepository(fastify.prisma);

				// Get current round
				const round = await roundRepo.getLatestByGame(gameId);

				if (!round) {
					return reply.code(404).send({
						error: { code: "NOT_FOUND", message: "No active round" },
					});
				}

				if (round.state !== "social") {
					return reply.code(400).send({
						error: {
							code: "INVALID_STATE",
							message: "Cannot declare action outside social phase",
						},
					});
				}

				// Check if actor already declared action this round (max 1 per round)
				const existingActions = await actionRepo.countByRoundAndActor(
					round.id,
					parsed.actorId,
				);

				if (existingActions > 0) {
					return reply.code(400).send({
						error: {
							code: "ACTION_LIMIT",
							message: "You have already declared an action this round",
						},
					});
				}

				const action = await actionRepo.create({
					roundId: round.id,
					actorId: parsed.actorId,
					type: parsed.type,
					targetId: parsed.targetId,
					payloadJson: parsed.payloadJson,
				});

				// Broadcast action declared event
				await messageBroker.broadcastToGame(gameId, {
					type: "action_declared",
					gameId,
					roundId: round.id,
					payload: {
						actionType: parsed.type,
						actorId: parsed.actorId,
						targetId: parsed.targetId,
					},
					timestamp: new Date(),
				});

				return reply.code(201).send({ success: true, data: action });
			} catch (error) {
				console.error("Error declaring action:", error);
				return reply.code(400).send({
					error: {
						code: "DECLARE_ACTION_ERROR",
						message:
							error instanceof Error
								? error.message
								: "Failed to declare action",
					},
				});
			}
		},
	);

	// Get actions for round
	fastify.get<{ Params: { gameId: string; roundId: string } }>(
		"/games/:gameId/actions/:roundId",
		async (
			request: FastifyRequest<{
				Params: { gameId: string; roundId: string };
			}>,
			reply: FastifyReply,
		) => {
			try {
				const roundId = request.params.roundId;
				const repo = new OuterActionRepository(fastify.prisma);
				const actions = await repo.getByRound(roundId);

				return reply.code(200).send({ success: true, data: actions });
			} catch (error) {
				return reply.code(500).send({
					error: {
						code: "GET_ACTIONS_ERROR",
						message: `Failed to get actions! + ${error}`,
					},
				});
			}
		},
	);
}
