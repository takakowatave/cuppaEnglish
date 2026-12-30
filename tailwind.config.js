/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        // 日本語も英字も同梱の Noto Sans JP を最優先にする（本人指定）。
        // OS 任せだと Android で中国語用の字形が選ばれることがあるため。読み込み前だけ OS のフォントで代替する
        sans: [
          'var(--font-noto-jp)', '"Noto Sans JP"',
          '"Hiragino Sans"', '"Hiragino Kaku Gothic ProN"', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif',
        ],
      },
      colors: {
        // Cuppa English: イラストの水色（ダスティブルー）に合わせた配色。RootLink の teal から変更。
        // DEFAULT は白文字とのコントラスト 4.88:1、dark は subtle 背景上で 6.4:1
        primary: {
          DEFAULT: '#55739a',
          hover:   '#3f5b7d',
          light:   '#dbe6f2',
          subtle:  '#eef3f9',
          dark:    '#3d5a7a',
          mid:     '#8099b5',
        },
        muted:   '#90a1b9',    // subdued icons and text (IPA, pin, labels)
        surface: '#f5f7fa',    // page background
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
