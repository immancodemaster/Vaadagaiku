import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/contexts/AuthContext';
import { LanguageProvider } from '@/contexts/LanguageContext';
import SplashGate from '@/components/SplashGate';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Vaadagaiku – Rent Simplified',
  description: 'Find and list rental properties in Thanjavur and beyond.',
  manifest: '/manifest.json',
  icons: {
    icon: [{ url: '/logo.svg', type: 'image/svg+xml' }, { url: '/favicon-48.png', sizes: '48x48', type: 'image/png' }],
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#f97316',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ta">
      <body className={inter.className}>
        <AuthProvider>
          <LanguageProvider>
            <SplashGate />
            <main className="min-h-screen max-w-md mx-auto bg-white shadow-sm">
              {children}
            </main>
          </LanguageProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
