import { useState, useEffect } from "react";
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
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useApi } from "@/hooks/use-api";
import { useGameApi } from "@/hooks/use-game-api";

interface GameWithPlayers {
	id: string;
	code: string;
	title: string;
	status: string;
	createdAt: string;
	playerCount: number;
}

interface DashboardStats {
	totalGames: number;
	activeGames: number;
	totalPlayers: number;
	gamesByStatus: Record<string, number>;
}

export function DashboardPage() {
	const { get } = useApi();
	const { toast } = useToast();
	const { cancelGame } = useGameApi();
	const [games, setGames] = useState<GameWithPlayers[]>([]);
	const [stats, setStats] = useState<DashboardStats>({
		totalGames: 0,
		activeGames: 0,
		totalPlayers: 0,
		gamesByStatus: {},
	});
	const [loading, setLoading] = useState(true);
	const [cancellingGameId, setCancellingGameId] = useState<string | null>(null);

	const loadGames = async () => {
		try {
			setLoading(true);
			// Fetch all games
			const gamesResponse = await get<{ success: boolean; data: any[] }>(
				"/games",
			);
			const allGames = gamesResponse.data;

			// Fetch player counts for each game
			const gamesWithPlayers: GameWithPlayers[] = await Promise.all(
				allGames.map(async (game) => {
					try {
						const playersResponse = await get<{
							success: boolean;
							data: any[];
						}>(`/games/${game.id}/players`);
						return {
							id: game.id,
							code: game.configJson?.gameCode || "N/A",
							title: game.title,
							status: game.status,
							createdAt: game.createdAt,
							playerCount: playersResponse.data.length,
						};
					} catch {
						return {
							id: game.id,
							code: game.configJson?.gameCode || "N/A",
							title: game.title,
							status: game.status,
							createdAt: game.createdAt,
							playerCount: 0,
						};
					}
				}),
			);

			setGames(gamesWithPlayers);

			// Calculate statistics
			const gamesByStatus: Record<string, number> = {};
			let totalPlayers = 0;

			gamesWithPlayers.forEach((game) => {
				gamesByStatus[game.status] = (gamesByStatus[game.status] || 0) + 1;
				totalPlayers += game.playerCount;
			});

			const activeGames = gamesWithPlayers.filter(
				(g) => g.status !== "lobby" && g.status !== "finished",
			).length;

			setStats({
				totalGames: allGames.length,
				activeGames,
				totalPlayers,
				gamesByStatus,
			});
		} catch (error) {
			console.error("Error loading games:", error);
		} finally {
			setLoading(false);
		}
	};

	const handleCancelGame = async (gameId: string, gameTitle: string) => {
		const confirmed = confirm(
			`Are you sure you want to cancel "${gameTitle}"? This will delete the game and all associated data.`,
		);

		if (!confirmed) return;

		try {
			setCancellingGameId(gameId);
			await cancelGame.mutateAsync(gameId);

			toast({
				title: "Game Cancelled",
				description: `"${gameTitle}" has been cancelled and deleted`,
			});

			// Reload games after cancellation
			await loadGames();
		} catch (error) {
			toast({
				title: "Error",
				description:
					error instanceof Error ? error.message : "Failed to cancel game",
				variant: "destructive",
			});
		} finally {
			setCancellingGameId(null);
		}
	};

	useEffect(() => {
		loadGames();
		const interval = setInterval(loadGames, 3000); // Refresh every 3 seconds
		return () => clearInterval(interval);
	}, []);

	const getStatusColor = (status: string) => {
		switch (status) {
			case "lobby":
				return "bg-yellow-100 text-yellow-800";
			case "running":
				return "bg-green-100 text-green-800";
			case "counting":
				return "bg-blue-100 text-blue-800";
			case "results":
				return "bg-purple-100 text-purple-800";
			case "endgame":
				return "bg-red-100 text-red-800";
			case "finished":
				return "bg-gray-100 text-gray-800";
			default:
				return "bg-gray-100 text-gray-800";
		}
	};

	const getStatusBadgeVariant = (status: string) => {
		switch (status) {
			case "running":
			case "endgame":
				return "default";
			case "finished":
				return "secondary";
			default:
				return "outline";
		}
	};

	return (
		<div className="min-h-screen bg-background p-4">
			<div className="max-w-7xl mx-auto">
				{/* Header */}
				<div className="mb-8">
					<h1 className="text-4xl font-bold mb-2">Dashboard</h1>
					<p className="text-muted-foreground text-lg">
						Manage and monitor all games
					</p>
				</div>

				{/* Stats Cards */}
				<div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
					<Card>
						<CardHeader className="pb-2">
							<CardTitle className="text-sm font-medium">Total Games</CardTitle>
						</CardHeader>
						<CardContent>
							<p className="text-3xl font-bold">{stats.totalGames}</p>
						</CardContent>
					</Card>

					<Card>
						<CardHeader className="pb-2">
							<CardTitle className="text-sm font-medium">Active Games</CardTitle>
						</CardHeader>
						<CardContent>
							<p className="text-3xl font-bold text-green-600">
								{stats.activeGames}
							</p>
						</CardContent>
					</Card>

					<Card>
						<CardHeader className="pb-2">
							<CardTitle className="text-sm font-medium">Total Players</CardTitle>
						</CardHeader>
						<CardContent>
							<p className="text-3xl font-bold">{stats.totalPlayers}</p>
						</CardContent>
					</Card>

					<Card>
						<CardHeader className="pb-2">
							<CardTitle className="text-sm font-medium">Lobby Games</CardTitle>
						</CardHeader>
						<CardContent>
							<p className="text-3xl font-bold text-yellow-600">
								{stats.gamesByStatus.lobby || 0}
							</p>
						</CardContent>
					</Card>
				</div>

				{/* Status Breakdown */}
				<div className="grid grid-cols-2 md:grid-cols-6 gap-4 mb-8">
					{Object.entries(stats.gamesByStatus).map(([status, count]) => (
						<Card key={status}>
							<CardContent className="pt-6 text-center">
								<p className="text-sm text-muted-foreground capitalize">
									{status}
								</p>
								<p className="text-2xl font-bold">{count}</p>
							</CardContent>
						</Card>
					))}
				</div>

				{/* Games Table */}
				<Card>
					<CardHeader>
						<div className="flex justify-between items-center">
							<div>
								<CardTitle>Active Games</CardTitle>
								<CardDescription>
									All games currently in the system
								</CardDescription>
							</div>
							<Button onClick={loadGames} disabled={loading}>
								{loading ? "Refreshing..." : "Refresh"}
							</Button>
						</div>
					</CardHeader>
					<CardContent>
						{games.length === 0 ? (
							<div className="text-center py-8 text-muted-foreground">
								No games yet
							</div>
						) : (
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead>Game Code</TableHead>
										<TableHead>Title</TableHead>
										<TableHead>Status</TableHead>
										<TableHead className="text-right">Players</TableHead>
										<TableHead>Created</TableHead>
										<TableHead className="text-right">Actions</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{games.map((game) => (
										<TableRow key={game.id}>
											<TableCell className="font-mono font-bold">
												{game.code}
											</TableCell>
											<TableCell>{game.title}</TableCell>
											<TableCell>
												<Badge variant={getStatusBadgeVariant(game.status)}>
													{game.status}
												</Badge>
											</TableCell>
											<TableCell className="text-right">
												<span className="font-semibold">{game.playerCount}</span>
											</TableCell>
											<TableCell className="text-sm text-muted-foreground">
												{new Date(game.createdAt).toLocaleTimeString()}
											</TableCell>
											<TableCell className="text-right">
												<Button
													variant="destructive"
													size="sm"
													onClick={() => handleCancelGame(game.id, game.title)}
													disabled={cancellingGameId === game.id}
												>
													{cancellingGameId === game.id ? "Cancelling..." : "Cancel"}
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
		</div>
	);
}
