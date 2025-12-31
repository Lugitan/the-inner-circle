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

export function LobbyPage() {
	const router = useRouter();
	const { toast } = useToast();
	const { currentGame, setCurrentGame, setCurrentPlayer, clearGame } = useGameStore();
	const { joinGame } = useGameApi();

	const [joinCode, setJoinCode] = useState("");
	const [playerName, setPlayerName] = useState("");

	const handleReenterGame = async () => {
		if (!currentGame) return;

		try {
			// Navigate back to the game
			await router.navigate({ to: `/game/${currentGame.id}` });
			toast({
				title: "Welcome Back",
				description: "You've re-entered the game",
			});
		} catch (error) {
			toast({
				title: "Error",
				description: "Failed to re-enter game",
				variant: "destructive",
			});
		}
	};

	const handleLeaveGame = () => {
		clearGame();
		toast({
			title: "Left Game",
			description: "You've left the game session",
		});
	};

	const handleJoinGame = async () => {
		if (!joinCode.trim() || !playerName.trim()) {
			toast({
				title: "Error",
				description: "Please enter both game code and player name",
			});
			return;
		}

		try {
			const result = await joinGame.mutateAsync({
				code: joinCode.toUpperCase(),
				playerName,
			});
			const gameData = result.data;
			const playerId = result.playerId;

			setCurrentGame(gameData);
			setCurrentPlayer({
				id: playerId,
				name: playerName,
				gameId: gameData.id,
				status: "in",
				reentryAttempts: 0,
				createdAt: new Date(),
			});

			// Navigate to game page
			await router.navigate({ to: `/game/${gameData.id}` });
		} catch (error) {
			toast({
				title: "Error",
				description:
					error instanceof Error ? error.message : "Failed to join game",
			});
		}
	};

	return (
		<div className="min-h-screen bg-background flex items-center justify-center p-4">
			<div className="w-full max-w-md">
				<div className="text-center mb-8">
					<h1 className="text-4xl font-bold mb-2">The Inner Circle</h1>
					<p className="text-muted-foreground text-lg">
						Multiplayer Voting Game
					</p>
				</div>

				{/* Re-enter Game Card */}
				{currentGame && (
					<Card className="mb-6 border-green-200 bg-green-50">
						<CardHeader>
							<CardTitle className="text-green-900">Active Game Detected</CardTitle>
							<CardDescription className="text-green-800">
								You have an active game:{" "}
								<span className="font-mono font-bold">{currentGame.title}</span>
							</CardDescription>
						</CardHeader>
						<CardContent className="space-y-3">
							<Button
								onClick={handleReenterGame}
								className="w-full bg-green-600 hover:bg-green-700 text-white"
							>
								Re-enter Game
							</Button>
							<Button
								onClick={handleLeaveGame}
								variant="outline"
								className="w-full text-green-700 border-green-200 hover:bg-green-100"
							>
								Leave Game
							</Button>
						</CardContent>
					</Card>
				)}

				<Card>
					<CardHeader>
						<CardTitle>Join Game</CardTitle>
						<CardDescription>Join an existing game</CardDescription>
					</CardHeader>
					<CardContent className="space-y-4">
						<div className="space-y-2">
							<label className="text-sm font-medium">Game Code</label>
							<Input
								placeholder="Enter game code"
								value={joinCode}
								onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
								maxLength={6}
								disabled={joinGame.isPending}
								className="font-mono uppercase"
							/>
						</div>
						<div className="space-y-2">
							<label className="text-sm font-medium">Your Name</label>
							<Input
								placeholder="Enter your name"
								value={playerName}
								onChange={(e) => setPlayerName(e.target.value)}
								disabled={joinGame.isPending}
							/>
						</div>
						<Button
							onClick={handleJoinGame}
							disabled={joinGame.isPending}
							className="w-full"
						>
							{joinGame.isPending ? "Joining..." : "Join Game"}
						</Button>
					</CardContent>
				</Card>

				<div className="mt-6 text-center text-sm text-muted-foreground space-y-2">
					<p>Need help? Ask the host for the 6-character game code to join.</p>
					<p>
						Or{" "}
						<button
							onClick={() => router.navigate({ to: "/create-game" })}
							className="text-primary hover:underline font-medium"
						>
							create a new game
						</button>
					</p>
				</div>
			</div>
		</div>
	);
}
