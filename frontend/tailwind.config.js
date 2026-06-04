/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx}"
  ],
  theme: {
    extend: {
      colors: {
        primary: "var(--bg-primary)",
        secondary: "var(--bg-secondary)",
        card: "var(--bg-card)",
        hover: "var(--bg-hover)",
        void: "var(--bg-void)",
        input: "var(--bg-input)",
        purple: {
          accent: "var(--accent-purple)",
          light: "var(--accent-purple-light)",
        },
        customBorder: "var(--border)",
        success: "var(--success)",
        warning: "var(--warning)",
        danger: "var(--danger)",
        claude: "var(--claude-color)",
        gemini: "var(--gemini-color)",
        gpt: "var(--gpt-color)",
      },
      textColor: {
        primary: "var(--text-primary)",
        secondary: "var(--text-secondary)",
        muted: "var(--text-muted)",
      }
    },
  },
  plugins: [],
}
