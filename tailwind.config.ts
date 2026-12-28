import type { Config } from "tailwindcss";

// Design tokens come from CSS variables (see app/globals.css) so the whole app
// can switch between the light mushaf theme (default, like a printed page) and
// a dark theme without touching a single class name.
const v = (name: string) => `rgb(var(${name}) / <alpha-value>)`;

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-ui)"],
        serif: ["var(--font-serif)"],
        arabic: ["var(--font-arabic)", "Amiri", "Scheherazade New", "serif"],
        quran: ["var(--font-quran)", "var(--font-arabic)", "Amiri", "serif"],
      },
      colors: {
        ink: v("--c-ink"),
        shell: v("--c-shell"),
        surface: v("--c-surface"),
        "surface-2": v("--c-surface-2"),
        parchment: v("--c-surface"),
        paper: v("--c-paper"),
        "paper-deep": v("--c-paper-deep"),
        "paper-ink": v("--c-paper-ink"),
        bad: "var(--bad)",
        gold: {
          DEFAULT: "#cfae5e",
          soft: v("--c-gold-soft"),
          deep: "#a9842f",
        },
        emerald: {
          DEFAULT: v("--c-emerald"),
          bright: v("--c-emerald-bright"),
          deep: "#0b4a38",
          dark: "#0f3a2f",
        },
      },
      // Small text is 16 px: a child and a grandmother read it alike.
      fontSize: { xs: ["15px", "1.45"], sm: ["16px", "1.45"] },
      borderRadius: { xl: "12px", "2xl": "14px" },
      boxShadow: { soft: "0 6px 24px -8px rgb(var(--c-shadow) / 0.28)" },
      keyframes: {
        ring: {
          "0%": { transform: "scale(1)", opacity: "0.7" },
          "100%": { transform: "scale(2.2)", opacity: "0" },
        },
      },
      animation: {
        ring: "ring 1.6s ease-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
