import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useOuterActionsApi } from "@/hooks/use-outer-actions-api";

interface OuterCircleActionsPanelProps {
	gameId: string;
	roundId: string;
	playerId: string;
	players: any[];
	hasActionBeenDeclared: boolean;
	onActionSubmitted?: () => void;
}

export function OuterCircleActionsPanel({
	gameId,
	roundId,
	playerId,
	players,
	hasActionBeenDeclared,
	onActionSubmitted,
}: OuterCircleActionsPanelProps) {
	const { toast } = useToast();
	const { declareAction } = useOuterActionsApi();

	const [actionType, setActionType] = useState<
		"block" | "protect" | "assign_task" | "prophecy" | "mini_challenge"
	>("protect");
	const [targetId, setTargetId] = useState<string>("");
	const [taskDescription, setTaskDescription] = useState("");
	const [prophecyText, setProphecyText] = useState("");

	// Get available targets (only inner circle players)
	const innerPlayers = players.filter(
		(p) => p.status === "in" && p.id !== playerId,
	);

	const isFormValid = () => {
		if (hasActionBeenDeclared) return false;

		if (actionType === "prophecy") {
			return prophecyText.trim().length > 0;
		}

		if (actionType === "mini_challenge") {
			// For mini challenge, need to select at least 1 player (extended later)
			return targetId !== "";
		}

		return targetId !== "";
	};

	const handleSubmitAction = async () => {
		if (!isFormValid()) {
			toast({
				title: "Invalid Action",
				description: "Please complete all required fields",
				variant: "destructive",
			});
			return;
		}

		const data: Record<string, unknown> = {};

		if (actionType === "assign_task") {
			data.description = taskDescription;
		} else if (actionType === "prophecy") {
			data.prophecy = prophecyText;
		}

		try {
			await declareAction.mutateAsync({
				gameId,
				roundId,
				playerId,
				actionType,
				targetId: actionType === "prophecy" ? "" : targetId,
				data,
			});

			toast({
				title: "Action Declared",
				description: `Your ${actionType.replace(/_/g, " ")} action has been declared`,
			});

			// Reset form
			setActionType("protect");
			setTargetId("");
			setTaskDescription("");
			setProphecyText("");

			onActionSubmitted?.();
		} catch (error) {
			toast({
				title: "Error",
				description:
					error instanceof Error ? error.message : "Failed to declare action",
				variant: "destructive",
			});
		}
	};

	if (hasActionBeenDeclared) {
		return (
			<Card className="border-amber-200 bg-amber-50">
				<CardHeader>
					<CardTitle className="text-amber-900">✓ Action Declared</CardTitle>
					<CardDescription className="text-amber-800">
						You have declared your action for this round
					</CardDescription>
				</CardHeader>
				<CardContent>
					<p className="text-sm text-amber-700">
						Waiting for other outer circle players to declare their actions...
					</p>
				</CardContent>
			</Card>
		);
	}

	return (
		<Card className="border-purple-200 bg-purple-50">
			<CardHeader>
				<CardTitle className="text-purple-900">👀 Declare Outer Action</CardTitle>
				<CardDescription className="text-purple-800">
					You've been eliminated, but you can still influence the game
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-6">
				{/* Action Type Selector */}
				<div className="space-y-3">
					<Label className="text-base font-semibold">Select Your Action</Label>
					<div className="space-y-2">
						{[
							{ value: "protect", label: "🛡️ Protect", desc: "Protect a player (+1 vote buffer)" },
							{ value: "block", label: "✋ Block", desc: "Remove votes from a player" },
							{ value: "assign_task", label: "📋 Assign Task", desc: "Give a challenge to someone" },
							{ value: "prophecy", label: "🔮 Prophecy", desc: "Make a prediction" },
							{ value: "mini_challenge", label: "⚔️ Mini Challenge", desc: "Challenge between players" },
						].map((action) => (
							<div
								key={action.value}
								onClick={() => setActionType(action.value as any)}
								className={`p-3 rounded-lg cursor-pointer border-2 transition-all ${
									actionType === action.value
										? "border-purple-500 bg-white"
										: "border-purple-200 hover:border-purple-300"
								}`}
							>
								<div className="font-medium">{action.label}</div>
								<div className="text-sm text-gray-600">{action.desc}</div>
							</div>
						))}
					</div>
				</div>

				{/* Target Selection (for non-prophecy actions) */}
				{actionType !== "prophecy" && (
					<div className="space-y-2">
						<Label>Select Target Player</Label>
						<Select value={targetId} onValueChange={setTargetId}>
							<SelectTrigger>
								<SelectValue placeholder="Choose a player..." />
							</SelectTrigger>
							<SelectContent>
								{innerPlayers.map((player) => (
									<SelectItem key={player.id} value={player.id}>
										{player.name}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
						{innerPlayers.length === 0 && (
							<p className="text-sm text-red-600">
								No available targets (all players eliminated)
							</p>
						)}
					</div>
				)}

				{/* Task Description (for assign_task) */}
				{actionType === "assign_task" && (
					<div className="space-y-2">
						<Label>Task Description</Label>
						<Input
							placeholder="Describe the task or challenge..."
							value={taskDescription}
							onChange={(e) => setTaskDescription(e.target.value)}
							maxLength={200}
						/>
						<p className="text-xs text-gray-500">
							{taskDescription.length}/200 characters
						</p>
					</div>
				)}

				{/* Prophecy Text (for prophecy action) */}
				{actionType === "prophecy" && (
					<div className="space-y-2">
						<Label>Your Prophecy</Label>
						<Input
							placeholder="Make a prediction about the game outcome..."
							value={prophecyText}
							onChange={(e) => setProphecyText(e.target.value)}
							maxLength={200}
						/>
						<p className="text-xs text-gray-500">
							{prophecyText.length}/200 characters
						</p>
					</div>
				)}

				{/* Form Summary */}
				{isFormValid() && (
					<div className="bg-purple-100 rounded-lg p-3 space-y-2">
						<p className="text-sm font-medium">Summary:</p>
						<div className="space-y-1 text-sm">
							<p>
								Action:{" "}
								<Badge variant="outline" className="ml-2">
									{actionType.replace(/_/g, " ").toUpperCase()}
								</Badge>
							</p>
							{targetId && (
								<p>
									Target:{" "}
									<Badge variant="outline" className="ml-2">
										{players.find((p) => p.id === targetId)?.name || "Unknown"}
									</Badge>
								</p>
							)}
							{taskDescription && (
								<p className="text-xs">Task: {taskDescription}</p>
							)}
							{prophecyText && (
								<p className="text-xs">Prophecy: {prophecyText}</p>
							)}
						</div>
					</div>
				)}

				{/* Submit Button */}
				<Button
					onClick={handleSubmitAction}
					disabled={!isFormValid() || declareAction.isPending}
					className="w-full bg-purple-600 hover:bg-purple-700 text-white"
					size="lg"
				>
					{declareAction.isPending ? "Submitting..." : "Declare Action"}
				</Button>

				{!isFormValid() && !hasActionBeenDeclared && (
					<p className="text-sm text-center text-gray-600">
						{actionType === "prophecy"
							? "Enter your prophecy to continue"
							: "Select an action and target to continue"}
					</p>
				)}
			</CardContent>
		</Card>
	);
}
