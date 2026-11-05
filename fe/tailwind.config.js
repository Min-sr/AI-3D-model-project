/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        muji: {
          red: '#7f0019',
          'red-dark': '#5c0013',
          'red-light': '#9a001f',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Noto Sans', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
      aspectRatio: {
        '3/4': '3 / 4',
      },
    },
  },
  plugins: [],
}
