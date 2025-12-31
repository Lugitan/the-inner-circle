import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { ReentryDecisionRepository, RoundRepository } from "@repo/db";
import {
	CreateReentryDecisionSchema,
	SetChosenReentrySchema,
	type CreateReentryDecision,
	type SetChosenReentry,
} from "@repo/shared";
import { messageBroker } from "../websocket/handler";

export async function registerReentryRoutes(fastify: FastifyInstance) {
	// Create reentry decision (after challenges are resolved)
	fastify.post<{
		Params: { gameId: string };
		Body: CreateReentryDecision;
	}>(
		"/games/:gameId/reentry/decide",
		async (
			request: FastifyRequest<{
				Params: { gameId: string };
				Body: CreateReentryDecision;
			}>,
			reply: FastifyReply,
		) => {
			try {
				const gameId = request.params.gameId;
				const body = request.body;

				// Validate body against schema
				const validatedBody = CreateReentryDecisionSchema.parse(body);

				const roundRepo = new RoundRepository(fastify.prisma);
				const reentryRepo = new ReentryDecisionRepository(fastify.prisma);

				const round = await roundRepo.get(validatedBody.roundId);

				if (!round) {
					return reply.code(404).send({
						error: { code: "NOT_FOUND", message: "Round not found" },
					});
				}

				// Create reentry decision
				const decision = await reentryRepo.create({
					roundId: round.id,
					qualifiedIds: validatedBody.qualifiedIds,
					method: validatedBody.method,
				});

				// Broadcast reentry decision created event
				await messageBroker.broadcastToGame(gameId, {
					type: "reentry_candidates",
					gameId,
					roundId: round.id,
					payload: {
						qualifiedIds: validatedBody.qualifiedIds,
						method: validatedBody.method,
					},
					timestamp: new Date(),
				});

				return reply.code(201).send({ success: true, data: decision });
			} catch (error) {
				console.error("Error creating reentry decision:", error);
				return reply.code(400).send({
					error: {
						code: "REENTRY_DECISION_ERROR",
						message:
							error instanceof Error
								? error.message
								: "Failed to create reentry decision",
					},
				});
			}
		},
	);

	// Set chosen reentry player
	fastify.post<{
		Params: { gameId: string; roundId: string };
		Body: SetChosenReentry;
	}>(
		"/games/:gameId/reentry/:roundId/set-chosen",
		async (
			request: FastifyRequest<{
				Params: { gameId: string; roundId: string };
				Body: SetChosenReentry;
			}>,
			reply: FastifyReply,
		) => {
			try {
				const roundId = request.params.roundId;
				const gameId = request.params.gameId;
				const body = request.body;

				// Validate body against schema
				const validatedBody = SetChosenReentrySchema.parse(body);

				const repo = new ReentryDecisionRepository(fastify.prisma);
				const decision = await repo.setChosen(roundId, validatedBody.chosenId);

				// Broadcast reentry decision event
				await messageBroker.broadcastToGame(gameId, {
					type: "reentry_decided",
					gameId,
					roundId,
					payload: {
						chosenId: validatedBody.chosenId,
					},
					timestamp: new Date(),
				});

				return reply.code(200).send({ success: true, data: decision });
			} catch (error) {
				return reply.code(500).send({
					error: {
						code: "SET_CHOSEN_ERROR",
						message: "Failed to set chosen player",
					},
				});
			}
		},
	);

	// Get reentry decision for round
	fastify.get<{ Params: { gameId: string; roundId: string } }>(
		"/games/:gameId/reentry/:roundId",
		async (
			request: FastifyRequest<{
				Params: { gameId: string; roundId: string };
			}>,
			reply: FastifyReply,
		) => {
			try {
				const roundId = request.params.roundId;
				const repo = new ReentryDecisionRepository(fastify.prisma);
				const decision = await repo.getByRound(roundId);

				if (!decision) {
					return reply.code(404).send({
						error: {
							code: "NOT_FOUND",
							message: "No reentry decision for this round",
						},
					});
				}

				return reply.code(200).send({ success: true, data: decision });
			} catch (error) {
				return reply.code(500).send({
					error: {
						code: "GET_DECISION_ERROR",
						message: "Failed to get reentry decision",
					},
				});
			}
		},
	);
}
