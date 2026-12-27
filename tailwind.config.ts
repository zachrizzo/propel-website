import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Light theme only, matching the extension: ink names the surfaces
        // (page, cards, raised areas), cream/mist/fog name the text on them.
        ink: {
          DEFAULT: "#f7f9fc",
          800: "#ffffff",
          700: "#edf1f5",
          600: "#e1e8f1",
        },
        iris: {
          300: "#165fb2",
          400: "#3193e9",
          500: "#2386e7",
          600: "#237bd2",
          700: "#165fb2",
        },
        ember: {
          300: "#165fb2",
          400: "#2386e7",
          500: "#237bd2",
        },
        cream: "#0e1622",
        // Body and secondary text on light surfaces.
        mist: "#536579",
        fog: "#596d82",
      },
      fontFamily: {
        display: ["var(--font-display)", "sans-serif"],
        sans: ["var(--font-body)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      keyframes: {
        "aurora-drift": {
          "0%, 100%": { transform: "translate3d(0,0,0) scale(1)" },
          "33%": { transform: "translate3d(6%,-4%,0) scale(1.12)" },
          "66%": { transform: "translate3d(-5%,5%,0) scale(0.95)" },
        },
        "caret-blink": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0" },
        },
        marquee: {
          from: { transform: "translateX(0)" },
          to: { transform: "translateX(-50%)" },
        },
      },
      animation: {
        "aurora-drift": "aurora-drift 18s ease-in-out infinite",
        "caret-blink": "caret-blink 1s step-end infinite",
        marquee: "marquee 32s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
