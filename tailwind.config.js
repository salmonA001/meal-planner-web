/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: '#1A1A2E',
        secondary: '#F5F0E1',
        accent: '#E8A87C',
        background: '#FDFBF7',
        surface: '#FFFFFF',
        surfaceAlt: '#F7F2EA',
        text: '#1A1A2E',
        textSoft: '#6B6B6B',
        muted: '#A0A0A0',
        border: '#E8E0D8',
        danger: '#D32F2F',
        success: '#2E7D32',
        warning: '#F57F17',
        tintBlue: '#E3F2FD',
        tintBlueInk: '#1565C0',
        tintOrange: '#FFF3E0',
        tintOrangeInk: '#E65100',
        tintGreen: '#E8F5E9',
        tintGreenInk: '#2E7D32',
      },
      borderRadius: {
        'pill': '9999px',
        'xs': '4px',
        'sm': '8px',
        'md': '12px',
        'lg': '16px',
        'xl': '24px',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'soft': '0 2px 12px rgba(0,0,0,0.04)',
        'card': '0 4px 24px rgba(0,0,0,0.06)',
      },
    },
  },
  plugins: [],
}