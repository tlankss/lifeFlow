/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        emeraldBrand: '#10B981',
        bgLight: '#F4F5F8',
        bgDark: '#030303',
        cardDark: '#121215',
      },
    },
  },
  plugins: [],
}
