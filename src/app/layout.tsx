import type { Metadata, Viewport } from 'next';
import { T } from '@/lib/textos';
import './globals.css';

export const metadata: Metadata = {
  title: T.app.titulo,
  description: T.app.lema,
};

export const viewport: Viewport = {
  themeColor: '#0b1622',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
