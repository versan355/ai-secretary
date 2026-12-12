import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "#6319EE",
        "primary-dark": "#4E10BE",
        lavender: "#B9A2F0",
        "lavender-bg": "#F0EAFF",
        ink: "#1A1533",
        "ink-2": "#221C3F",
        "text-2": "#6E6A82",
        "text-3": "#8B87A0",
        page: "#F6F5FB",
        panel: "#F1EFF8",
        ok: "#0E9F6E",
        "ok-bg": "#E7F6EF",
        warn: "#B54708",
        "warn-bg": "#FFF4E5",
        danger: "#D92D20",
        "danger-bg": "#FDECEC",
      },
      boxShadow: {
        card: "0 2px 12px rgba(26,21,51,0.05)",
        cta: "0 6px 16px rgba(99,25,238,0.28)",
      },
      borderRadius: { card: "16px", btn: "12px" },
    },
  },
  plugins: [],
};
export default config;
