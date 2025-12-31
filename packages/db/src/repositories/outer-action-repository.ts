import type { PrismaClient } from "../generated/client";

export class OuterActionRepository {
	constructor(private prisma: PrismaClient) {}

	async create(data: {
		roundId: string;
		actorId: string;
		type: string;
		targetId?: string;
		payloadJson?: Record<string, any>;
	}) {
		return this.prisma.outerAction.create({
			data: {
				roundId: data.roundId,
				actorId: data.actorId,
				type: data.type,
				targetId: data.targetId,
				payloadJson: data.payloadJson || {},
			},
		});
	}

	async getByRound(roundId: string) {
		return this.prisma.outerAction.findMany({
			where: { roundId },
			include: {
				actor: true,
			},
		});
	}

	async getByRoundAndActor(roundId: string, actorId: string) {
		return this.prisma.outerAction.findMany({
			where: { roundId, actorId },
		});
	}

	async countByRoundAndActor(roundId: string, actorId: string) {
		return this.prisma.outerAction.count({
			where: { roundId, actorId },
		});
	}

	async countByRoundAndType(roundId: string, type: string) {
		return this.prisma.outerAction.count({
			where: { roundId, type },
		});
	}
}
