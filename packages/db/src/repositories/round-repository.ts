import type { PrismaClient } from "../generated/client";

export class RoundRepository {
	constructor(private prisma: PrismaClient) {}

	async create(data: { gameId: string; index: number; seed: string }) {
		return this.prisma.round.create({
			data: {
				gameId: data.gameId,
				index: data.index,
				startAt: new Date(),
				state: "social",
				seed: data.seed,
			},
		});
	}

	async get(id: string) {
		return this.prisma.round.findUnique({
			where: { id },
			include: {
				votes: true,
				actions: true,
				protections: true,
				challengeAttempts: true,
				reentryDecision: true,
			},
		});
	}

	async getByGameAndIndex(gameId: string, index: number) {
		return this.prisma.round.findUnique({
			where: {
				gameId_index: {
					gameId,
					index,
				},
			},
			include: {
				votes: true,
				actions: true,
				protections: true,
				challengeAttempts: true,
				reentryDecision: true,
			},
		});
	}

	async getLatestByGame(gameId: string) {
		return this.prisma.round.findFirst({
			where: { gameId },
			orderBy: { index: "desc" },
			include: {
				votes: true,
				actions: true,
				protections: true,
				challengeAttempts: true,
				reentryDecision: true,
			},
		});
	}

	async getAllByGame(gameId: string) {
		return this.prisma.round.findMany({
			where: { gameId },
			orderBy: { index: "asc" },
			include: {
				votes: true,
				actions: true,
				protections: true,
				challengeAttempts: true,
				reentryDecision: true,
			},
		});
	}

	async updateState(
		id: string,
		state: "social" | "voting" | "counting" | "results" | "endgame",
	) {
		return this.prisma.round.update({
			where: { id },
			data: { state },
		});
	}

	async setEndTime(id: string) {
		return this.prisma.round.update({
			where: { id },
			data: { endAt: new Date() },
		});
	}

	async setEliminated(id: string, eliminatedIds: string[]) {
		return this.prisma.round.update({
			where: { id },
			data: { eliminatedIds },
		});
	}

	async setResult(id: string, resultJson: Record<string, any>) {
		return this.prisma.round.update({
			where: { id },
			data: { resultJson },
		});
	}

	async setBlocksCount(id: string, count: number) {
		return this.prisma.round.update({
			where: { id },
			data: { blocksCount: count },
		});
	}
}
