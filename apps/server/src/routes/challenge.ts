import { ChallengeAttemptRepository, RoundRepository } from "@repo/db";
import {
	ChallengeDecideSchema,
	type ResolveChallenge,
	type StartChallenge,
	StartChallengeSchema,
} from "@repo/shared";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { createModeratorGuard } from "../middleware/guards";
import { messageBroker } from "../websocket/handler";

export async function registerChallengeRoutes(fastify: FastifyInstance) {
	// Create moderator guard with prisma
	const moderatorGuard = createModeratorGuard(fastify.prisma);

	// Start challenge with moderator verification
	fastify.post<{ Params: { gameId: string }; Body: StartChallenge }>(
		"/games/:gameId/challenges/start",
		{ preHandler: moderatorGuard },
		async (
			request: FastifyRequest<{
				Params: { gameId: string };
				Body: StartChallenge;
			}>,
			reply: FastifyReply,
		) => {
			try {
				const gameId = request.params.gameId;
				const body = request.body;

				const parsed = StartChallengeSchema.parse(body);

				// Moderator already validated by guard
				const roundRepo = new RoundRepository(fastify.prisma);
				const challengeRepo = new ChallengeAttemptRepository(fastify.prisma);

				// Get current round
				const round = await roundRepo.getLatestByGame(gameId);

				if (!round) {
					return reply.code(404).send({
						error: { code: "NOT_FOUND", message: "No active round" },
					});
				}

				const challenge = await challengeRepo.create({
					roundId: round.id,
					challengeId: parsed.challengeId,
					mode: parsed.mode,
					startedById: parsed.startedById,
					moderatorId: parsed.moderatorId,
					targetId: parsed.targetId,
				});

				// Broadcast challenge started event
				await messageBroker.broadcastToGame(gameId, {
					type: "challenge_started",
					gameId,
					roundId: round.id,
					payload: {
						challengeId: parsed.challengeId,
						mode: parsed.mode,
						moderatorId: parsed.moderatorId,
						targetId: parsed.targetId,
					},
					timestamp: new Date(),
				});

				return reply.code(201).send({ success: true, data: challenge });
			} catch (error) {
				console.error("Error starting challenge:", error);
				const message = error instanceof Error ? error.message : "";

				// Handle specific errors
				if (message.includes("FORBIDDEN_MODERATOR")) {
					return reply.code(403).send({
						error: {
							code: "FORBIDDEN_MODERATOR",
							message:
								"Only outer circle players can moderate challenges. Selected player is still in the game.",
						},
					});
				}

				if (message.includes("MODERATOR_NOT_FOUND")) {
					return reply.code(404).send({
						error: {
							code: "MODERATOR_NOT_FOUND",
							message: "Selected moderator not found in game",
						},
					});
				}

				return reply.code(400).send({
					error: {
						code: "START_CHALLENGE_ERROR",
						message:
							error instanceof Error
								? error.message
								: "Failed to start challenge",
					},
				});
			}
		},
	);

	// Decide challenge (moderator approves/rejects)
	fastify.post<{
		Params: { gameId: string; attemptId: string };
		Body: ResolveChallenge;
	}>(
		"/games/:gameId/challenges/:attemptId/decide",
		async (
			request: FastifyRequest<{
				Params: { gameId: string; attemptId: string };
				Body: ResolveChallenge;
			}>,
			reply: FastifyReply,
		) => {
			try {
				const attemptId = request.params.attemptId;
				const gameId = request.params.gameId;
				const body = request.body;

				const parsed = ChallengeDecideSchema.parse(body);

				const repo = new ChallengeAttemptRepository(fastify.prisma);
				const challenge = await repo.decide(attemptId, parsed.status);

				// Broadcast challenge decision event
				await messageBroker.broadcastToGame(gameId, {
					type: "challenge_decided",
					gameId,
					roundId: challenge.roundId,
					payload: {
						attemptId,
						status: parsed.status,
						moderatorId: challenge.moderatorId,
					},
					timestamp: new Date(),
				});

				return reply.code(200).send({ success: true, data: challenge });
			} catch (error) {
				console.error("Error deciding challenge:", error);
				return reply.code(400).send({
					error: {
						code: "DECIDE_CHALLENGE_ERROR",
						message:
							error instanceof Error
								? error.message
								: "Failed to decide challenge",
					},
				});
			}
		},
	);

	// Get challenges for round
	fastify.get<{ Params: { gameId: string; roundId: string } }>(
		"/games/:gameId/challenges/:roundId",
		async (
			request: FastifyRequest<{
				Params: { gameId: string; roundId: string };
			}>,
			reply: FastifyReply,
		) => {
			try {
				const roundId = request.params.roundId;
				const repo = new ChallengeAttemptRepository(fastify.prisma);
				const challenges = await repo.getByRound(roundId);

				return reply.code(200).send({ success: true, data: challenges });
			} catch (error) {
				return reply.code(500).send({
					error: {
						code: "GET_CHALLENGES_ERROR",
						message: `Failed to get challenges! ${error}`,
					},
				});
			}
		},
	);
}
