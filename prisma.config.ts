import "dotenv/config";

export default {
	datasources: {
		db: {
			fromEnvVar: "DATABASE_URL",
		},
	},
};
