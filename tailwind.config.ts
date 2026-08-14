import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // G2X brand palette — deep navy base, electric-blue accents
        navy: {
          DEFAULT: "#0B1220",
          900: "#0B1220",
          800: "#111a2e",
          700: "#182338",
          600: "#1e2b45",
        },
        brand: {
          DEFAULT: "#2563EB", // Electric Blue — primary actions
          light: "#3B82F6", // Bright Blue accent — hover/highlights
        },
        surface: "#0B1220", // Deep navy page background (dark theme)
        card: "#111a2e", // Slightly lifted card surface
        ink: "#E7ECF5", // Default light text on dark
        // Status colors
        success: "#16A34A",
        pending: "#F59E0B",
        danger: "#DC2626",
      },
      boxShadow: {
        card: "0 1px 2px rgba(0,0,0,0.4), 0 8px 24px -12px rgba(0,0,0,0.5)",
        "card-hover":
          "0 0 0 1px rgba(59,130,246,0.25), 0 18px 40px -16px rgba(37,99,235,0.35)",
        glow: "0 0 30px -6px rgba(37,99,235,0.55)",
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.25rem",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      maxWidth: {
        content: "1200px",
      },
    },
  },
  plugins: [],
};

export default config;
