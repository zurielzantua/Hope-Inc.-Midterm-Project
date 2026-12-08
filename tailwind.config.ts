import type { Config } from "tailwindcss";

const token = (name: string) => `rgb(var(--color-${name}) / <alpha-value>)`;

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Semantic tokens (DESIGN.md).
        nav: { DEFAULT: token("nav"), active: token("nav-active"), muted: token("nav-text-muted"), focus: token("nav-focus") },
        primary: { DEFAULT: token("primary"), fill: token("primary-fill"), hover: token("primary-hover"), tint: token("primary-tint") },
        canvas: token("canvas"),
        surface: token("surface"),
        subtle: token("subtle"),
        inactive: token("inactive"),
        "line-strong": token("border-strong"),
        success: { DEFAULT: token("success"), tint: token("success-tint") },
        warning: { DEFAULT: token("warning"), tint: token("warning-tint") },
        danger: { DEFAULT: token("danger"), fill: token("danger-fill"), hover: token("danger-hover"), tint: token("danger-tint") },
        neutral: token("neutral"),
        // Legacy names, aliased to the semantic tokens in globals.css.
        navy: token("navy"),
        teal: token("teal"),
        bronze: token("bronze"),
        cloud: token("cloud"),
        ink: token("ink"),
        muted: token("muted"),
        line: token("line"),
        error: token("error"),
      },
      fontFamily: {
        sans: ["var(--font-sans)", "IBM Plex Sans", "Segoe UI", "system-ui", "sans-serif"],
        // Serif display face for headings, as on the landing page.
        display: ["Georgia", "Times New Roman", "serif"],
      },
      fontSize: {
        meta: ["12px", { lineHeight: "16px" }],
        table: ["13px", { lineHeight: "18px" }],
        body: ["14px", { lineHeight: "20px" }],
        section: ["16px", { lineHeight: "24px", fontWeight: "600" }],
        title: ["24px", { lineHeight: "32px", fontWeight: "600" }],
      },
      borderRadius: {
        control: "var(--radius-control)",
        panel: "var(--radius-panel)",
      },
      boxShadow: {
        // One subtle elevation level. `soft` is the legacy name for the same value.
        panel: "var(--shadow-1)",
        soft: "var(--shadow-1)",
        overlay: "0 12px 32px rgb(0 0 0 / 0.5), 0 0 0 1px rgb(11 110 117 / 0.25)",
      },
      transitionDuration: {
        fast: "120ms",
        base: "180ms",
      },
    },
  },
  plugins: [],
};

export default config;
