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
          green: '#10B981',
          greenHover: '#059669',
          greenActive: '#047857',
          greenLight: '#ECFDF5',
          greenSoft: 'rgba(16, 185, 129, 0.14)',
          bgLight: '#F4F5F8',
          bgLightCard: '#FFFFFF',
          bgLightSidebar: '#F5F5F7',
          bgDark: '#030303',
          bgDarkCard: '#121215',
          bgDarkSidebar: '#09090B',
          textLightMain: '#0F172A',
          textLightMuted: '#64748B',
          textDarkMain: '#FFFFFF',
          textDarkMuted: 'rgba(255, 255, 255, 0.58)',
          borderLight: 'rgba(0, 0, 0, 0.07)',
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
          '0%': { opacity: '0', transform: 'scale(0.91) translateY(18px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        appleSheetIn: {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        appleContentIn: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        applePopoverIn: {
          '0%': { opacity: '0', transform: 'scale(0.93) translateY(-4px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        appleFadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
      animation: {
        'apple-pop': 'applePop 240ms cubic-bezier(0.16, 1, 0.3, 1)',
        'apple-spring-in': 'appleSpringIn 300ms cubic-bezier(0.22, 1.06, 0.36, 1)',
        'apple-sheet-in': 'appleSheetIn 320ms cubic-bezier(0.16, 1, 0.3, 1)',
        'apple-content-in': 'appleContentIn 240ms cubic-bezier(0.16, 1, 0.3, 1)',
        'apple-popover-in': 'applePopoverIn 200ms cubic-bezier(0.16, 1, 0.3, 1)',
        'apple-fade-in': 'appleFadeIn 190ms ease-out',
      },
    },
  },
  plugins: [],
}
