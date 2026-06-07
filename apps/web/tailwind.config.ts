import type { Config } from "tailwindcss";

const config: Config = {
    content: ["./src/**/*.{ts,tsx}"],
    theme: {
        extend: {
            colors: {
                arena: {
                    50: "#f4f8ff",
                    100: "#dfe9ff",
                    200: "#b7ccff",
                    300: "#8daeff",
                    400: "#5a85ff",
                    500: "#3b63ff",
                    600: "#2d46d5",
                    700: "#2235a1",
                    800: "#1b2871",
                    900: "#141a45"
                },
                neon: {
                    cyan: "#27f6ff",
                    pink: "#ff3fd1",
                    lime: "#b7ff3f"
                }
            },
            boxShadow: {
                glow: "0 0 30px rgba(39, 246, 255, 0.35)"
            },
            keyframes: {
                float: {
                    "0%, 100%": { transform: "translateY(0px)" },
                    "50%": { transform: "translateY(-12px)" }
                }
            },
            animation: {
                float: "float 6s ease-in-out infinite"
            }
        }
    },
    plugins: []
};

export default config;
