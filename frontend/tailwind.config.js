/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          900: '#0b132b',
          800: '#1c2541',
          700: '#3a506b',
        },
        emergency: {
          red: '#e63946',
          lightRed: '#ff4d5a',
          warning: '#f77f00',
          yellow: '#fcbf49',
          success: '#2a9d8f',
          teal: '#48cae4',
        }
      }
    },
  },
  plugins: [],
}
