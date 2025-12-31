import type { Config } from "tailwindcss";

export default {
	darkMode: ["class", "[data-mode='dark']"],
	content: [
		"./index.html",
		"./src/**/*.{js,ts,jsx,tsx}",
		"../../packages/ui/src/**/*.{js,ts,jsx,tsx}",
	],
	theme: {
    extend: {
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
	plugins: [require("tailwindcss-animate")],
} satisfies Config;
