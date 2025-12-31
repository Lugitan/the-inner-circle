import { useEffect, useRef } from "react";
import { useRouter } from "@tanstack/react-router";
import { useGameStore } from "@/stores/game-store";
import { useGameApi } from "@/hooks/use-game-api";
import type { SessionData } from "@repo/shared";

const SESSION_COOKIE_NAME = "__tic_session";

/**
 * Decode session data from base64 JSON string
 */
function decodeSessionData(encoded: string): SessionData | null {
	try {
		const json = Buffer.from(encoded, "base64").toString("utf-8");
		return JSON.parse(json);
	} catch {
		return null;
	}
}

/**
 * Extract session from cookie string
 */
function extractSessionFromCookie(cookieHeader: string): SessionData | null {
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
 * Hook to restore user session from cookies on app load
 * Automatically navigates to the game if a valid session exists
 */
export function useSessionRestore() {
	const router = useRouter();
	const { setCurrentGame, setCurrentPlayer } = useGameStore();
	const { getGameData } = useGameApi();
	const restoredRef = useRef(false);

	useEffect(() => {
		// Only run once per app lifecycle
		if (restoredRef.current) return;
		restoredRef.current = true;

		const restoreSession = async () => {
			// Extract session from cookies
			const sessionData = extractSessionFromCookie(document.cookie);

			if (!sessionData) {
				// No session found, user starts fresh
				return;
			}

			try {
				const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:3001";
				// Fetch full game data from API
				const gameResponse = await fetch(
					`${apiUrl}/games/${sessionData.gameId}`,
					{
						credentials: "include",
					},
				);

				if (!gameResponse.ok) {
					// Session is invalid or game no longer exists
					return;
				}

				const gameData = await gameResponse.json();

				if (!gameData.success || !gameData.data) {
					return;
				}

				// Transform API response to GameEntity
				const game = gameData.data;
				const gameEntity = {
					id: game.id,
					code: game.gameCode || game.code,
					title: game.title,
					status: game.status,
					configJson: game.configJson,
					createdAt: new Date(game.createdAt),
					updatedAt: new Date(game.updatedAt),
				};

				// Fetch player data
				const playersResponse = await fetch(
					`${apiUrl}/games/${sessionData.gameId}/players`,
					{
						credentials: "include",
					},
				);

				if (!playersResponse.ok) {
					return;
				}

				const playersData = await playersResponse.json();

				if (!playersData.success || !playersData.data) {
					return;
				}

				// Find current player in the list
				const currentPlayerData = playersData.data.find(
					(p: any) => p.id === sessionData.playerId,
				);

				if (!currentPlayerData) {
					return;
				}

				const playerEntity = {
					id: currentPlayerData.id,
					name: currentPlayerData.name,
					gameId: currentPlayerData.gameId,
					status: currentPlayerData.status,
					reentryAttempts: currentPlayerData.reentryAttempts,
					createdAt: new Date(currentPlayerData.createdAt),
				};

				// Restore store state
				setCurrentGame(gameEntity);
				setCurrentPlayer(playerEntity);

				// Navigate to game page
				await router.navigate({ to: `/game/${sessionData.gameId}` });
			} catch (error) {
				console.error("Failed to restore session:", error);
				// Session restoration failed, user starts fresh
			}
		};

		restoreSession();
	}, []);
}
