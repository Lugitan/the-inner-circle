import type { PrismaClient } from "../generated/client";

export class ReentryDecisionRepository {
	constructor(private prisma: PrismaClient) {}

	async create(data: {
		roundId: string;
		qualifiedIds: string[];
		method: "outer_vote_open" | "physical_coin_toss";
	}) {
		return this.prisma.reentryDecision.create({
			data: {
				roundId: data.roundId,
				qualifiedIds: data.qualifiedIds,
				method: data.method,
			},
		});
	}

	async getByRound(roundId: string) {
		return this.prisma.reentryDecision.findUnique({
			where: { roundId },
		});
	}

	async setChosen(roundId: string, chosenId: string) {
		return this.prisma.reentryDecision.update({
			where: { roundId },
			data: { chosenId },
		});
	}
}
