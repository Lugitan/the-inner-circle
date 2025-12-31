import type { PrismaClient } from "../generated/client";

export class VoteRepository {
	constructor(private prisma: PrismaClient) {}

	async create(data: {
		roundId: string;
		voterId: string;
		targets: string[];
		honorCode: boolean;
	}) {
		return this.prisma.vote.create({
			data: {
				roundId: data.roundId,
				voterId: data.voterId,
				targets: data.targets,
				valid: true,
				honorCode: data.honorCode,
			},
		});
	}

	async getByRound(roundId: string) {
		return this.prisma.vote.findMany({
			where: { roundId },
			include: {
				voter: true,
			},
		});
	}

	async getByRoundAndVoter(roundId: string, voterId: string) {
		return this.prisma.vote.findFirst({
			where: { roundId, voterId },
		});
	}

	async invalidate(voteId: string) {
		return this.prisma.vote.update({
			where: { id: voteId },
			data: { valid: false },
		});
	}

	async count(roundId: string) {
		const votes = await this.prisma.vote.findMany({
			where: { roundId, valid: true },
		});

		const totals: Record<string, number> = {};
		votes.forEach((vote) => {
			vote.targets.forEach((target) => {
				totals[target] = (totals[target] ?? 0) + 1;
			});
		});

		return totals;
	}
}
