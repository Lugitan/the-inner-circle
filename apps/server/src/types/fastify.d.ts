import type { PrismaClient } from "@repo/db";
import "fastify";

declare module "fastify" {
	interface FastifyInstance {
		prisma: PrismaClient;
		env: string;
	}
}
