import type { Config } from "tailwindcss";
export default {
  darkMode: "media", // follows prefers-color-scheme
  content: ["./app/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: { extend: { fontFamily: { sans: ["var(--font-plex)", "system-ui", "sans-serif"] } } },
  plugins: [],
} satisfies Config;
