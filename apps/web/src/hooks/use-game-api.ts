import { useMutation, useQuery } from "@tanstack/react-query";
import type { GameEntity, PlayerEntity } from "@repo/shared";
import { useApi } from "./use-api";

export interface Game {
	id: string;
	gameCode: string;
	title: string;
	status: "lobby" | "round" | "finished";
	configJson: Record<string, unknown>;
	createdAt: string;
	updatedAt: string;
}

export interface Player {
	id: string;
	name: string;
	gameId: string;
	status: "in" | "outer";
	reentryAttempts: number;
	createdAt: string;
}

// Type adapters to convert API responses to entity types
const toGameEntity = (game: Game): GameEntity => {
	// Find the current (most recent) round if rounds exist
	const rounds = (game as any).rounds || [];
	const currentRound = rounds.length > 0
		? rounds.reduce((latest: any, round: any) =>
			!latest || round.index > latest.index ? round : latest, null)
		: undefined;

	return {
		id: game.id,
		code: game.gameCode,
		title: game.title,
		status: game.status as "lobby" | "running" | "counting" | "results" | "endgame" | "finished",
		configJson: game.configJson,
		createdAt: new Date(game.createdAt),
		updatedAt: new Date(game.updatedAt),
		currentRound,
	};
};

const toPlayerEntity = (player: Player): PlayerEntity => ({
	id: player.id,
	name: player.name,
	gameId: player.gameId,
	status: player.status,
	reentryAttempts: player.reentryAttempts,
	createdAt: new Date(player.createdAt),
});

const toPlayerEntities = (players: Player[]): PlayerEntity[] =>
	players.map(toPlayerEntity);

export interface GameResponse {
	success: boolean;
	data: Game;
}

export interface PlayersResponse {
	success: boolean;
	data: Player[];
}

interface JoinGameVariables {
	code: string;
	playerName: string;
}

interface UpdateGameVariables {
	gameId: string;
	updates: Partial<Game>;
}

// Default game configuration for new games
const DEFAULT_GAME_CONFIG = {
	players: {
		min: 4,
		max: 25,
	},
	location: "Online",
	roundDurationMinutes: 15,
	anonymity: false,
	hostCanViewVoteHistory: true,
	mustVoteNewPerson: {
		enabled: true,
		enforcement: "honor_code_checkbox" as const,
	},
};

export const useGameApi = () => {
	const { post, get, patch } = useApi();

	const createGame = useMutation({
		mutationFn: async (title: string = "Game") => {
			const response = await post<GameResponse>("/games", {
				title,
				configJson: DEFAULT_GAME_CONFIG,
			});
			// Preserve players array for host player ID extraction
			const rawData = response.data as any;
			return {
				...response,
				data: {
					...toGameEntity(response.data),
					players: rawData.players || [],
				},
			};
		},
	});

	const joinGame = useMutation({
		mutationFn: async (variables: JoinGameVariables) => {
			const response = await post<{
				success: boolean;
				data: {
					game: Game;
					player: Player;
					sessionData: {
						gameId: string;
						playerId: string;
						playerName: string;
						gameCode: string;
					};
				};
			}>("/games/join", {
				gameCode: variables.code,
				playerName: variables.playerName,
			});
			return {
				success: response.success,
				data: toGameEntity(response.data.game),
				playerId: response.data.player.id,
			};
		},
	});

	const getGameData = (gameId?: string) => {
		return useQuery({
			queryKey: ["game", gameId],
			queryFn: async () => {
				if (!gameId) throw new Error("gameId is required");
				const data = await get<GameResponse>(`/games/${gameId}`);
				return toGameEntity(data.data);
			},
			enabled: !!gameId,
			refetchInterval: 3000, // Poll every 3 seconds
			staleTime: 2000, // Data is fresh for 2 seconds
		});
	};

	const getPlayers = (gameId?: string) => {
		return useQuery({
			queryKey: ["players", gameId],
			queryFn: async () => {
				if (!gameId) throw new Error("gameId is required");
				const data = await get<PlayersResponse>(`/games/${gameId}/players`);
				return toPlayerEntities(data.data);
			},
			enabled: !!gameId,
			refetchInterval: 2000,
		});
	};

	const updateGame = useMutation({
		mutationFn: async (variables: UpdateGameVariables) => {
			const response = await patch<GameResponse>(`/games/${variables.gameId}`, variables.updates);
			return {
				...response,
				data: toGameEntity(response.data),
			};
		},
	});

	const cancelGame = useMutation({
		mutationFn: async (gameId: string) => {
			const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:3001";
			const response = await fetch(
				`${apiUrl}/games/${gameId}`,
				{
					method: "DELETE",
					credentials: "include",
				},
			);

			if (!response.ok) {
				const error = await response.json();
				throw new Error(
					error.error?.message || "Failed to cancel game",
				);
			}

			return await response.json();
		},
	});

	const startGame = useMutation({
		mutationFn: async (gameId: string) => {
			const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:3001";
			const response = await fetch(
				`${apiUrl}/games/${gameId}/start`,
				{
					method: "POST",
					credentials: "include",
				},
			);

			if (!response.ok) {
				const error = await response.json();
				throw new Error(
					error.error?.message || "Failed to start game",
				);
			}

			const data = await response.json();
			return {
				success: data.success,
				game: toGameEntity(data.data.game),
				round: data.data.round,
				message: data.data.message,
			};
		},
	});

	return {
		createGame,
		joinGame,
		getGameData,
		getPlayers,
		updateGame,
		cancelGame,
		startGame,
	};
};
