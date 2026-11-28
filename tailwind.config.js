/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#4C77A3',  // dusty blue (旧 teal-600 #009689)
          hover:   '#2F5277',  // dusty blue dark (旧 teal-800)
          light:   '#DCE7F3',  // dusty blue 100 (旧 teal-100)
          subtle:  '#F1F5FA',  // dusty blue 50 (旧 teal-50)
          dark:    '#3A6088',  // dusty blue 700 解説テキスト (旧 teal-700)
          mid:     '#7FA3C9',  // Cuppa dusty blue #7FA3C9 (旧 teal-400)
        },
        muted:   '#90a1b9',    // subdued icons and text (IPA, pin, labels)
        surface: '#f8fafc',    // page background
        dim:     '#6f777f',    // dimmed secondary text (quiz tabs)
        divider: '#dbe0e5',    // soft divider border (quiz tabs)
        line:    '#e2e8f0',    // standard borders
        premium: '#fff085',    // premium crown badge bg (Figma yellow-200)
        quiz: {
          review: '#ff8904',   // quiz needs-review status (Figma color/orange/400)
          hard:   '#C70036',   // quiz weak/hard status (Figma semantic/error/default)
        },
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
};
