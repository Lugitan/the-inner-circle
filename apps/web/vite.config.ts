import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [react(), tailwindcss()],
	server: {
		port: 3000,
		proxy: {
			"/api": {
				target: process.env.VITE_API_URL || "http://localhost:3001",
				changeOrigin: true,
				rewrite: (path) => path.replace(/^\/api/, ""),
			},
		},
	},
	css: {
    postcss: './postcss.config.js',
  },
	resolve: {
		alias: {
			"@": path.resolve(__dirname, "./src"),
		},
	},
});
