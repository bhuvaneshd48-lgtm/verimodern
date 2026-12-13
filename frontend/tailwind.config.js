/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        parchment: '#F3EFE6',
        sand: '#EAE4D7',
        paper: '#FAF8F3',
        ink: '#1C1917',
        inkMuted: '#57534E',
        blueprint: '#1D4ED8',
        terracotta: '#D97706',
        forest: '#059669',
        signal: '#DC2626',
        plum: '#6D28D9',
        bezel: '#141413',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'monospace'],
      },
      boxShadow: {
        tactile: '3px 3px 0px #1C1917',
        'tactile-sm': '2px 2px 0px #1C1917',
        'tactile-lg': '5px 5px 0px #1C1917',
      },
    },
  },
  plugins: [],
}
