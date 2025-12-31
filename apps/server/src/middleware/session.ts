import type { FastifyRequest, FastifyReply } from "fastify";
import { extractSessionFromCookie } from "../services/session";
import type { SessionData, FastifyRequestWithSession } from "@repo/shared";

/**
 * Extract session from cookies and make available in request
 * Register this as a preHandler hook in Fastify
 */
export async function sessionMiddleware(
	request: FastifyRequest,
	_reply: FastifyReply,
) {
	const cookieHeader = request.headers.cookie || "";
	const session = extractSessionFromCookie(cookieHeader);

	(request as FastifyRequestWithSession).session = session;
}

/**
 * Guard: Require valid session
 */
export function requireSession(request: FastifyRequest): SessionData {
	const session = (request as FastifyRequestWithSession).session;

	if (!session) {
		throw new Error("UNAUTHORIZED: No session found");
	}

	return session;
}

/**
 * Guard: Require player to be in the game
 * Verifies session gameId matches route gameId
 */
export function requireGameSession(
	request: FastifyRequest,
	expectedGameId: string,
): SessionData {
	const session = requireSession(request);

	if (session.gameId !== expectedGameId) {
		throw new Error("FORBIDDEN: Player not in this game");
	}

	return session;
}
