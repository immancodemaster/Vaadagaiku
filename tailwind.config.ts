import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Brand palette, modelled on US rental apps (Zillow, Apartments.com, Zumper):
        // white surfaces, one confident "trust" blue for actions, near-black text.
        // Blue is also familiar to Indian users from 99acres, Paytm and bank apps.
        // brand-500 on white = 6.0:1, brand-600 = 7.8:1 (WCAG AA).
        brand: {
          50: '#eff5ff',
          100: '#dbe8fe',
          200: '#bfd5fe',
          300: '#93b8fd',
          400: '#2f74f0',
          500: '#0f5bd8',
          600: '#0b4bb5',
          700: '#0a3d93',
          800: '#0b3275',
          900: '#0c2856',
        },
        // Warm marigold accent (Tamil Nadu festive / kolam colour) for highlights such as
        // "Featured" and offers. Use with dark text: #f5a524 on gray-900 = 8.7:1.
        accent: {
          50: '#fff8eb',
          100: '#feedc7',
          200: '#fdd98a',
          400: '#f5a524',
          500: '#e08e0b',
          700: '#92400e',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'var(--font-tamil)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [require('@tailwindcss/forms')],
};

export default config;
