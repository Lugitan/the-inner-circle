import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";

export interface VoteCount {
	playerId: string;
	playerName: string;
	voteCount: number;
	status: "in" | "outer";
}

export interface ResultsDisplayProps {
	roundNumber: number;
	voteResults: VoteCount[];
	eliminatedPlayers: string[];
	tieExists: boolean;
	onContinue: () => void;
	isLoading?: boolean;
}

export function ResultsDisplay({
	roundNumber,
	voteResults,
	eliminatedPlayers,
	tieExists,
	onContinue,
	isLoading = false,
}: ResultsDisplayProps) {
	const sortedResults = [...voteResults].sort(
		(a, b) => b.voteCount - a.voteCount,
	);
	const maxVotes = sortedResults[0]?.voteCount || 0;
	const tiedPlayers = sortedResults.filter((r) => r.voteCount === maxVotes);

	return (
		<div className="space-y-6">
			<Card>
				<CardHeader>
					<CardTitle>Round {roundNumber} Results</CardTitle>
					<CardDescription>
						Voting phase complete - results are in
					</CardDescription>
				</CardHeader>
				<CardContent className="space-y-6">
					{/* Results Table */}
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Player</TableHead>
								<TableHead className="text-right">Votes</TableHead>
								<TableHead className="text-right">Status</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{sortedResults.map((result) => (
								<TableRow
									key={result.playerId}
									className={
										eliminatedPlayers.includes(result.playerId)
											? "bg-red-50 dark:bg-red-950"
											: ""
									}
								>
									<TableCell className="font-medium">
										<div className="flex items-center gap-2">
											{result.playerName}
											{eliminatedPlayers.includes(result.playerId) && (
												<Badge variant="destructive">Eliminated</Badge>
											)}
										</div>
									</TableCell>
									<TableCell className="text-right">
										<div className="flex items-center justify-end gap-2">
											<span className="text-lg font-bold">
												{result.voteCount}
											</span>
											<div className="w-24 h-2 bg-secondary rounded-full overflow-hidden">
												<div
													className={`h-full ${
														eliminatedPlayers.includes(result.playerId)
															? "bg-red-500"
															: "bg-green-500"
													}`}
													style={{
														width: `${maxVotes > 0 ? (result.voteCount / maxVotes) * 100 : 0}%`,
													}}
												/>
											</div>
										</div>
									</TableCell>
									<TableCell className="text-right">
										<Badge
											variant={result.status === "in" ? "success" : "secondary"}
										>
											{result.status === "in" ? "In" : "Outer"}
										</Badge>
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>

					{/* Special Cases */}
					{tieExists && (
						<div className="bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800 p-4 rounded-lg">
							<p className="text-sm font-semibold text-yellow-900 dark:text-yellow-100 mb-2">
								Tie Detected
							</p>
							<p className="text-sm text-yellow-800 dark:text-yellow-200">
								{tiedPlayers.map((p) => p.playerName).join(", ")} are tied with{" "}
								{maxVotes} votes each. Waiting for moderator decision...
							</p>
						</div>
					)}

					{eliminatedPlayers.length > 0 && (
						<div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 p-4 rounded-lg">
							<p className="text-sm font-semibold text-red-900 dark:text-red-100 mb-2">
								Players Eliminated ({eliminatedPlayers.length})
							</p>
							<p className="text-sm text-red-800 dark:text-red-200">
								{eliminatedPlayers.join(", ")}
							</p>
						</div>
					)}

					{/* Continue Button */}
					<Button
						onClick={onContinue}
						disabled={isLoading}
						className="w-full"
						size="lg"
					>
						{isLoading ? "Loading..." : "Continue to Next Round"}
					</Button>
				</CardContent>
			</Card>
		</div>
	);
}
