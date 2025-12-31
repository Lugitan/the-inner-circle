import seedrandom from "seedrandom";
import type { PrismaClient } from "@repo/db";
import type { RoundEntity, VoteEntity, CountingResult } from "@repo/shared";
import { ProtectionRepository, OuterActionRepository } from "@repo/db";

/**
 * Sum base votes from valid ballots
 */
function sumBaseVotes(votes: VoteEntity[]): Record<string, number> {
	const totals: Record<string, number> = {};

	votes
		.filter((v) => v.valid)
		.forEach((vote) => {
			vote.targets.forEach((target) => {
				totals[target] = (totals[target] ?? 0) + 1;
			});
		});

	return totals;
}

/**
 * Apply protection: add 1 vote per protection (max 1 per player)
 */
async function applyProtections(
	prisma: PrismaClient,
	roundId: string,
	totals: Record<string, number>,
): Promise<Record<string, number>> {
	const result = { ...totals };
	const protRepo = new ProtectionRepository(prisma);
	const protections = await protRepo.getByRound(roundId);

	// Count protections per target
	const protCounts: Record<string, number> = {};
	protections.forEach((p) => {
		protCounts[p.targetId] = (protCounts[p.targetId] ?? 0) + 1;
	});

	// Apply max 1 protection per player
	Object.entries(protCounts).forEach(([targetId]) => {
		result[targetId] = (result[targetId] ?? 0) + 1;
	});

	return result;
}

/**
 * Apply blocks: remove random votes (uniform sampling without replacement)
 */
function applyBlocks(
	totals: Record<string, number>,
	blocksCount: number,
	seed: string,
): Record<string, number> {
	// Create a token pool where each player is represented by their votes
	const tokens: string[] = [];
	Object.entries(totals).forEach(([playerId, count]) => {
		for (let i = 0; i < count; i++) {
			tokens.push(playerId);
		}
	});

	// Use seeded RNG for reproducibility
	const rng = seedrandom(seed + ":blocks");

	// Remove up to blocksCount random tokens
	const toRemove = Math.min(blocksCount, tokens.length);
	for (let i = 0; i < toRemove; i++) {
		const idx = Math.floor(rng() * tokens.length);
		tokens.splice(idx, 1);
	}

	// Recount
	const result: Record<string, number> = {};
	tokens.forEach((pid) => {
		result[pid] = (result[pid] ?? 0) + 1;
	});

	// Ensure all players have at least 0
	Object.keys(totals).forEach((pid) => {
		result[pid] = result[pid] ?? 0;
	});

	return result;
}

/**
 * Identify elimination candidates (those with lowest votes)
 */
function findEliminationCandidates(
	totals: Record<string, number>,
	count: number,
): { candidates: string[]; tied: boolean } {
	// Sort by vote count
	const sorted = Object.entries(totals)
		.sort(([_a, vA], [_b, vB]) => vA - vB)
		.map(([id]) => id);

	const lowestVotes = totals[sorted[0]];

	// Find all with same lowest vote count
	const candidates = sorted.filter((id) => totals[id] === lowestVotes);

	if (candidates.length > count) {
		return { candidates: candidates.slice(0, count), tied: true };
	}

	if (candidates.length === count) {
		return { candidates, tied: candidates.length > 1 };
	}

	// Need more candidates, take next lowest
	const next = sorted.slice(candidates.length);
	const remainingNeeded = count - candidates.length;

	return {
		candidates: [...candidates, ...next.slice(0, remainingNeeded)],
		tied: true,
	};
}

/**
 * Main counting pipeline
 */
export async function runCountingPipeline(
	prisma: PrismaClient,
	round: RoundEntity,
	votes: VoteEntity[],
): Promise<CountingResult> {
	const timestamp = new Date();

	try {
		// Step 1: Sum base votes
		const baseTotals = sumBaseVotes(votes);

		// Step 2: Apply protections
		const afterProtections = await applyProtections(
			prisma,
			round.id,
			baseTotals,
		);

		// Step 3: Apply blocks (from outer actions)
		const actionRepo = new OuterActionRepository(prisma);
		const blocks = await actionRepo.countByRoundAndType(round.id, "block");
		const afterBlocks = applyBlocks(afterProtections, blocks, round.seed || "");

		// Step 4: Determine elimination count (from game config)
		// This would normally come from the game config stored in the Round or Game
		// For now, use a default
		const eliminationCount = 4; // 25-30 players typically

		// Step 5: Find elimination candidates
		const { candidates, tied } = findEliminationCandidates(
			afterBlocks,
			eliminationCount,
		);

		const result: CountingResult = {
			step: "counting_complete",
			baseTotals,
			afterProtections,
			afterBlocks,
			eliminationCount,
			tieContext: tied
				? {
						isTie: true,
						candidates,
					}
				: null,
			tieResolution: null,
			eliminated: candidates,
			timestamp,
		};

		return result;
	} catch (error) {
		console.error("Error in counting pipeline:", error);
		throw error;
	}
}

/**
 * Helper: Get total votes for a player across all rounds
 */
export async function getPlayerVoteHistory(
	_prisma: PrismaClient,
	_gameId: string,
	_playerId: string,
): Promise<
	Array<{
		roundIndex: number;
		voteCount: number;
		protected: boolean;
		blocked: boolean;
	}>
> {
	// This would query votes across all rounds for historical tracking
	// Implementing fully would require more complex queries
	return [];
}
