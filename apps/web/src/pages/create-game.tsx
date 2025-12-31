import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useGameApi } from "@/hooks/use-game-api";
import { useGameStore } from "@/stores/game-store";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";

export function CreateGamePage() {
	const router = useRouter();
	const { toast } = useToast();
	const { setCurrentGame, setCurrentPlayer } = useGameStore();
	const { createGame } = useGameApi();

	const [gameTitle, setGameTitle] = useState("");

	const handleCreateGame = async () => {
		try {
			const result = await createGame.mutateAsync(gameTitle || "Game");
			const gameData = result.data as any;

			// Find the host player from the returned players array
			const hostPlayer = gameData.players?.find(
				(p: any) => p.name === "Host"
			);

			setCurrentGame(gameData);
			setCurrentPlayer({
				id: hostPlayer?.id || "",
				name: "Host",
				gameId: gameData.id,
				status: "in",
				reentryAttempts: 0,
				createdAt: hostPlayer?.createdAt
					? new Date(hostPlayer.createdAt)
					: new Date(),
			});

			toast({
				title: "Game Created",
				description: `Game code: ${gameData.code || gameData.gameCode}`,
			});

			// Navigate to game page
			await router.navigate({ to: `/game/${gameData.id}` });
		} catch (error) {
			toast({
				title: "Error",
				description:
					error instanceof Error ? error.message : "Failed to create game",
				variant: "destructive",
			});
		}
	};

	return (
		<div className="min-h-screen bg-background flex items-center justify-center p-4">
			<div className="w-full max-w-md">
				<div className="text-center mb-8">
					<h1 className="text-4xl font-bold mb-2">The Inner Circle</h1>
					<p className="text-muted-foreground text-lg">
						Create a New Game
					</p>
				</div>

				<Card>
					<CardHeader>
						<CardTitle>Create Game</CardTitle>
						<CardDescription>
							Start a new game and invite other players
						</CardDescription>
					</CardHeader>
					<CardContent className="space-y-4">
						<div className="space-y-2">
							<label className="text-sm font-medium">
								Game Title (optional)
							</label>
							<Input
								placeholder="Enter game title"
								value={gameTitle}
								onChange={(e) => setGameTitle(e.target.value)}
								disabled={createGame.isPending}
							/>
						</div>
						<Button
							onClick={handleCreateGame}
							disabled={createGame.isPending}
							className="w-full"
						>
							{createGame.isPending ? "Creating..." : "Create Game"}
						</Button>
					</CardContent>
				</Card>

				<div className="mt-6 text-center text-sm text-muted-foreground">
					<p>
						After creating the game, you'll receive a 6-character code to share
						with other players.
					</p>
				</div>
			</div>
		</div>
	);
}
