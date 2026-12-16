/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#60A5FA',
        accent: '#F9A8D4',
        surface: '#F8FAFC',
        text: '#1E293B',
        border: '#E2E8F0',
        success: '#22C55E',
        warning: '#F59E0B',
        danger: '#EF4444',
      },
      fontFamily: {
        sans: ['Inter', 'Poppins', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 30px rgba(15, 23, 42, 0.08)',
        glow: '0 10px 45px rgba(96, 165, 250, 0.28)',
      },
      backgroundImage: {
        hero: 'linear-gradient(120deg, #dbeafe 0%, #f8fafc 50%, #fce7f3 100%)',
      },
    },
  },
  plugins: [],
}
