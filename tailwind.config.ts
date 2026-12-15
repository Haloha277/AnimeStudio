import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        base: '#0A0A0B',
        elevated: '#121214',
        surface: '#1A1A1D',
        foreground: '#F5F5F7',
        secondary: '#A1A1A6',
        tertiary: '#6E6E73',
        accent: {
          DEFAULT: '#7C5CFF',
          blue: '#5C9DFF',
          foreground: '#F5F5F7',
        },
        status: {
          success: '#30D158',
          warning: '#FF9F0A',
          error: '#FF453A',
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        sans: ['"DM Sans"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      borderRadius: {
        sm: '8px',
        md: '12px',
        lg: '16px',
        xl: '20px',
      },
    },
  },
  plugins: [],
};

export default config;
