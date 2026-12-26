import type { Config } from "tailwindcss";

/** The palette and shapes of brebeufhackathon.com/v2. */
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    colors: {
      transparent: "transparent",
      current: "currentColor",
      white: "#fff",
      black: "#000",
      ink: "#111",
      deep: "#075985",
      blue: "#0369a1",
      sky: "#0284c7",
      night: "#0b2c47",
      ice: "#f0f9ff",
      ui: "#dbe7ef",
      lo: "#7f9bb0",
      row: "#e6f1f8",
      /** Secondary text on white and grey: 7:1 on both. */
      dim: "#34495a",
      led: "#ff2a1a",
      stop: "#a3170b",
      go: "#0b6b3a",
    },
    borderRadius: { none: "0" },
    boxShadow: { none: "none" },
    extend: {
      fontFamily: {
        px: ["var(--font-px)", "monospace"],
        sans: ["var(--font-body)", "Tahoma", "sans-serif"],
      },
      borderWidth: { 3: "3px" },
      spacing: { gutter: "var(--g)" },
      maxWidth: { desk: "1240px" },
    },
  },
  plugins: [],
} satisfies Config;
