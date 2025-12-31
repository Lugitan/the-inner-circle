import type { PrismaClient } from "../generated/client";

export class EventLogRepository {
	constructor(private prisma: PrismaClient) {}

	async create(data: {
		gameId: string;
		roundId?: string;
		type: string;
		payload: Record<string, any>;
	}) {
		return this.prisma.eventLog.create({
			data: {
				gameId: data.gameId,
				roundId: data.roundId,
				type: data.type,
				payload: data.payload,
			},
		});
	}

	async getByGame(gameId: string) {
		return this.prisma.eventLog.findMany({
			where: { gameId },
			orderBy: { at: "asc" },
		});
	}

	async getByGameAndRound(gameId: string, roundId: string) {
		return this.prisma.eventLog.findMany({
			where: { gameId, roundId },
			orderBy: { at: "asc" },
		});
	}

	async listByGameAfter(gameId: string, since: Date) {
		return this.prisma.eventLog.findMany({
			where: {
				gameId,
				at: { gte: since },
			},
			orderBy: { at: "asc" },
		});
	}
}
