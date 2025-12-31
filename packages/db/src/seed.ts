import "dotenv/config";
import { PrismaClient } from "./generated/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
	connectionString: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({ adapter });

async function main() {
	console.log("Seeding database...");

	// Clear existing data
	await prisma.eventLog.deleteMany({});
	await prisma.reentryDecision.deleteMany({});
	await prisma.challengeAttempt.deleteMany({});
	await prisma.protection.deleteMany({});
	await prisma.outerAction.deleteMany({});
	await prisma.vote.deleteMany({});
	await prisma.round.deleteMany({});
	await prisma.player.deleteMany({});
	await prisma.game.deleteMany({});

	// Create a demo game
	const game = await prisma.game.create({
		data: {
			title: "Demo Game",
			configJson: {
				players: { min: 25, max: 28 },
				location: "Indoor / Wohnung",
				roundDurationMinutes: 20,
				anonymity: true,
			},
		},
	});

	console.log("✅ Created game:", game.id);

	// Create demo players
	const playerNames = [
		"Alice",
		"Bob",
		"Charlie",
		"Diana",
		"Eve",
		"Frank",
		"Grace",
		"Henry",
		"Iris",
		"Jack",
		"Kate",
		"Liam",
		"Mia",
		"Noah",
		"Olivia",
		"Peter",
		"Quinn",
		"Rachel",
		"Sam",
		"Tara",
		"Uma",
		"Victor",
		"Wendy",
		"Xavier",
		"Yara",
		"Zoe",
	];

	const players = await Promise.all(
		playerNames.map((name) =>
			prisma.player.create({
				data: {
					gameId: game.id,
					name,
					status: "in",
				},
			}),
		),
	);

	console.log(`✅ Created ${players.length} players`);

	// Create a sample round
	const round = await prisma.round.create({
		data: {
			gameId: game.id,
			index: 0,
			startAt: new Date(),
			state: "social",
			seed: "demo-seed-001",
		},
	});

	console.log("✅ Created round:", round.id);

	console.log("✅ Database seeded successfully!");
}

main()
	.catch((e) => {
		console.error(e);
		process.exit(1);
	})
	.finally(async () => {
		await prisma.$disconnect();
	});
