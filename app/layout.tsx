import type { Metadata, Viewport } from 'next';
import { Inter, Catamaran } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/contexts/AuthContext';
import { LanguageProvider } from '@/contexts/LanguageContext';
import SplashGate from '@/components/SplashGate';
import MetaPixel from '@/components/MetaPixel';
import AndroidBackButton from '@/components/AndroidBackButton';
import { InstallPromptCatcher } from '@/components/AddToHomeCard';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
// Inter has no Tamil letters; Catamaran (also the logo font) covers Tamil so weights match.
const tamil = Catamaran({ subsets: ['tamil'], weight: ['400', '500', '600', '700', '800'], variable: '--font-tamil' });

const SITE = process.env.NEXT_PUBLIC_APP_URL || 'https://vaadagaiku.vercel.app';
const DESCRIPTION = 'Find and list rental houses, rooms and shops in Thanjavur, Thiruvarur and nearby towns. Call or WhatsApp owners directly.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: 'Vaadagaiku – Rent Simplified',
  description: DESCRIPTION,
  openGraph: {
    type: 'website',
    siteName: 'Vaadagaiku',
    title: 'Vaadagaiku – வாடகைக்கு வீடு, கடை, ரூம்',
    description: DESCRIPTION,
    url: SITE,
    locale: 'ta_IN',
    images: [{ url: '/icon-512.png', width: 512, height: 512, alt: 'Vaadagaiku' }],
  },
  twitter: { card: 'summary', title: 'Vaadagaiku – Rent Simplified', description: DESCRIPTION },
  manifest: '/manifest.json',
  icons: {
    icon: [{ url: '/logo.svg', type: 'image/svg+xml' }, { url: '/favicon-48.png', sizes: '48x48', type: 'image/png' }],
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#0f5bd8',
  width: 'device-width',
  initialScale: 1,
  // No maximumScale: people must be able to pinch-zoom (older owners, small text).
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ta">
      <body className={`${inter.variable} ${tamil.variable} font-sans`}>
        <AuthProvider>
          <LanguageProvider>
            <SplashGate />
            <MetaPixel />
            <AndroidBackButton />
            <InstallPromptCatcher />
            <main className="min-h-screen max-w-md mx-auto bg-white shadow-sm overflow-x-clip">
              {children}
            </main>
          </LanguageProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
