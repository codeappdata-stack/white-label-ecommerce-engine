/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fff0f1',
          100: '#ffe1e4',
          500: '#c91f31',
          600: '#ab1526',
          700: '#8c0e1e',
        },
      },
    },
  },
  plugins: [],
};
