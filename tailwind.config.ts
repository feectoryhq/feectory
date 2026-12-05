import type { Config } from "tailwindcss";
import daisyui from "daisyui";
import plugin from "tailwindcss/plugin";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./styles/globals.css",
  ],
  theme: {
    extend: {
      // Feectory workspace design tokens (see the dashboard design handoff).
      colors: {
        fc: {
          accent: "#5B5BD6",
          "accent-hover": "#4B4BC4",
          "accent-ink": "#4B4BC4",
          "accent-tint": "#EEEEFC",
          "accent-line": "#D6D6F7",
          "accent-soft": "#F7F7FE",
          ink: "#17171C",
          "ink-2": "#3A3A44",
          "ink-3": "#4A4A55",
          muted: "#6B6B76",
          label: "#71717C",
          faint: "#A8A8B2",
          panel: "#FAFAFB",
          side: "#FCFCFD",
          chip: "#F4F4F6",
          line: "#ECECEF",
          "line-soft": "#F1F1F4",
          field: "#E2E2E8",
          skel: "#F2F2F5",
          "skel-2": "#EEEEF2",
          danger: "#B42F2F",
          "danger-line": "#C93B3B",
        },
      },
      fontFamily: {
        accent: ["var(--font-accent)", "Georgia", "serif"],
      },
      boxShadow: {
        "fc-hover": "0 8px 24px rgba(23,23,40,0.08)",
        "fc-pop": "0 12px 32px rgba(23,23,40,0.12), 0 2px 6px rgba(23,23,40,0.05)",
        "fc-modal": "0 24px 64px rgba(23,23,40,0.22)",
        "fc-focus": "0 0 0 3px #EEEEFC",
      },
      backgroundImage: {
        gradient:
          "linear-gradient(60deg, #f79533, #f37055, #ef4e7b, #a166ab, #5073b8, #1098ad, #07b39b, #6fba82)",
      },
      animation: {
        opacity: "opacity 0.25s ease-in-out",
        appearFromRight: "appearFromRight 300ms ease-in-out",
        wiggle: "wiggle 1.5s ease-in-out infinite",
        popup: "popup 0.25s ease-in-out",
        shimmer: "shimmer 3s ease-out infinite alternate",
        scroll: "scroll 30s linear infinite",
        blob: "blob 7s infinite",
      },
      keyframes: {
        opacity: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        appearFromRight: {
          "0%": { opacity: "0.3", transform: "translate(15%, 0px);" },
          "100%": { opacity: "1", transform: "translate(0);" },
        },
        wiggle: {
          "0%, 20%, 80%, 100%": {
            transform: "rotate(0deg)",
          },
          "30%, 60%": {
            transform: "rotate(-2deg)",
          },
          "40%, 70%": {
            transform: "rotate(2deg)",
          },
          "45%": {
            transform: "rotate(-4deg)",
          },
          "55%": {
            transform: "rotate(4deg)",
          },
        },
        popup: {
          "0%": { transform: "scale(0.8)", opacity: "0.8" },
          "50%": { transform: "scale(1.1)", opacity: "1" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        shimmer: {
          "0%": { backgroundPosition: "0 50%" },
          "50%": { backgroundPosition: "100% 50%" },
          "100%": { backgroundPosition: "0% 50%" },
        },
        scroll: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
        blob: {
          "0%": {
            transform: "translate(0px, 0px) scale(1)",
          },
          "33%": {
            transform: "translate(30px, -50px) scale(1.1)",
          },
          "66%": {
            transform: "translate(-20px, 20px) scale(0.9)",
          },
          "100%": {
            transform: "translate(0px, 0px) scale(1)",
          },
        },
      },
    },
  },
  plugins: [
    daisyui,
    // `collapsed:` styles the dashboard sidebar when it's collapsed on wide screens
    // (<html data-sidebar="collapsed">, see libs/dashboard/sidebar.ts).
    plugin(({ addVariant }) => addVariant("collapsed", "@media (min-width: 1024px) { [data-sidebar=collapsed] & }")),
  ],
  daisyui: {
    // Light and dark themes; pick one with data-theme on any element.
    themes: ["light", "dark"],
  },
};

export default config;
