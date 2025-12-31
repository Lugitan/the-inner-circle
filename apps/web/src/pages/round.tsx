import { useState, useEffect } from "react";
import { useParams } from "@tanstack/react-router";
import { useGameStore } from "@/stores/game-store";
import { useRoundApi } from "@/hooks/use-round-api";
import { useVoteApi } from "@/hooks/use-vote-api";
import { useGameApi } from "@/hooks/use-game-api";
import { useToast } from "@/hooks/use-toast";
import { usePhaseTransition } from "@/hooks/use-phase-transition";
import { useOuterActionsApi } from "@/hooks/use-outer-actions-api";
import { OuterCircleActionsPanel } from "@/components/outer-circle-actions-panel";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";

const VOTES_PER_PLAYER = 3;
const ROUND_DURATION_MINUTES = 15;

// ============================================================================
// TIMER COMPONENT
// ============================================================================

function RoundTimer({ round, game }: { round: any; game: any }) {
	const [timeRemaining, setTimeRemaining] = useState<string>("--:--");

	useEffect(() => {
		if (!round?.startAt) return;

		const updateTimer = () => {
			let startTime: number;
			let duration: number;

			// For voting phase, use 1 minute timer starting from when voting began
			if (round.state === "voting") {
				startTime = new Date(round.updatedAt || round.startAt).getTime();
				duration = 60 * 1000; // 1 minute for voting
			} else {
				// For social phase, use configured round duration
				startTime = new Date(round.startAt).getTime();
				const isTestMode = new URLSearchParams(window.location.search).get("testMode") === "true";
				const durationMinutes = isTestMode ? 0.167 : (game?.configJson?.roundDurationMinutes || ROUND_DURATION_MINUTES);
				duration = durationMinutes * 60 * 1000;
			}

			const endTime = startTime + duration;
			const now = new Date().getTime();
			const remaining = Math.max(0, endTime - now);

			const minutes = Math.floor(remaining / 60000);
			const seconds = Math.floor((remaining % 60000) / 1000);
			setTimeRemaining(
				`${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
			);
		};

		updateTimer();
		const interval = setInterval(updateTimer, 1000);
		return () => clearInterval(interval);
	}, [round, game]);

	return (
		<div className="text-center">
			<p className="text-sm text-muted-foreground mb-1">
				{round.state === "voting" ? "Voting Time Remaining" : "Time Remaining"}
			</p>
			<div className="text-5xl font-bold font-mono text-blue-600">{timeRemaining}</div>
		</div>
	);
}

// ============================================================================
// PHASE COMPONENTS
// ============================================================================

interface PhaseProps {
	round: any;
	currentPlayer: any;
	players: any[];
	activePlayers: any[];
	isHost: boolean;
	outerActions?: any[];
	onOuterActionSubmitted?: () => void;
	gameId?: string;
}

function SocialPhase({ round, currentPlayer, players, activePlayers, isHost, outerActions, onOuterActionSubmitted, gameId }: PhaseProps) {
	const playerStatus = currentPlayer?.status === "in" ? "In Game" : "Eliminated";
	const playerRole = isHost ? "Host" : playerStatus;
	const isOuterPlayer = currentPlayer?.status === "outer";
	const hasActionBeenDeclared = outerActions?.some((a) => a.playerId === currentPlayer?.id);
	const [isSkippingPhase, setIsSkippingPhase] = useState(false);
	const { toast } = useToast();
	const { updateRoundState } = useRoundApi();

	const handleSkipToVoting = async () => {
		if (!round?.id || !gameId) return;

		setIsSkippingPhase(true);
		try {
			await updateRoundState.mutateAsync({
				gameId,
				roundId: round.id,
				state: "voting",
			});

			toast({
				title: "Phase Skipped",
				description: "Transitioning to voting phase...",
			});
		} catch (error) {
			toast({
				title: "Error",
				description:
					error instanceof Error ? error.message : "Failed to skip phase",
				variant: "destructive",
			});
		} finally {
			setIsSkippingPhase(false);
		}
	};

	return (
		<Card>
			<CardHeader>
				<CardTitle>Social Phase</CardTitle>
				<CardDescription>
					Discuss and strategize with other players
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-6">
				{isOuterPlayer ? (
					<OuterCircleActionsPanel
						gameId={gameId || ""}
						roundId={round?.id || ""}
						playerId={currentPlayer?.id || ""}
						players={players}
						hasActionBeenDeclared={hasActionBeenDeclared}
						onActionSubmitted={onOuterActionSubmitted}
					/>
				) : (
					<div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-3">
						<p className="font-semibold text-blue-900">
							💬 You are {playerRole}
						</p>
						{currentPlayer?.status === "in" ? (
							<p className="text-sm text-blue-800">
								Engage in discussion. When voting begins, you'll vote for 3 players to
								eliminate from the circle.
							</p>
						) : (
							<p className="text-sm text-blue-800">
								You've been eliminated from the circle. Watch as other players discuss
								and strategize.
							</p>
						)}
					</div>
				)}

				<div className="space-y-3">
					<p className="font-semibold">Round Details</p>
					<div className="grid grid-cols-2 gap-4 text-sm">
						<div>
							<p className="text-muted-foreground">Total Players</p>
							<p className="font-semibold text-lg">{players.length}</p>
						</div>
						<div>
							<p className="text-muted-foreground">Active Players (In)</p>
							<p className="font-semibold text-lg">{activePlayers.length}</p>
						</div>
					</div>
				</div>

				{/* Display Declared Actions */}
				{outerActions && outerActions.length > 0 && (
					<div className="space-y-3">
						<p className="font-semibold">Declared Outer Actions</p>
						<div className="space-y-2">
							{outerActions.map((action, idx) => {
								const actionPlayer = players.find((p) => p.id === action.playerId);
								const targetPlayer = players.find((p) => p.id === action.targetId);
								return (
									<div
										key={idx}
										className="bg-gray-50 border border-gray-200 rounded p-3 text-sm"
									>
										<div className="font-medium">
											{actionPlayer?.name || "Unknown"} declared{" "}
											<Badge variant="outline" className="ml-2">
												{action.actionType.replace(/_/g, " ").toUpperCase()}
											</Badge>
										</div>
										{targetPlayer && (
											<div className="text-xs text-gray-600 mt-1">
												Target: {targetPlayer.name}
											</div>
										)}
										{action.data?.description && (
											<div className="text-xs text-gray-600 mt-1">
												{action.data.description}
											</div>
										)}
									</div>
								);
							})}
						</div>
					</div>
				)}

				{isHost && (
					<div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
						<p className="text-sm font-semibold text-amber-900 mb-3">
							⚙️ Host Options
						</p>
						<Button
						onClick={handleSkipToVoting}
						disabled={isSkippingPhase}
						className="w-full bg-green-600 hover:bg-green-700 text-white"
					>
						{isSkippingPhase ? "Skipping..." : "⏭️ Skip to Voting"}
					</Button>
					</div>
				)}
			</CardContent>
		</Card>
	);
}

interface VotingPhaseProps extends PhaseProps {
	onVoteSubmit: () => void;
	isVoting: boolean;
	hasVoted: boolean;
	targetIds: (string | null)[];
	onSelectTarget: (index: number, playerId: string | null) => void;
	honorCodeAccepted: boolean;
	onHonorCodeChange: (checked: boolean) => void;
	isFormValid: boolean;
	otherPlayers: any[];
	getAvailablePlayers: (index: number) => any[];
	votedTargets: string[];
	onSkipToResults?: () => void;
}

function VotingPhase({
	round,
	currentPlayer,
	players,
	activePlayers,
	isHost,
	onVoteSubmit,
	isVoting,
	hasVoted,
	targetIds,
	onSelectTarget,
	honorCodeAccepted,
	onHonorCodeChange,
	isFormValid,
	otherPlayers,
	getAvailablePlayers,
	votedTargets,
	onSkipToResults,
}: VotingPhaseProps) {
	if (currentPlayer?.status !== "in") {
		return (
			<Card>
				<CardHeader>
					<CardTitle>Voting Phase</CardTitle>
					<CardDescription>Other players are voting</CardDescription>
				</CardHeader>
				<CardContent className="space-y-4 text-center">
					<div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
						<p className="text-lg font-semibold mb-2">👀 Watching</p>
						<p className="text-sm text-muted-foreground mb-4">
							You've been eliminated and cannot vote in this round.
						</p>
						<div className="grid grid-cols-2 gap-4 text-sm">
							<div>
								<p className="text-muted-foreground">Total Votes Expected</p>
								<p className="font-semibold">{activePlayers.length}</p>
							</div>
							<div>
								<p className="text-muted-foreground">Each voter selects</p>
								<p className="font-semibold">{VOTES_PER_PLAYER}</p>
							</div>
						</div>
					</div>
				</CardContent>
			</Card>
		);
	}

	return !hasVoted ? (
		<Card>
			<CardHeader>
				<CardTitle>Cast Your Votes</CardTitle>
				<CardDescription>
					Select {VOTES_PER_PLAYER} distinct players to vote for elimination
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-6">
				{/* Vote Selectors */}
				<div className="space-y-4">
					{[0, 1, 2].map((index) => (
						<div key={index} className="space-y-2">
							<Label className="text-base">
								Vote #{index + 1}
								{targetIds[index] && (
									<Badge variant="outline" className="ml-2">
										{otherPlayers.find((p) => p.id === targetIds[index])?.name}
									</Badge>
								)}
							</Label>
							<Select
								value={targetIds[index] || ""}
								onValueChange={(value) => onSelectTarget(index, value || null)}
								disabled={hasVoted || round?.state !== "voting"}
							>
								<SelectTrigger>
									<SelectValue placeholder="Select a player..." />
								</SelectTrigger>
								<SelectContent>
									{getAvailablePlayers(index).length === 0 ? (
										<div className="p-2 text-sm text-muted-foreground">
											No available players
										</div>
									) : (
										getAvailablePlayers(index).map((player) => (
											<SelectItem key={player.id} value={player.id}>
												{player.name}
											</SelectItem>
										))
									)}
								</SelectContent>
							</Select>
						</div>
					))}
				</div>

				{/* Honor Code Checkbox */}
				<div className="bg-secondary/50 p-4 rounded-lg space-y-3">
					<div className="flex items-start gap-3">
						<Checkbox
							id="honor-code"
							checked={honorCodeAccepted}
							onCheckedChange={(checked) => onHonorCodeChange(!!checked)}
							disabled={hasVoted}
						/>
						<Label
							htmlFor="honor-code"
							className="text-sm font-normal cursor-pointer"
						>
							<span className="font-medium">Honor Code:</span> I certify that I
							have voted fairly and in accordance with the rules of The Inner Circle
						</Label>
					</div>
				</div>

				{/* Submit Button */}
				<Button
					onClick={onVoteSubmit}
					disabled={!isFormValid || isVoting}
					className="w-full"
					size="lg"
				>
					{isVoting ? "Submitting..." : `Submit ${VOTES_PER_PLAYER} Votes`}
				</Button>

				{!isFormValid && !isVoting && (
					<div className="text-sm text-muted-foreground text-center">
						{!targetIds.every((id) => id !== null)
							? "Select all 3 vote targets"
							: new Set(targetIds).size !== VOTES_PER_PLAYER
								? "Each vote target must be different"
								: !honorCodeAccepted
									? "Accept the honor code"
									: ""}
					</div>
				)}
			</CardContent>
		</Card>
	) : (
		/* Voting Complete State */
		<Card>
			<CardHeader>
				<CardTitle>Your Votes Submitted ✓</CardTitle>
				<CardDescription>Waiting for other players to vote...</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4 text-center">
				<p className="text-lg font-semibold">Your votes have been recorded</p>
				<div className="bg-secondary/50 p-4 rounded-lg space-y-2">
					{votedTargets.map((target, index) => (
						<div key={index} className="text-sm">
							<span className="text-muted-foreground">Vote #{index + 1}:</span>{" "}
							<span className="font-medium">{target}</span>
						</div>
					))}
				</div>
				<p className="text-sm text-muted-foreground">
				Wait for the host to finalize voting to see results.
			</p>

			{/* Host Skip Button */}
			{isHost && (
				<Button
					onClick={onSkipToResults}
					variant="outline"
					className="w-full bg-green-50 hover:bg-green-100 border-green-300 text-green-700 mt-4"
				>
					⏭️ Skip to Results (Host Only)
				</Button>
			)}
		</CardContent>
		</Card>
	);
}

function CountingPhase({ isHost }: PhaseProps & { onFinalize?: () => void }) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>Counting Votes</CardTitle>
				<CardDescription>Processing elimination results...</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4 text-center">
				<div className="flex justify-center">
					<div className="animate-spin rounded-full h-12 w-12 border-t-2 border-blue-600"></div>
				</div>
				<p className="font-semibold">Tallying votes...</p>
				<p className="text-sm text-muted-foreground">
					Results will appear shortly
				</p>
			</CardContent>
		</Card>
	);
}

function ResultsPhase({ round }: PhaseProps) {
	const eliminatedIds = round?.eliminatedIds || [];

	return (
		<Card>
			<CardHeader>
				<CardTitle>Round Results</CardTitle>
				<CardDescription>Elimination results</CardDescription>
			</CardHeader>
			<CardContent className="space-y-6">
				{eliminatedIds.length > 0 ? (
					<div className="space-y-4">
						<p className="font-semibold">Players Eliminated This Round:</p>
						<div className="space-y-2">
							{eliminatedIds.map((playerId: string, index: number) => (
								<div
									key={index}
									className="bg-red-50 border border-red-200 rounded p-3 flex items-center gap-3"
								>
									<span className="text-xl">❌</span>
									<span className="font-medium text-red-900">
										{playerId} (ID shown - fetch player name)
									</span>
								</div>
							))}
						</div>
					</div>
				) : (
					<p className="text-center text-muted-foreground">
						No players were eliminated this round.
					</p>
				)}

				<Button disabled className="w-full">
					Waiting for next round...
				</Button>
			</CardContent>
		</Card>
	);
}

// ============================================================================
// MAIN ROUND PAGE
// ============================================================================

export function RoundPage() {
	const { roundId, gameId } = useParams({ from: "/game/$gameId/round/$roundId" });
	const { toast } = useToast();
	const { currentPlayer, players } = useGameStore();
	const { getRound } = useRoundApi();
	const { submitVote } = useVoteApi();
	const { getGameData } = useGameApi();
	const { getActionsForRound } = useOuterActionsApi();

	const roundQuery = getRound(gameId, roundId);
	const gameQuery = getGameData(gameId);
	const actionsQuery = getActionsForRound(gameId, roundId);

	// Extract data early to avoid temporal dead zone with hooks
	const round = roundQuery.data;
	const game = gameQuery.data;

	// Voting state
	const [targetIds, setTargetIds] = useState<(string | null)[]>([
		null,
		null,
		null,
	]);
	const [honorCodeAccepted, setHonorCodeAccepted] = useState(false);
	const [hasVoted, setHasVoted] = useState(false);
	const [votedTargets, setVotedTargets] = useState<string[]>([]);

	// Polling-based state updates (no WebSocket needed)
	// Queries automatically refetch every 2-3 seconds via refetchInterval

	// Auto-transition phases when timers expire or votes are all in
	usePhaseTransition({
		round,
		game,
		players,
		currentPlayer,
		gameId,
		onPhaseChange: () => {
			roundQuery.refetch();
		},
	});

	if (roundQuery.isLoading || gameQuery.isLoading) {
		return (
			<div className="flex items-center justify-center min-h-screen">
				<div className="text-center">
					<p className="text-muted-foreground">Loading round...</p>
				</div>
			</div>
		);
	}

	const isHost = currentPlayer?.name === "Host";

	// Get active players (status = 'in')
	const activePlayers = players.filter((p) => p.status === "in");
	const otherPlayers = activePlayers.filter((p) => p.id !== currentPlayer?.id);

	// Get selected target names for validation/display
	const selectedTargets = targetIds
		.filter((id): id is string => id !== null)
		.map((id) => otherPlayers.find((p) => p.id === id)?.name || id);

	// Check if vote form is valid
	const isFormValid =
		targetIds.every((id) => id !== null) &&
		new Set(targetIds).size === VOTES_PER_PLAYER &&
		honorCodeAccepted &&
		!hasVoted;

	// Get available players for each selector
	const getAvailablePlayers = (index: number) => {
		const alreadySelected = new Set(
			targetIds.filter((id, i) => i !== index && id !== null),
		);
		return otherPlayers.filter((p) => !alreadySelected.has(p.id));
	};

	const handleVoteSubmit = async () => {
		if (!isFormValid || !currentPlayer || !gameId || !roundId) return;

		try {
			await submitVote.mutateAsync({
				gameId,
				roundId,
				playerId: currentPlayer.id,
				targetIds: targetIds.filter((id): id is string => id !== null),
			});

			setVotedTargets(selectedTargets);
			setHasVoted(true);

			toast({
				title: "Votes Submitted",
				description: "Your votes have been recorded",
			});
		} catch (error) {
			const message =
				error instanceof Error ? error.message : "Failed to submit votes";
			toast({
				title: "Error",
				description: message,
				variant: "destructive",
			});
		}
	};

	const handleSelectTarget = (index: number, playerId: string | null) => {
		const newTargets = [...targetIds];
		newTargets[index] = playerId;
		setTargetIds(newTargets);
	};

	const handleSkipToResults = async () => {
		if (!gameId || !roundId) return;

		try {
			await updateRoundState.mutateAsync({
				gameId,
				roundId,
				state: "counting",
			});

			toast({
				title: "Phase Skipped",
				description: "Transitioning to results...",
			});
		} catch (error) {
			toast({
				title: "Error",
				description:
					error instanceof Error ? error.message : "Failed to skip phase",
				variant: "destructive",
			});
		}
	};

	// Determine which phase component to render
	const phaseProps = {
		round,
		currentPlayer,
		players,
		activePlayers,
		isHost,
		outerActions: actionsQuery.data,
		onOuterActionSubmitted: () => {
			actionsQuery.refetch();
		},
		gameId,
		onSkipToResults: handleSkipToResults,
	};

	const renderPhase = () => {
		switch (round?.state) {
			case "social":
				return <SocialPhase {...phaseProps} />;
			case "voting":
				return (
					<VotingPhase
						{...phaseProps}
						onVoteSubmit={handleVoteSubmit}
						isVoting={submitVote.isPending}
						hasVoted={hasVoted}
						targetIds={targetIds}
						onSelectTarget={handleSelectTarget}
						honorCodeAccepted={honorCodeAccepted}
						onHonorCodeChange={setHonorCodeAccepted}
						isFormValid={isFormValid}
						otherPlayers={otherPlayers}
						getAvailablePlayers={getAvailablePlayers}
						votedTargets={votedTargets}
					/>
				);
			case "counting":
				return <CountingPhase {...phaseProps} />;
			case "results":
				return <ResultsPhase {...phaseProps} />;
			default:
				return <div>Unknown phase: {round?.state}</div>;
		}
	};

	return (
		<div className="min-h-screen bg-background p-4">
			<div className="max-w-4xl mx-auto">
				{/* Header */}
				<div className="mb-8">
					<div className="flex items-center justify-between mb-4">
						<div className="flex-1">
							<h1 className="text-3xl font-bold mb-4">
								{game?.title || "The Inner Circle"}
							</h1>
							<div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
								<RoundTimer round={round} game={game} />
							</div>
							<div className="flex items-center gap-4 flex-wrap">
								<div className="flex items-center gap-2">
									<span className="text-sm text-muted-foreground">Round:</span>
									<Badge>{round?.index || "?"}</Badge>
								</div>
								<div className="flex items-center gap-2">
									<span className="text-sm text-muted-foreground">Phase:</span>
									<Badge
										variant={
											round?.state === "voting" ? "default" : "secondary"
										}
									>
										{round?.state?.toUpperCase() || "Unknown"}
									</Badge>
								</div>
								<div className="flex items-center gap-2">
									<span className="text-sm text-muted-foreground">Status:</span>
									<Badge variant={isHost ? "default" : "secondary"}>
										{isHost ? "Host" : "Player"}
									</Badge>
								</div>
								
								<div className="flex items-center gap-2">
									<span className="text-sm text-muted-foreground">Players:</span>
									<Badge>{activePlayers.length} In</Badge>
								</div>
							</div>
						</div>
					</div>
				</div>

				{/* Phase Content */}
				{renderPhase()}

				{/* Player Info Sidebar */}
				<div className="mt-8">
					<Card>
						<CardHeader>
							<CardTitle>Players</CardTitle>
						</CardHeader>
						<CardContent>
							<div className="space-y-2 text-sm">
								{players.map((player) => (
									<div
										key={player.id}
										className="flex items-center justify-between p-2 bg-secondary/50 rounded"
									>
										<span className="font-medium">{player.name}</span>
										<Badge
											variant={
												player.status === "in" ? "success" : "secondary"
											}
										>
											{player.status === "in" ? "In" : "Out"}
										</Badge>
									</div>
								))}
							</div>
						</CardContent>
					</Card>
				</div>
			</div>
		</div>
	);
}
