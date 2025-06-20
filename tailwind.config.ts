import type { Config } from "tailwindcss"

const config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
    "*.{js,ts,jsx,tsx,mdx}",
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        "primary-blue": "#1E3A8A",
        "primary-blue-hover": "#1E408F", // 5% darker for hover
        "success-green": "#059669",
        "success-green-darker": "#047857", // for hover
        "alert-red": "#DC2626", // Changed from orange as hex is red
        "alert-yellow-start": "#FEF3C7",
        "alert-yellow-end": "#FDE68A",
        "alert-yellow-border": "#F59E0B",
        "alert-yellow-icon": "#D97706",
        "alert-yellow-text": "#92400E",
        "text-primary": "#111827",
        "text-secondary": "#6B7280",
        "border-neutral": "#E5E7EB",
        "bg-neutral": "#F9FAFB",
        "bg-neutral-light": "#EFF6FF", // for upload hover
        "bg-neutral-darker": "#DBEAFE", // for upload active drag
        "success-banner-bg": "#D1FAE5",
        "success-banner-border": "#059669",
        "success-banner-text": "#064E3B",
        "error-banner-bg": "#FEE2E2",
        "error-banner-border": "#DC2626",
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg: "8px", // Cards
        md: "6px", // Buttons
        sm: "4px", // Inputs
      },
      boxShadow: {
        header: "0 1px 3px rgba(0,0,0,0.1)",
        card: "0 1px 3px rgba(0,0,0,0.1)",
        "input-focus": "0 0 0 3px rgba(30,58,138,0.1)",
        "button-hover": "0 4px 6px rgba(0,0,0,0.1)",
      },
      fontFamily: {
        sans: ["Inter", "sans-serif"],
        mono: ["SF Mono", "Monaco", "monospace"],
      },
      fontSize: {
        h1: ["32px", "40px"],
        h2: ["24px", "32px"],
        h3: ["20px", "28px"],
        h4: ["16px", "24px"],
        "body-lg": ["16px", "24px"],
        "body-reg": ["14px", "20px"],
        "body-sm": ["12px", "16px"],
      },
      spacing: {
        "4": "4px",
        "8": "8px",
        "12": "12px",
        "16": "16px",
        "20": "20px",
        "24": "24px",
        "32": "32px",
        "48": "48px",
        "64": "64px",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config

export default config
