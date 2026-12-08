/** @type {import('tailwindcss').Config} */
export default {
    content: ["./src/**/*.{js,jsx}", "./*.html"],
    theme: {
        extend: {
            colors: {
                dark: "var(--color-bg)",
                darkHover: "var(--color-surface)",
                light: "var(--color-text)",
                primary: "var(--color-primary)",
                onPrimary: "var(--color-on-primary)",
                accent: "var(--color-accent)",
                danger: "#ef4444",
            },
            fontFamily: {
                poppins: ["Poppins", "sans-serif"],
            },
            animation: {
                "up-down": "up-down 2s ease-in-out infinite alternate",
            },
        },
    },
    plugins: [],
}
