import { useMutation, useQuery } from "@tanstack/react-query";
import { useApi } from "./use-api";

export interface OuterAction {
	id: string;
	roundId: string;
	playerId: string;
	actionType:
		| "block"
		| "protect"
		| "assign_task"
		| "prophecy"
		| "mini_challenge";
	targetId: string;
	data?: Record<string, unknown>;
	createdAt: string;
}

export interface DeclareActionVariables {
	gameId: string;
	roundId: string;
	playerId: string;
	actionType:
		| "block"
		| "protect"
		| "assign_task"
		| "prophecy"
		| "mini_challenge";
	targetId: string;
	data?: Record<string, unknown>;
}

export interface ActionResponse {
	success: boolean;
	data: OuterAction;
}

export interface ActionsResponse {
	success: boolean;
	data: OuterAction[];
}

export const useOuterActionsApi = () => {
	const { post, get } = useApi();

	const declareAction = useMutation({
		mutationFn: async (variables: DeclareActionVariables) => {
			return post<ActionResponse>(`/games/${variables.gameId}/actions`, {
				roundId: variables.roundId,
				playerId: variables.playerId,
				actionType: variables.actionType,
				targetId: variables.targetId,
				data: variables.data || {},
			});
		},
	});

	const getActionsForRound = (gameId?: string, roundId?: string) => {
		return useQuery({
			queryKey: ["actions", gameId, roundId],
			queryFn: async () => {
				if (!gameId || !roundId)
					throw new Error("gameId and roundId are required");

				const response = await get<ActionsResponse>(
					`/games/${gameId}/actions/${roundId}`,
				);
				return response.data;
			},
			enabled: !!gameId && !!roundId,
			refetchInterval: 3000, // Poll every 3 seconds
			staleTime: 2000, // Data is fresh for 2 seconds
		});
	};

	return {
		declareAction,
		getActionsForRound,
	};
};
