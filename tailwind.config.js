/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Manrope", "sans-serif"],
      },
      boxShadow: {
        card: "0 24px 80px rgba(15, 23, 42, 0.14)",
        soft: "0 24px 70px rgba(15, 23, 42, 0.10)",
      },
      backgroundImage: {
        grain:
          "radial-gradient(circle at top, rgba(255,255,255,0.2), transparent 45%)",
      },
    },
  },
  plugins: [],
};
