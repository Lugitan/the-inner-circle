import type { PrismaClient } from "../generated/client";

export class ProtectionRepository {
	constructor(private prisma: PrismaClient) {}

	async create(data: {
		roundId: string;
		targetId: string;
		source: "outer_action" | "task_success";
	}) {
		return this.prisma.protection.create({
			data: {
				roundId: data.roundId,
				targetId: data.targetId,
				source: data.source,
			},
		});
	}

	async getByRound(roundId: string) {
		return this.prisma.protection.findMany({
			where: { roundId },
		});
	}

	async countByRoundAndTarget(roundId: string, targetId: string) {
		return this.prisma.protection.count({
			where: { roundId, targetId },
		});
	}

	async listByRoundAndTargets(roundId: string, targetIds: string[]) {
		return this.prisma.protection.findMany({
			where: { roundId, targetId: { in: targetIds } },
		});
	}
}
