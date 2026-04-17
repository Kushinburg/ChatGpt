import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f5f8ff',
          100: '#ebf0ff',
          500: '#2f5cff',
          700: '#2548cc'
        }
      }
    }
  },
  plugins: []
};

export default config;
