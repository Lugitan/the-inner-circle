import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { GameEntity, PlayerEntity, RoundEntity } from "@repo/shared";

interface GameStore {
	currentGame: GameEntity | null;
	currentPlayer: PlayerEntity | null;
	currentRound: RoundEntity | null;
	players: PlayerEntity[];

	setCurrentGame: (game: GameEntity | null) => void;
	setCurrentPlayer: (player: PlayerEntity | null) => void;
	setCurrentRound: (round: RoundEntity | null) => void;
	setPlayers: (players: PlayerEntity[]) => void;
	updatePlayer: (player: PlayerEntity) => void;
	clearGame: () => void;
}

export const useGameStore = create<GameStore>()(
	persist(
		(set) => ({
			currentGame: null,
			currentPlayer: null,
			currentRound: null,
			players: [],

			setCurrentGame: (game) => set({ currentGame: game }),
			setCurrentPlayer: (player) => set({ currentPlayer: player }),
			setCurrentRound: (round) => set({ currentRound: round }),
			setPlayers: (players) => set({ players }),
			updatePlayer: (player) =>
				set((state) => ({
					players: state.players.map((p) => (p.id === player.id ? player : p)),
				})),
			clearGame: () =>
				set({
					currentGame: null,
					currentPlayer: null,
					currentRound: null,
					players: [],
				}),
		}),
		{
			name: "game-store",
			partialize: (state) => ({
				currentGame: state.currentGame,
				currentPlayer: state.currentPlayer,
			}),
		},
	),
);
