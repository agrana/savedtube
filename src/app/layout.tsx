import type { Metadata } from 'next';
import { Source_Sans_3, Syne } from 'next/font/google';
import './globals.css';
import Providers from '@/components/Providers';
import Footer from '@/components/Footer';

const sourceSans = Source_Sans_3({
  subsets: ['latin'],
  variable: '--font-source-sans',
  display: 'swap',
});

const syne = Syne({
  subsets: ['latin'],
  variable: '--font-syne',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'SavedTube - Learning Paths',
  description: 'Turn a learning goal into a guided path of video lessons.',
  icons: {
    icon: [
      {
        url: '/savedtube-logo-mystic-256.png',
        type: 'image/png',
        sizes: '256x256',
      },
    ],
    shortcut: '/savedtube-logo-mystic-256.png',
    apple: '/apple-icon.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${sourceSans.variable} ${syne.variable} font-sans flex flex-col min-h-screen bg-paper text-ink antialiased`}
        suppressHydrationWarning
      >
        <Providers>
          <main className="flex-1">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
