import { z } from "zod";

// ============================================================================
// Game Configuration & Setup
// ============================================================================

export const GameConfigSchema = z.object({
	players: z.object({
		min: z.number().int().min(1),
		max: z.number().int().min(1),
	}),
	location: z.string(),
	roundDurationMinutes: z.number().int().min(1),
	anonymity: z.boolean(),
	hostCanViewVoteHistory: z.boolean().default(true),
	mustVoteNewPerson: z.object({
		enabled: z.boolean(),
		enforcement: z.enum(["honor_code_checkbox"]),
	}),
});

export type GameConfig = z.infer<typeof GameConfigSchema>;

// ============================================================================
// Game Creation & Management
// ============================================================================

export const CreateGameSchema = z.object({
	title: z.string().min(1).max(255),
	configJson: GameConfigSchema,
});

export type CreateGame = z.infer<typeof CreateGameSchema>;

export const JoinGameSchema = z.object({
	gameCode: z.string().length(6).toUpperCase(),
	playerName: z.string().min(1).max(100),
});

export type JoinGame = z.infer<typeof JoinGameSchema>;

export const SessionDataSchema = z.object({
	gameId: z.cuid(),
	playerId: z.cuid(),
	playerName: z.string(),
	gameCode: z.string(),
});

export type SessionData = z.infer<typeof SessionDataSchema>;

export const AddPlayerSchema = z.object({
	name: z.string().min(1).max(100),
});

export type AddPlayer = z.infer<typeof AddPlayerSchema>;

// ============================================================================
// Voting
// ============================================================================

export const VoteSchema = z.object({
	voterId: z.cuid(),
	targets: z
		.array(z.cuid())
		.length(3)
		.refine((arr) => new Set(arr).size === 3, "Targets must be distinct"),
	honorCode: z.boolean(),
});

export type Vote = z.infer<typeof VoteSchema>;

export const SubmitVoteSchema = z.object({
	voterId: z.cuid(),
	targets: z
		.array(z.cuid())
		.length(3)
		.refine((arr) => new Set(arr).size === 3, "Targets must be distinct"),
	honorCode: z.boolean(),
});

export type SubmitVote = z.infer<typeof SubmitVoteSchema>;

// ============================================================================
// Outer Circle Actions
// ============================================================================

export const OuterActionSchema = z.object({
	actorId: z.cuid(),
	type: z.enum([
		"block",
		"protection",
		"assign_task",
		"prophecy",
		"mini_challenge",
	]),
	targetId: z.cuid().optional(),
	payloadJson: z.record(z.string(), z.unknown()).optional(),
});

export type OuterAction = z.infer<typeof OuterActionSchema>;

export const DeclareActionSchema = z.object({
	type: z.enum([
		"block",
		"protection",
		"assign_task",
		"prophecy",
		"mini_challenge",
	]),
	targetId: z.cuid().optional(),
	payloadJson: z.record(z.string(), z.unknown()).optional(),
});

export type DeclareAction = z.infer<typeof DeclareActionSchema>;

// ============================================================================
// Challenges
// ============================================================================

export const ChallengeStartSchema = z.object({
	challengeId: z.string(),
	mode: z.enum(["reentry", "protection_task"]),
	moderatorId: z.cuid(),
	targetId: z.cuid().optional(),
});

export type ChallengeStart = z.infer<typeof ChallengeStartSchema>;

export const ChallengeDecideSchema = z.object({
	status: z.enum(["succeeded", "failed"]),
});

export type ChallengeDecide = z.infer<typeof ChallengeDecideSchema>;

// ============================================================================
// Tie Breaking
// ============================================================================

export const TieResultSchema = z.object({
	context: z.enum(["elimination", "reentry"]),
	result: z.enum(["heads", "tails"]),
	chosenId: z.cuid().optional(),
});

export type TieResult = z.infer<typeof TieResultSchema>;

// ============================================================================
// Reentry Voting
// ============================================================================

export const ReentryVoteSchema = z.object({
	voterId: z.cuid(),
	candidateId: z.cuid(),
	score: z.number().int().min(0).max(3),
});

export type ReentryVote = z.infer<typeof ReentryVoteSchema>;

// ============================================================================
// Endgame
// ============================================================================

export const EndgameChallengeResultSchema = z.object({
	winningTeamId: z.string(),
	losingTeamIds: z.array(z.cuid()),
});

export type EndgameChallengeResult = z.infer<
	typeof EndgameChallengeResultSchema
>;

// ============================================================================
// Generic Response Schemas
// ============================================================================

export const SuccessResponseSchema = z.object({
	success: z.boolean(),
	message: z.string().optional(),
	data: z.unknown().optional(),
});

export const ErrorResponseSchema = z.object({
	error: z.object({
		code: z.string(),
		message: z.string(),
		details: z.unknown().optional(),
	}),
});

// ============================================================================
// Reentry Decision
// ============================================================================

export const CreateReentryDecisionSchema = z.object({
	roundId: z.cuid(),
	qualifiedIds: z.array(z.cuid()).min(1),
	method: z.enum(["outer_vote_open", "physical_coin_toss"]),
});

export type CreateReentryDecision = z.infer<typeof CreateReentryDecisionSchema>;

export const SetChosenReentrySchema = z.object({
	chosenId: z.cuid(),
});

export type SetChosenReentry = z.infer<typeof SetChosenReentrySchema>;

// ============================================================================
// Additional Action Schemas
// ============================================================================

export const CreateActionSchema = z.object({
	actorId: z.cuid(),
	type: z.enum([
		"block",
		"protection",
		"assign_task",
		"prophecy",
		"mini_challenge",
	]),
	targetId: z.cuid().optional(),
	payloadJson: z.record(z.string(), z.unknown()).optional(),
});

export type CreateAction = z.infer<typeof CreateActionSchema>;

// ============================================================================
// Challenge Schemas
// ============================================================================

export const StartChallengeSchema = z.object({
	startedById: z.cuid(),
	challengeId: z.string(),
	mode: z.enum(["reentry", "protection_task"]),

	moderatorId: z.cuid(),
	targetId: z.cuid().optional(),
});

export type StartChallenge = z.infer<typeof StartChallengeSchema>;

export const ResolveChallengeSchema = z.object({
	status: z.enum(["succeeded", "failed"]),
});

export type ResolveChallenge = z.infer<typeof ResolveChallengeSchema>;

// ============================================================================
// Counting Schemas
// ============================================================================

export const StartCountingSchema = z.object({
	roundId: z.cuid(),
});

export type StartCounting = z.infer<typeof StartCountingSchema>;

export const SaveCountingResultSchema = z.object({
	roundId: z.cuid(),
});

export type SaveCountingResult = z.infer<typeof SaveCountingResultSchema>;

// ============================================================================
// Endgame Schemas
// ============================================================================

export const StartEndgameSchema = z.object({
	qualifiedIds: z.array(z.cuid()).min(1),
});

export type StartEndgame = z.infer<typeof StartEndgameSchema>;

export const ResolveEndgameChallengeSchema = z.object({
	winningTeamId: z.string(),
	losingTeamIds: z.array(z.cuid()),
});

export type ResolveEndgameChallenge = z.infer<
	typeof ResolveEndgameChallengeSchema
>;

// ============================================================================
// Game Schemas
// ============================================================================

export const UpdateGameStatusSchema = z.object({
	status: z.string(),
});

export type UpdateGameStatus = z.infer<typeof UpdateGameStatusSchema>;

// ============================================================================
// Round Schemas
// ============================================================================

export const CreateRoundSchema = z.object({
	gameId: z.cuid(),
	roundDurationMinutes: z.number().int().min(1),
});

export type CreateRound = z.infer<typeof CreateRoundSchema>;

export const UpdateRoundStateSchema = z.object({
	state: z.enum(["social", "voting", "counting", "results", "endgame"]),
});

export type UpdateRoundState = z.infer<typeof UpdateRoundStateSchema>;

// ============================================================================
// Vote Schemas
// ============================================================================

export const SubmitVoteForRoundSchema = z.object({
	roundId: z.cuid(),
	voterId: z.cuid(),
	targets: z
		.array(z.cuid())
		.length(3)
		.refine((arr) => new Set(arr).size === 3, "Targets must be distinct"),
	honorCode: z.boolean(),
});

export type SubmitVoteForRound = z.infer<typeof SubmitVoteForRoundSchema>;
