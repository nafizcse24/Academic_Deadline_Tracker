/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        gray: {
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
        },
        student: {
          primary: '#2563eb',
          secondary: '#3b82f6',
          sidebarBg: '#1e3a8a',
        },
        admin: {
          primary: '#4f46e5',
          secondary: '#6366f1',
          sidebarBg: '#312e81',
        }
      },
      backgroundImage: {
        'student-gradient': 'linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)',
        'admin-gradient': 'linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)',
      },
      spacing: {
        'sidebar': 'var(--sidebar-width, 240px)',
        'navbar': 'var(--navbar-height, 60px)',
      },
      animation: {
        fadeInUp: 'fadeInUp 0.3s ease-out forwards',
        scaleIn: 'scaleIn 0.2s ease-out forwards',
        slideUp: 'slideUp 0.3s ease-out forwards',
        blink: 'blink 1.5s infinite',
        softPulse: 'softPulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        softPulse: {
          '0%, 100%': { opacity: 1 },
          '50%': { opacity: 0.75 },
        },
        fadeInUp: {
          '0%': { opacity: 0, transform: 'translateY(10px)' },
          '100%': { opacity: 1, transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: 0, transform: 'scale(0.95)' },
          '100%': { opacity: 1, transform: 'scale(1)' },
        },
        slideUp: {
          '0%': { opacity: 0, transform: 'translateY(100%)' },
          '100%': { opacity: 1, transform: 'translateY(0)' },
        },
        blink: {
          '0%, 100%': { opacity: 1 },
          '50%': { opacity: 0.5 },
        }
      }
    },
  },
  plugins: [],
}

