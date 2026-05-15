/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        pitch: { 50: '#f0fdf4', 500: '#22c55e', 900: '#14532d' },
        ipl: { 400: '#fbbf24', 500: '#f59e0b', 900: '#78350f' },
      },
    },
  },
  plugins: [],
}
