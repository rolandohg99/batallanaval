import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Paleta naval: del cielo al fondo del mar.
        casco: '#0b1622', // fondo más profundo
        abismo: '#101f30', // superficies elevadas
        cubierta: '#17324a', // bordes y separadores
        mar: '#1e5f8c', // agua sin explorar
        espuma: '#7fd3f7', // acento claro
        baliza: '#f5b342', // acento cálido / atención
        fuego: '#e5484d', // impacto
        acero: '#8fa6bb', // texto secundario
      },
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Consolas', 'monospace'],
      },
      keyframes: {
        salpicadura: {
          '0%': { transform: 'scale(0.4)', opacity: '0' },
          '60%': { transform: 'scale(1.15)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        impacto: {
          '0%': { transform: 'scale(0.3)', opacity: '0' },
          '50%': { transform: 'scale(1.3)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        pulso: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.45' },
        },
      },
      animation: {
        salpicadura: 'salpicadura 320ms ease-out',
        impacto: 'impacto 360ms ease-out',
        pulso: 'pulso 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
