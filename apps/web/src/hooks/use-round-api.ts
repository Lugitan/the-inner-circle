import { useMutation, useQuery } from "@tanstack/react-query";
import { useApi } from "./use-api";

export interface Round {
	id: string;
	gameId: string;
	roundNumber: number;
	status: "social" | "voting" | "counting" | "results";
	seed: string;
	createdAt: string;
	updatedAt: string;
	resultJson?: Record<string, unknown>;
}

export interface RoundResponse {
	success: boolean;
	data: Round;
}

interface StartRoundVariables {
	gameId: string;
}

interface OpenVotingVariables {
	gameId: string;
	roundId: string;
}

interface CloseRoundVariables {
	gameId: string;
	roundId: string;
}

interface UpdateRoundStateVariables {
	gameId: string;
	roundId: string;
	state: string;
}

export const useRoundApi = () => {
	const { post, get, patch } = useApi();

	const startRound = useMutation({
		mutationFn: async (variables: StartRoundVariables) => {
			return post<RoundResponse>(`/games/${variables.gameId}/rounds`, {});
		},
	});

	const getRound = (gameId?: string, roundId?: string) => {
		return useQuery({
			queryKey: ["round", gameId, roundId],
			queryFn: async () => {
				if (!gameId) throw new Error("gameId is required");
				if (!roundId) throw new Error("roundId is required");
				const data = await get<RoundResponse>(`/games/${gameId}/rounds/${roundId}`);
				return data.data;
			},
			enabled: !!gameId && !!roundId,
			refetchInterval: 3000, // Poll every 3 seconds
			staleTime: 2000, // Data is fresh for 2 seconds
		});
	};

	const openVoting = useMutation({
		mutationFn: async (variables: OpenVotingVariables) => {
			return post<RoundResponse>(
				`/games/${variables.gameId}/rounds/${variables.roundId}/open-voting`,
				{},
			);
		},
	});

	const closeRound = useMutation({
		mutationFn: async (variables: CloseRoundVariables) => {
			return post<RoundResponse>(
				`/games/${variables.gameId}/rounds/${variables.roundId}/close`,
				{},
			);
		},
	});

	const updateRoundState = useMutation({
		mutationFn: async (variables: UpdateRoundStateVariables) => {
			return patch<RoundResponse>(
				`/games/${variables.gameId}/rounds/${variables.roundId}`,
				{ state: variables.state },
			);
		},
	});

	return {
		startRound,
		getRound,
		openVoting,
		closeRound,
		updateRoundState,
	};
};
