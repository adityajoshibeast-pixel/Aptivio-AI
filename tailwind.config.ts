import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#172554",
          50: "#EEF2FF",
          100: "#E0E7FF",
          800: "#1E3A8A",
          900: "#172554",
          950: "#0F172A",
        },
        violet: {
          DEFAULT: "#7557E8",
          50: "#F4F1FE",
          100: "#EAE4FD",
          500: "#7557E8",
          600: "#6344D4",
          700: "#5133BE",
        },
        sky: {
          DEFAULT: "#38BDF8",
          50: "#F0F9FF",
          100: "#E0F2FE",
          400: "#38BDF8",
          500: "#0EA5E9",
        },
        brand: {
          DEFAULT: "#635BFF",
          50: "#EEF2FF",
          100: "#E0E7FF",
          200: "#C7D2FE",
          500: "#635BFF",
          600: "#5145E5",
          700: "#4338CA",
        },
        aqua: {
          DEFAULT: "#06B6D4",
          50: "#ECFEFF",
          100: "#CFFAFE",
          500: "#06B6D4",
          600: "#0891B2",
        },
        background: "#F8FAFC",
        foreground: "#0F172A",
        border: "#E2E8F0",
        input: "#E2E8F0",
        ring: "#635BFF",
        card: {
          DEFAULT: "#FFFFFF",
          foreground: "#0F172A",
        },
        muted: {
          DEFAULT: "#F1F5F9",
          foreground: "#64748B",
        },
        destructive: {
          DEFAULT: "#EF4444",
          foreground: "#FFFFFF",
        },
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "Plus Jakarta Sans", "system-ui", "sans-serif"],
        display: ["var(--font-syne)", "Syne", "system-ui", "sans-serif"],
        hero: ["var(--font-baloo2)", "Baloo 2", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
      borderRadius: {
        lg: "0.75rem",
        md: "0.5rem",
        sm: "0.375rem",
      },
      boxShadow: {
        soft: "0 2px 12px -2px rgba(15, 23, 42, 0.06), 0 1px 4px -1px rgba(15, 23, 42, 0.04)",
        elevated:
          "0 12px 32px -8px rgba(15, 23, 42, 0.10), 0 4px 12px -2px rgba(15, 23, 42, 0.05)",
        lift: "0 18px 38px -20px rgba(15, 23, 42, 0.22), 0 6px 14px -8px rgba(15, 23, 42, 0.10)",
        glow: "0 22px 48px -20px rgba(99, 91, 255, 0.40)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
