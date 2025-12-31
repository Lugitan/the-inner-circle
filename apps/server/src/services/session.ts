import type { SessionData } from "@repo/shared";

const SESSION_COOKIE_NAME = "__tic_session";
const SESSION_MAX_AGE = 7 * 24 * 60 * 60; // 7 days

/**
 * Generate a 6-character alphanumeric game code
 */
export function generateGameCode(): string {
	const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
	let code = "";
	for (let i = 0; i < 6; i++) {
		code += chars.charAt(Math.floor(Math.random() * chars.length));
	}
	return code;
}

/**
 * Encode session data as JSON string
 */
export function encodeSessionData(data: SessionData): string {
	return Buffer.from(JSON.stringify(data)).toString("base64");
}

/**
 * Decode session data from base64 JSON string
 */
export function decodeSessionData(encoded: string): SessionData | null {
	try {
		const json = Buffer.from(encoded, "base64").toString("utf-8");
		return JSON.parse(json);
	} catch {
		return null;
	}
}

/**
 * Generate Set-Cookie header value
 */
export function generateSetCookieHeader(sessionData: SessionData): string {
	const encoded = encodeSessionData(sessionData);
	return `${SESSION_COOKIE_NAME}=${encoded}; Max-Age=${SESSION_MAX_AGE}; Path=/; HttpOnly; SameSite=Lax`;
}

/**
 * Extract session from cookie string
 */
export function extractSessionFromCookie(
	cookieHeader: string,
): SessionData | null {
	if (!cookieHeader) return null;

	const cookies = cookieHeader.split(";");
	for (const cookie of cookies) {
		const [name, value] = cookie.trim().split("=");
		if (name === SESSION_COOKIE_NAME && value) {
			return decodeSessionData(value);
		}
	}

	return null;
}

/**
 * Session store (in-memory for single server, upgrade to Redis for multi-server)
 */
export class SessionStore {
	private sessions: Map<string, SessionData> = new Map();

	set(playerId: string, data: SessionData): void {
		this.sessions.set(playerId, data);
	}

	get(playerId: string): SessionData | undefined {
		return this.sessions.get(playerId);
	}

	delete(playerId: string): void {
		this.sessions.delete(playerId);
	}

	getByGameCode(gameCode: string): SessionData[] {
		return Array.from(this.sessions.values()).filter(
			(session) => session.gameCode === gameCode,
		);
	}

	clear(): void {
		this.sessions.clear();
	}
}

export const globalSessionStore = new SessionStore();
