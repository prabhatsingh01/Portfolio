const tone = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { bg: tone('bg'), surface: tone('surface'), ink: tone('ink'), accent: tone('accent') },
      fontFamily: { sans: ['"Inter Variable"', 'system-ui', 'sans-serif'], display: ['"Plus Jakarta Sans Variable"', '"Inter Variable"', 'sans-serif'] },
    },
  },
};
