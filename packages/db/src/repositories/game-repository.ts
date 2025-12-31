import type { PrismaClient } from "../generated/client";

export class GameRepository {
	constructor(private prisma: PrismaClient) {}

	async create(data: { title: string; configJson: Record<string, any> }) {
		return this.prisma.game.create({
			data: {
				title: data.title,
				configJson: data.configJson,
				status: "lobby",
			},
		});
	}

	async get(id: string) {
		return this.prisma.game.findUnique({
			where: { id },
			include: {
				players: true,
				rounds: {
					include: {
						votes: true,
						actions: true,
						protections: true,
						challengeAttempts: true,
						reentryDecision: true,
					},
				},
			},
		});
	}

	async list() {
		return this.prisma.game.findMany({
			include: {
				players: true,
				rounds: true,
			},
			orderBy: { createdAt: "desc" },
		});
	}

	async update(
		id: string,
		data: {
			status?: string;
			configJson?: Record<string, any>;
		},
	) {
		return this.prisma.game.update({
			where: { id },
			data,
		});
	}

	async addPlayer(gameId: string, name: string) {
		return this.prisma.player.create({
			data: {
				gameId,
				name,
				status: "in",
			},
		});
	}

	async getPlayers(gameId: string) {
		return this.prisma.player.findMany({
			where: { gameId },
			orderBy: { createdAt: "asc" },
		});
	}

	async updatePlayerStatus(playerId: string, status: "in" | "outer") {
		return this.prisma.player.update({
			where: { id: playerId },
			data: { status },
		});
	}

	async incrementReentryAttempts(playerId: string) {
		return this.prisma.player.update({
			where: { id: playerId },
			data: { reentryAttempts: { increment: 1 } },
		});
	}

	async delete(id: string) {
		return this.prisma.game.delete({
			where: { id },
		});
	}
}
