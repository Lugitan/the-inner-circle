import { useMutation, useQuery } from "@tanstack/react-query";
import { useApi } from "./use-api";

export interface Vote {
	id: string;
	roundId: string;
	playerId: string;
	targetIds: string[];
	createdAt: string;
}

export interface SubmitVoteRequest {
	gameId: string;
	roundId: string;
	playerId: string;
	targetIds: string[];
}

export interface VoteResponse {
	success: boolean;
	data: Vote;
}

export interface VotesResponse {
	success: boolean;
	data: Vote[];
}

export const useVoteApi = () => {
	const { post, fetchApi } = useApi();

	const submitVote = useMutation({
		mutationFn: async (variables: SubmitVoteRequest) => {
			try {
				return await post<VoteResponse>(
					`/games/${variables.gameId}/votes/${variables.roundId}`,
					{
						voterId: variables.playerId,
						targets: variables.targetIds,
						honorCode: true,
					},
				);
			} catch (error) {
				if (error instanceof Error && error.message.includes("429")) {
					throw new Error(
						"Please wait before submitting again (1 vote per second)",
					);
				}
				throw error;
			}
		},
	});

	const getVotes = (gameId?: string, roundId?: string) => {
		return useQuery({
			queryKey: ["votes", gameId, roundId],
			queryFn: async () => {
				if (!gameId || !roundId)
					throw new Error("gameId and roundId are required");

				const response = await fetchApi(
					`/games/${gameId}/votes/${roundId}`,
					{ method: "GET" },
				);
				const data = (await response.json()) as VotesResponse;
				return data.data;
			},
			enabled: !!gameId && !!roundId,
			refetchInterval: 3000,
		});
	};

	return {
		submitVote,
		getVotes,
	};
};
