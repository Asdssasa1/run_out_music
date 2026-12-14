/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // theme surfaces (switch between dark / light via CSS variables)
        base: v('bg'),
        surface: v('surface'),
        card: v('card'),
        raised: v('raised'),
        line: v('line'),
        ink: v('ink'),
        dim: v('dim'),
        faint: v('faint'),
        // user-selectable accent (amber vinyl, emerald, cobalt, ruby, custom)
        accent: v('accent'),
        'accent-ink': v('accent-ink'),
        // preservation pipeline
        risk: v('risk'),
        work: v('work'),
        safe: v('safe'),
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Cascadia Mono', 'Consolas', 'Menlo', 'monospace'],
      },
      opacity: { 12: '0.12', 35: '0.35', 65: '0.65', 85: '0.85' },
      boxShadow: {
        glow: '0 0 0 1px rgb(var(--accent) / 0.35), 0 8px 30px -8px rgb(var(--accent) / 0.45)',
      },
      keyframes: {
        'fade-in': { from: { opacity: 0 }, to: { opacity: 1 } },
        'pop-in': { from: { opacity: 0, transform: 'scale(.96)' }, to: { opacity: 1, transform: 'none' } },
      },
      animation: {
        'fade-in': 'fade-in .25s ease-out both',
        'pop-in': 'pop-in .18s ease-out both',
      },
    },
  },
  plugins: [],
};
