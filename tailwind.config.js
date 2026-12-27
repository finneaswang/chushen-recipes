/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#FAF7F2',
        terracotta: { DEFAULT: '#D9532F', dark: '#B8431F', light: '#FBE9E2' },
        sage: { DEFAULT: '#7C9A7E', dark: '#5E7D61', light: '#E8F0E6' },
        charcoal: { DEFAULT: '#1F1C18', soft: '#5A534B', muted: '#8C847A' },
        line: '#ECE5DA',
      },
      fontFamily: {
        serif: ['"Noto Serif SC"', '"Songti SC"', '"STSong"', 'SimSun', 'serif'],
        sans: ['"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(31,28,24,0.04), 0 4px 16px rgba(31,28,24,0.06)',
        lift: '0 8px 30px rgba(31,28,24,0.12)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'slide-up': { from: { opacity: '0', transform: 'translateY(16px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        'slide-left': { from: { transform: 'translateX(100%)' }, to: { transform: 'translateX(0)' } },
        wobble: { '0%,100%': { transform: 'rotate(0)' }, '25%': { transform: 'rotate(-8deg)' }, '75%': { transform: 'rotate(8deg)' } },
      },
      animation: {
        'fade-in': 'fade-in .2s ease-out',
        'slide-up': 'slide-up .25s ease-out',
        'slide-left': 'slide-left .25s ease-out',
        wobble: 'wobble .4s ease-in-out',
      },
    },
  },
  plugins: [],
};
