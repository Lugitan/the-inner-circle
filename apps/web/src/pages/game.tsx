import { useEffect } from "react";
import { useParams, useRouter } from "@tanstack/react-router";
import { useGameApi } from "@/hooks/use-game-api";
import { useGameStore } from "@/stores/game-store";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";

export function GamePage() {
	const router = useRouter();
	const { gameId } = useParams({ from: "/game/$gameId" });
	const { toast } = useToast();
	const { currentPlayer, setPlayers, players } = useGameStore();
	const { getGameData, getPlayers, startGame } = useGameApi();

	const gameQuery = getGameData(gameId);
	const playersQuery = getPlayers(gameId);

	const handleStartGame = async () => {
		try {
			const result = await startGame.mutateAsync(gameId);
			toast({
				title: "Game Started",
				description: "The game has begun! Redirecting to first round...",
			});
			// Redirect directly using the round ID from the response
			if (result.round?.id) {
				router.navigate({
					to: `/game/${gameId}/round/${result.round.id}`,
				});
			}
		} catch (error) {
			toast({
				title: "Error",
				description:
					error instanceof Error ? error.message : "Failed to start game",
				variant: "destructive",
			});
		}
	};

	const isHost = currentPlayer?.name === "Host";

	useEffect(() => {
		if (playersQuery.data) {
			setPlayers(playersQuery.data);
		}
	}, [playersQuery.data, setPlayers]);

	// Watch for game state changes and redirect when game starts (via polling)
	useEffect(() => {
		const game = gameQuery.data;
		if (game?.status === "running" && game?.currentRound?.id) {
			// Game has started, redirect to first round
			router.navigate({
				to: `/game/${gameId}/round/${game.currentRound.id}`,
			});
		}
	}, [gameQuery.data, gameId, router]);

	if (gameQuery.isLoading) {
		return (
			<div className="flex items-center justify-center min-h-screen">
				<div className="text-center">
					<p className="text-muted-foreground">Loading game...</p>
				</div>
			</div>
		);
	}

	const game = gameQuery.data;
	const playerCount = players.length;
	const inGameCount = players.filter((p) => p.status === "in").length;
	const minPlayers = 4;
	const targetPlayers = 25;

	return (
		<div className="min-h-screen bg-background p-4">
			<div className="max-w-6xl mx-auto">
				{/* Header */}
				<div className="mb-8">
					<div className="flex items-center justify-between mb-4">
						<div>
							<h1 className="text-3xl font-bold mb-2">
								{game?.title || "The Inner Circle"}
							</h1>
							<div className="flex items-center gap-4">
								<div className="flex items-center gap-2">
									<span className="text-sm text-muted-foreground">
										Game Code:
									</span>
									<code className="text-lg font-mono font-bold">
										{game?.gameCode || (game?.configJson as any)?.gameCode}
									</code>
									<Button
										size="sm"
										variant="ghost"
										onClick={() => {
											const code = game?.gameCode || (game?.configJson as any)?.gameCode;
											navigator.clipboard.writeText(code || "");
											toast({
												title: "Copied",
												description: "Game code copied to clipboard",
											});
										}}
									>
										Copy
									</Button>
								</div>
								<div className="flex items-center gap-2">
									<span className="text-sm text-muted-foreground">Status:</span>
									<Badge
										variant={game?.status === "lobby" ? "default" : "secondary"}
									>
										{game?.status || "Lobby"}
									</Badge>
								</div>
								
							</div>
						</div>
					</div>
				</div>

				<div className="grid md:grid-cols-3 gap-6">
					{/* Player List */}
					<div className="md:col-span-2">
						<Card>
							<CardHeader>
								<CardTitle>Players</CardTitle>
								<CardDescription>
									{inGameCount}/{targetPlayers} players in game
								</CardDescription>
							</CardHeader>
							<CardContent>
								{playersQuery.isLoading ? (
									<div className="text-center py-8 text-muted-foreground">
										Loading players...
									</div>
								) : players.length === 0 ? (
									<div className="text-center py-8 text-muted-foreground">
										No players joined yet
									</div>
								) : (
									<Table>
										<TableHeader>
											<TableRow>
												<TableHead>Name</TableHead>
												<TableHead>Status</TableHead>
												<TableHead className="text-right">Reentry</TableHead>
											</TableRow>
										</TableHeader>
										<TableBody>
											{players
												.sort((a, b) => {
													// Sort: in-game players first
													if (a.status !== b.status) {
														return a.status === "in" ? -1 : 1;
													}
													return a.name.localeCompare(b.name);
												})
												.map((player) => (
													<TableRow key={player.id}>
														<TableCell className="font-medium">
															{player.name}
															{player.id === currentPlayer?.id && (
																<Badge variant="outline" className="ml-2">
																	You
																</Badge>
															)}
														</TableCell>
														<TableCell>
															<Badge
																variant={
																	player.status === "in"
																		? "success"
																		: "secondary"
																}
															>
																{player.status === "in" ? "In" : "Outer"}
															</Badge>
														</TableCell>
														<TableCell className="text-right">
															{player.reentryAttempts}
														</TableCell>
													</TableRow>
												))}
										</TableBody>
									</Table>
								)}
							</CardContent>
						</Card>
					</div>

					{/* Game Info */}
					<div>
						<Card className="sticky top-4">
							<CardHeader>
								<CardTitle>Game Info</CardTitle>
							</CardHeader>
							<CardContent className="space-y-6">
								<div>
									<p className="text-sm text-muted-foreground mb-2">
										Player Count
									</p>
									<p className="text-3xl font-bold">
										{inGameCount}
										<span className="text-lg text-muted-foreground">
											/{targetPlayers}
										</span>
									</p>
								</div>

								<div>
									<p className="text-sm text-muted-foreground mb-2">Status</p>
									<div className="space-y-2">
										{playerCount < minPlayers ? (
											<div className="text-sm">
												<p className="text-muted-foreground mb-2">
													Waiting for at least {minPlayers} players...
												</p>
												<div className="bg-secondary rounded p-3">
													<p className="text-xs font-mono text-center">
														{game?.gameCode || (game?.configJson as any)?.gameCode}
													</p>
													<p className="text-xs text-center text-muted-foreground mt-2">
														Share this code with other players
													</p>
												</div>
											</div>
										) : playerCount < targetPlayers ? (
											<div className="text-sm">
												<p className="text-green-600 font-medium mb-2">
													Ready to start!
												</p>
												<p className="text-muted-foreground text-xs">
													Waiting for {targetPlayers - playerCount} more players
													or for host to start
												</p>
											</div>
										) : (
											<div className="text-sm">
												<p className="text-green-600 font-medium">Game Full</p>
												<p className="text-muted-foreground text-xs">
													All {targetPlayers} players ready. Waiting for host to
													start.
												</p>
											</div>
										)}
									</div>
								</div>

								{isHost && (
									<>
										<Button
											onClick={handleStartGame}
											disabled={startGame.isPending || playerCount < minPlayers}
											className="w-full bg-green-600 hover:bg-green-700 text-white"
										>
											{startGame.isPending ? "Starting..." : "Start Game"}
										</Button>
										{playerCount < minPlayers && (
											<p className="text-xs text-muted-foreground text-center">
												Need {minPlayers - playerCount} more players to start
											</p>
										)}
									</>
								)}

								<Button
									onClick={() => gameQuery.refetch()}
									disabled={gameQuery.isRefetching}
									variant="outline"
									className="w-full"
								>
									{gameQuery.isRefetching ? "Refreshing..." : "Refresh"}
								</Button>
							</CardContent>
						</Card>
					</div>
				</div>
			</div>
		</div>
	);
}
