tailwind = window.tailwind || {};
tailwind.config = {
  theme: {
    extend: {
      fontFamily: {
        sans: ["Manrope", "sans-serif"],
      },
      //   colors: {
      //     brand: {
      //       50: "#fff1f2",
      //       100: "#ffe4e8",
      //       200: "#ffcdd4",
      //       300: "#ff9daa",
      //       400: "#fb7185",
      //       500: "#cf3d4f",
      //       600: "#b82e40",
      //       700: "#922233",
      //       800: "#641724",
      //     },
      //     ink: "#16171d",
      //     mist: "#f4f5f7",
      //   },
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
};
