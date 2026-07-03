/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#4f46e5',
          dark: '#4338ca',
          light: '#eef2ff',
        },
        paid: '#f97316',
        upcoming: '#14b8a6',
        milestone: '#94a3b8',
        commitment: '#a78bfa',
        sidebar: {
          DEFAULT: '#0b1220',
          hover: '#151d2e',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(15,23,42,0.04), 0 1px 1px rgba(15,23,42,0.03)',
        pop: '0 10px 30px -10px rgba(15,23,42,0.25)',
      },
    },
  },
  plugins: [],
};
