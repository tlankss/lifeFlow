/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        wechat: {
          green: '#07C160',
          greenHover: '#06AD56',
          greenActive: '#059B4D',
          greenLight: '#E8F8F0',
          greenSoft: 'rgba(7, 193, 96, 0.12)',
          bgLight: '#EDEDED',
          bgLightCard: '#FFFFFF',
          bgLightSidebar: '#F5F5F5',
          bgDark: '#111111',
          bgDarkCard: '#1E1E1E',
          bgDarkSidebar: '#181818',
          textLightMain: '#191919',
          textLightMuted: '#7F7F7F',
          textDarkMain: '#EDEDED',
          textDarkMuted: '#8D8D8D',
          borderLight: '#E5E5E5',
          borderDark: 'rgba(255, 255, 255, 0.08)',
        }
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', '"SF Pro Text"', '"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', 'sans-serif'],
      },
      backdropBlur: {
        xs: '2px',
      },
      transitionTimingFunction: {
        'apple-spring': 'cubic-bezier(0.16, 1, 0.3, 1)',
        'apple-bounce': 'cubic-bezier(0.34, 1.25, 0.64, 1)',
        'apple-ease': 'cubic-bezier(0.25, 0.1, 0.25, 1)',
      },
      boxShadow: {
        'apple-card': '0 2px 8px -2px rgba(0, 0, 0, 0.05), 0 0 0 1px rgba(0, 0, 0, 0.06)',
        'apple-card-hover': '0 8px 24px -4px rgba(0, 0, 0, 0.08), 0 0 0 1px rgba(0, 0, 0, 0.08)',
        'apple-float': '0 16px 36px -8px rgba(0, 0, 0, 0.14), 0 0 0 1px rgba(0, 0, 0, 0.06)',
        'apple-modal': '0 32px 64px -16px rgba(0, 0, 0, 0.22), 0 0 0 1px rgba(0, 0, 0, 0.08)',
      },
      keyframes: {
        applePop: {
          '0%': { transform: 'scale(0.85)' },
          '60%': { transform: 'scale(1.12)' },
          '100%': { transform: 'scale(1)' },
        },
        appleSpringIn: {
          '0%': { opacity: '0', transform: 'scale(0.96) translateY(6px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        appleSheetIn: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        appleFadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
      animation: {
        'apple-pop': 'applePop 240ms cubic-bezier(0.16, 1, 0.3, 1)',
        'apple-spring-in': 'appleSpringIn 320ms cubic-bezier(0.16, 1, 0.3, 1)',
        'apple-sheet-in': 'appleSheetIn 360ms cubic-bezier(0.16, 1, 0.3, 1)',
        'apple-fade-in': 'appleFadeIn 180ms ease-out',
      },
    },
  },
  plugins: [],
}
