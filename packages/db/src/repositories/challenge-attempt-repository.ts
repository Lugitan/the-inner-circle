import type { PrismaClient } from "../generated/client";

export class ChallengeAttemptRepository {
	constructor(private prisma: PrismaClient) {}

	async create(data: {
		roundId: string;
		challengeId: string;
		mode: "reentry" | "protection_task";
		startedById: string;
		moderatorId: string;
		targetId?: string;
	}) {
		return this.prisma.challengeAttempt.create({
			data: {
				roundId: data.roundId,
				challengeId: data.challengeId,
				mode: data.mode,
				startedById: data.startedById,
				moderatorId: data.moderatorId,
				targetId: data.targetId,
				status: "started",
			},
		});
	}

	async get(id: string) {
		return this.prisma.challengeAttempt.findUnique({
			where: { id },
		});
	}

	async getByRound(roundId: string) {
		return this.prisma.challengeAttempt.findMany({
			where: { roundId },
		});
	}

	async decide(id: string, status: "succeeded" | "failed") {
		return this.prisma.challengeAttempt.update({
			where: { id },
			data: {
				status,
				decidedAt: new Date(),
			},
		});
	}

	async countSuccessfulByRoundAndMode(roundId: string, mode: string) {
		return this.prisma.challengeAttempt.count({
			where: { roundId, mode, status: "succeeded" },
		});
	}

	async getSuccessfulByRoundAndMode(roundId: string, mode: string) {
		return this.prisma.challengeAttempt.findMany({
			where: { roundId, mode, status: "succeeded" },
		});
	}
}
