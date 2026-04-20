/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#fef7ee',
          100: '#fdedd6',
          200: '#fad7ac',
          300: '#f6ba77',
          400: '#f19340',
          500: '#ee7518',
          600: '#df5b0e',
          700: '#b9430e',
          800: '#933613',
          900: '#772f13',
          950: '#401507',
        },
      },
    },
  },
  plugins: [],
}
