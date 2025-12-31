import { useParams } from "@tanstack/react-router";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { useGameApi } from "@/hooks/use-game-api";
import { useRoundApi } from "@/hooks/use-round-api";
import { useToast } from "@/hooks/use-toast";
import { useGameStore } from "@/stores/game-store";

export function AdminPage() {
	const { gameId } = useParams({ from: "/admin/$gameId" });
	const { toast } = useToast();
	const { currentPlayer, players } = useGameStore();
	const { getGameData, getPlayers } = useGameApi();
	const { startRound } = useRoundApi();

	const gameQuery = getGameData(gameId);
	const playersQuery = getPlayers(gameId);

	const [confirmDialog, setConfirmDialog] = useState<{
		open: boolean;
		title: string;
		description: string;
		action: () => Promise<void>;
	} | null>(null);

	const game = gameQuery.data;
	const playerCount = players.length;
	const inGameCount = players.filter((p) => p.status === "in").length;

	// Check if current player is host (first player to create the game)
	// For now, we'll assume the current player is the host if they're in the game
	// In a real app, this would be stored on the server
	const isHost = currentPlayer && currentPlayer.id === players[0]?.id;

	if (!isHost) {
		return (
			<div className="min-h-screen bg-background p-4 flex items-center justify-center">
				<Card className="max-w-md">
					<CardHeader>
						<CardTitle>Access Denied</CardTitle>
						<CardDescription>
							Only the host can access this page
						</CardDescription>
					</CardHeader>
					<CardContent>
						<p className="text-sm text-muted-foreground">
							You are not the host of this game. Only the player who created the
							game can access the admin panel.
						</p>
					</CardContent>
				</Card>
			</div>
		);
	}

	const handleConfirmAction = async (
		title: string,
		description: string,
		action: () => Promise<void>,
	) => {
		setConfirmDialog({ open: true, title, description, action });
	};

	const executeConfirmedAction = async () => {
		if (!confirmDialog) return;

		try {
			await confirmDialog.action();
			toast({
				title: "Success",
				description: confirmDialog.title,
			});
			setConfirmDialog(null);
		} catch (error) {
			toast({
				title: "Error",
				description: error instanceof Error ? error.message : "Action failed",
				variant: "destructive",
			});
		}
	};

	const handleStartGame = () => {
		handleConfirmAction(
			"Start Game",
			"Are you sure you want to start the game?",
			async () => {
				await startRound.mutateAsync({ gameId });
			},
		);
	};

	return (
		<div className="min-h-screen bg-background p-4">
			<div className="max-w-6xl mx-auto">
				{/* Header */}
				<div className="mb-8">
					<h1 className="text-3xl font-bold mb-2">Admin Panel</h1>
					<Badge variant="outline">Host Controls</Badge>
				</div>

				<div className="grid md:grid-cols-3 gap-6">
					{/* Main Content */}
					<div className="md:col-span-2 space-y-6">
						{/* Game Overview */}
						<Card>
							<CardHeader>
								<CardTitle>Game Overview</CardTitle>
							</CardHeader>
							<CardContent className="space-y-4">
								<div className="grid grid-cols-2 gap-4">
									<div>
										<p className="text-sm text-muted-foreground">Game Code</p>
										<p className="text-xl font-mono font-bold">{game?.code}</p>
									</div>
									<div>
										<p className="text-sm text-muted-foreground">Game Title</p>
										<p className="text-lg font-semibold">{game?.title}</p>
									</div>
									<div>
										<p className="text-sm text-muted-foreground">Status</p>
										<Badge className="mt-1">{game?.status || "Lobby"}</Badge>
									</div>
									<div>
										<p className="text-sm text-muted-foreground">Players</p>
										<p className="text-lg font-semibold">
											{inGameCount}/{playerCount}
										</p>
									</div>
								</div>

								{playerCount < 4 && (
									<div className="bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800 p-3 rounded">
										<p className="text-sm text-yellow-800 dark:text-yellow-200">
											Need at least 4 players to start the game. Currently have{" "}
											{playerCount}.
										</p>
									</div>
								)}

								<Button
									onClick={handleStartGame}
									disabled={playerCount < 4 || startRound.isPending}
									className="w-full"
								>
									{startRound.isPending ? "Starting..." : "Start Game"}
								</Button>
							</CardContent>
						</Card>

						{/* Player Management */}
						<Card>
							<CardHeader>
								<CardTitle>Player Management</CardTitle>
								<CardDescription>
									{inGameCount} players in game, {playerCount - inGameCount}{" "}
									eliminated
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
												<TableHead>Reentry</TableHead>
												<TableHead className="text-right">Actions</TableHead>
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
																	You (Host)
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
														<TableCell>{player.reentryAttempts}</TableCell>
														<TableCell className="text-right">
															<Button
																size="sm"
																variant="ghost"
																disabled={game?.status !== "lobby"}
															>
																Remove
															</Button>
														</TableCell>
													</TableRow>
												))}
										</TableBody>
									</Table>
								)}
							</CardContent>
						</Card>
					</div>

					{/* Sidebar */}
					<div>
						<Card className="sticky top-4">
							<CardHeader>
								<CardTitle>Quick Stats</CardTitle>
							</CardHeader>
							<CardContent className="space-y-6">
								<div>
									<p className="text-sm text-muted-foreground mb-2">
										Total Players
									</p>
									<p className="text-3xl font-bold">{playerCount}</p>
								</div>

								<div>
									<p className="text-sm text-muted-foreground mb-2">
										Players In Game
									</p>
									<p className="text-3xl font-bold text-green-600">
										{inGameCount}
									</p>
								</div>

								<div>
									<p className="text-sm text-muted-foreground mb-2">
										Eliminated
									</p>
									<p className="text-3xl font-bold text-red-600">
										{playerCount - inGameCount}
									</p>
								</div>

								<Button
									variant="outline"
									className="w-full"
									onClick={() => gameQuery.refetch()}
									disabled={gameQuery.isRefetching}
								>
									{gameQuery.isRefetching ? "Refreshing..." : "Refresh"}
								</Button>
							</CardContent>
						</Card>
					</div>
				</div>

				{/* Confirmation Dialog */}
				<Dialog
					open={confirmDialog?.open || false}
					onOpenChange={(open) => {
						if (!open) setConfirmDialog(null);
					}}
				>
					<DialogContent>
						<DialogHeader>
							<DialogTitle>{confirmDialog?.title}</DialogTitle>
							<DialogDescription>
								{confirmDialog?.description}
							</DialogDescription>
						</DialogHeader>
						<DialogFooter>
							<Button
								variant="destructive"
								onClick={() => setConfirmDialog(null)}
							>
								Cancel
							</Button>
							<Button onClick={executeConfirmedAction}>Confirm</Button>
						</DialogFooter>
					</DialogContent>
				</Dialog>
			</div>
		</div>
	);
}
