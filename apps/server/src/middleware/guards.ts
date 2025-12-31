import type { FastifyRequest, FastifyReply } from "fastify";
import type { PrismaClient } from "@repo/db";
import { GameRepository } from "@repo/db";
import { requireGameSession } from "./session";
import type {
	FastifyRequestWithSession,
	GameAndStringParams,
} from "@repo/shared";

/**
 * Guard: Moderator must be from outer circle
 * Validates that a player attempting to moderate a challenge is in outer circle status
 */
export async function requireModeratorGuard(
	prisma: PrismaClient,
	moderatorId: string,
	gameId: string,
): Promise<void> {
	const gameRepo = new GameRepository(prisma);

	// Get the player record
	const players = await gameRepo.getPlayers(gameId);
	const moderator = players.find((p) => p.id === moderatorId);

	if (!moderator) {
		throw new Error("MODERATOR_NOT_FOUND: Player not found in game");
	}

	if (moderator.status !== "outer") {
		throw new Error(
			"FORBIDDEN_MODERATOR: Only outer circle players can moderate challenges",
		);
	}
}

/**
 * Prehandler guard: Check moderator status
 * Use this as preHandler before challenge routes
 */
export function createModeratorGuard(prisma: PrismaClient) {
	return async (
		request: FastifyRequest<{ Params: GameAndStringParams }>,
		reply: FastifyReply,
	) => {
		try {
			const gameId = (request.params as GameAndStringParams).gameId;
			const body = (request.body as Record<string, unknown>) || {};

			if ((body as Record<string, unknown>).moderatorId) {
				await requireModeratorGuard(
					prisma,
					(body as Record<string, unknown>).moderatorId as string,
					gameId,
				);
			}

			// Store validated moderator in request
			(request as FastifyRequestWithSession).validatedModerator = (
				body as Record<string, unknown>
			).moderatorId as string;
		} catch (error) {
			const message = error instanceof Error ? error.message : "Unknown error";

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

			throw error;
		}
	};
}

/**
 * Guard: Verify challenge initiator has valid session
 */
export function requireValidChallengeInitiator(
	request: FastifyRequest,
	gameId: string,
	initiatorId: string,
): void {
	const session = requireGameSession(request, gameId);

	if (session.playerId !== initiatorId) {
		throw new Error("UNAUTHORIZED: Only the challenge initiator can start it");
	}
}
