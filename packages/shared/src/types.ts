import type { SessionData } from "./schemas";

// ============================================================================
// Game Types
// ============================================================================

export type GameStatus =
	| "lobby"
	| "running"
	| "counting"
	| "results"
	| "endgame"
	| "finished";

export type PlayerStatus = "in" | "outer";

export type RoundState =
	| "social"
	| "voting"
	| "counting"
	| "results"
	| "endgame";

export interface GameEntity {
	id: string;
	code: string;
	title: string;
	status: GameStatus;
	configJson: Record<string, any>;
	createdAt: Date;
	updatedAt: Date;
	currentRound?: {
		id: string;
		index: number;
		state: RoundState;
	};
}

export interface PlayerEntity {
	id: string;
	gameId: string;
	name: string;
	status: PlayerStatus;
	reentryAttempts: number;
	createdAt: Date;
}

export interface RoundEntity {
	id: string;
	gameId: string;
	index: number;
	startAt: Date;
	endAt: Date | null;
	state: RoundState;
	seed: string | null;
	blocksCount: number;
	eliminatedIds: string[];
	resultJson: Record<string, any> | null;
	createdAt: Date;
}

export interface VoteEntity {
	id: string;
	roundId: string;
	voterId: string;
	targets: string[];
	valid: boolean;
	honorCode: boolean;
	createdAt: Date;
}

export interface OuterActionEntity {
	id: string;
	roundId: string;
	actorId: string;
	type: "block" | "protection" | "assign_task" | "prophecy" | "mini_challenge";
	targetId: string | null;
	payloadJson: Record<string, any> | null;
	declaredAt: Date;
}

export interface ProtectionEntity {
	id: string;
	roundId: string;
	targetId: string;
	source: "outer_action" | "task_success";
	createdAt: Date;
}

export interface ChallengeAttemptEntity {
	id: string;
	roundId: string;
	challengeId: string;
	mode: "reentry" | "protection_task";
	startedById: string;
	moderatorId: string;
	targetId: string | null;
	status: "started" | "succeeded" | "failed";
	decidedAt: Date | null;
	createdAt: Date;
}

export interface ReentryDecisionEntity {
	id: string;
	roundId: string;
	qualifiedIds: string[];
	chosenId: string | null;
	method: "outer_vote_open" | "physical_coin_toss";
	createdAt: Date;
}

export interface EventLogEntity {
	id: string;
	gameId: string;
	roundId: string | null;
	type: string;
	payload: Record<string, any>;
	at: Date;
}

// ============================================================================
// Action Types
// ============================================================================

export type OuterActionType =
	| "block"
	| "protection"
	| "assign_task"
	| "prophecy"
	| "mini_challenge";

export type ChallengeMode = "reentry" | "protection_task";

export type EventType =
	| "round_started"
	| "voting_opened"
	| "vote_submitted"
	| "action_declared"
	| "challenge_started"
	| "challenge_decided"
	| "counting_started"
	| "blocks_applied"
	| "protections_applied"
	| "tie_needed"
	| "tie_recorded"
	| "elimination_announced"
	| "reentry_qualified"
	| "reentry_decided"
	| "results_published"
	| "endgame_started"
	| "teams_split"
	| "endgame_result"
	| "game_finished";

// ============================================================================
// Counting Pipeline Result
// ============================================================================

export interface CountingResult {
	step: string;
	baseTotals: Record<string, number>;
	afterProtections: Record<string, number>;
	afterBlocks: Record<string, number>;
	eliminationCount: number;
	tieContext: {
		isTie: boolean;
		candidates?: string[];
	} | null;
	tieResolution: {
		method: "physical_coin_toss" | null;
		coinResult?: "heads" | "tails";
		chosenId?: string;
	} | null;
	eliminated: string[];
	timestamp: Date;
}

// ============================================================================
// WebSocket Event Contracts
// ============================================================================

/**
 * Generic WebSocket event with flexible payload
 * T defaults to unknown for type-safe flexible payloads
 */
export interface WebSocketEvent<T = unknown> {
	type: string;
	gameId: string;
	roundId?: string;
	timestamp: Date;
	payload: T;
}

export interface GameCreatedPayload {
	game: GameEntity;
}

export interface PlayerAddedPayload {
	player: PlayerEntity;
}

export interface RoundStartedPayload {
	round: RoundEntity;
}

export interface VotingOpenedPayload {
	round: RoundEntity;
}

export interface VoteSubmittedPayload {
	round: RoundEntity;
	voterId: string;
}

export interface ActionDeclaredPayload {
	action: OuterActionEntity;
}

export interface ChallengeStartedPayload {
	challenge: ChallengeAttemptEntity;
}

export interface ChallengeDecidedPayload {
	challenge: ChallengeAttemptEntity;
}

export interface CountingStartedPayload {
	round: RoundEntity;
}

export interface BlocksAppliedPayload {
	round: RoundEntity;
	blocksApplied: number;
}

export interface TieNeededPayload {
	round: RoundEntity;
	context: "elimination" | "reentry";
	candidates: string[];
}

export interface TieRecordedPayload {
	round: RoundEntity;
	coinResult: "heads" | "tails";
	chosenId: string;
}

export interface ResultsPublishedPayload {
	round: RoundEntity;
	result: CountingResult;
}

export interface ReentryQualifiedPayload {
	round: RoundEntity;
	qualifiedIds: string[];
}

export interface ReentryDecidedPayload {
	round: RoundEntity;
	chosenId: string;
}

export interface EndgameStartedPayload {
	game: GameEntity;
}

export interface TeamsSplitPayload {
	teamA: string[];
	teamB: string[];
}

export interface WinnersAnnouncedPayload {
	winners: string[];
}

// ============================================================================
// Generic Payload Types
// ============================================================================

/**
 * Generic JSON-serializable payload for flexible data structures
 * Used in places where the exact structure is determined at runtime
 */
export type JsonPayload = Record<string, unknown>;

/**
 * Outer action payload - can contain different data based on action type
 */
export type OuterActionPayload = JsonPayload;

/**
 * Round result JSON payload - stores voting results, tie info, teams, etc
 */
export interface RoundResultJson extends JsonPayload {
	baseTotals?: Record<string, number>;
	afterProtections?: Record<string, number>;
	afterBlocks?: Record<string, number>;
	eliminated?: string[];
	tieResult?: {
		context: "elimination" | "reentry";
		result: "heads" | "tails";
		chosenId?: string;
		recordedAt: Date;
	};
	endgame?: {
		teamA: string[];
		teamB: string[];
		splitAt: Date;
	};
}

/**
 * Game configuration JSON payload
 */
export type GameConfigJson = JsonPayload;

// ============================================================================
// Fastify Request Extensions
// ============================================================================

/**
 * Extended Fastify request with session attachment
 * Used in middleware to attach session data to request
 */
export interface FastifyRequestWithSession {
	session?: SessionData | null;
	validatedModerator?: string;
}

// ============================================================================
// Route Params and Body Types
// ============================================================================

/**
 * Common route params with gameId
 */
export interface GameIdParams {
	gameId: string;
}

/**
 * Common route params with gameId and optional other params
 */
export interface GameAndStringParams {
	gameId: string;
	[key: string]: string;
}

/**
 * Request body for recording tie results
 */
export interface TieResultBody {
	roundId: string;
	context: "elimination" | "reentry";
	result: "heads" | "tails";
	chosenId?: string;
}

/**
 * Request body for recording endgame challenge result
 */
export interface EndgameChallengeResultBody {
	winningTeamId: string;
	losingTeamIds: string[];
}

// ============================================================================
// API Response Types
// ============================================================================

/**
 * Generic success response wrapper
 */
export interface ApiSuccessResponse<T = unknown> {
	success: true;
	data?: T;
	message?: string;
}

/**
 * Generic error response wrapper
 */
export interface ApiErrorResponse {
	error: {
		code: string;
		message: string;
		details?: unknown;
	};
}

/**
 * API response can be either success or error
 */
export type ApiResponse<T = unknown> = ApiSuccessResponse<T> | ApiErrorResponse;

// ============================================================================
// Utility Types
// ============================================================================

/**
 * Record type for dynamic key-value pairs with string keys
 * Used in places where exact keys are not known at compile time
 */
export type StringKeyRecord<T = unknown> = Record<string, T>;

/**
 * Ensures a value is defined (not undefined)
 */
export type Defined<T> = T extends undefined ? never : T;

/**
 * Extract keys from an object type
 */
export type KeyOf<T> = keyof T & string;
