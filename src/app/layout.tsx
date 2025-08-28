import type { Metadata } from 'next';
import { Toaster } from "@/components/ui/toaster";
import './globals.css';
import { cn } from '@/lib/utils';
import { MapsProvider } from './maps-provider';
import { Header } from '@/components/header';
import { Space_Grotesk, Inter } from 'next/font/google';

const spaceGrotesk = Space_Grotesk({ 
  subsets: ['latin'],
  variable: '--font-space-grotesk'
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter'
});

export const metadata: Metadata = {
  title: 'Fle-w',
  description: 'Revolutionizing Fleet Operations—Seamless, Smart, Real-Time.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className={cn('font-body antialiased', spaceGrotesk.variable, inter.variable)}>
        <MapsProvider>
          {children}
        </MapsProvider>
        <Toaster />
      </body>
    </html>
  );
}
