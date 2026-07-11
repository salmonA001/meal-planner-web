import type { Metadata, Viewport } from 'next';
import { Inter, Manrope } from 'next/font/google';
import '@/styles/globals.css';
import { Providers } from './providers';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

const manrope = Manrope({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-manrope',
});

export const metadata: Metadata = {
  title: 'MealRandom - Smart Meal Planner',
  description: 'Personalized meal suggestions based on your preferences and dietary needs',
  themeColor: '#1A1A2E',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${manrope.variable} antialiased`}>
      <head>
        <link rel="preconnect" href="https://images.unsplash.com" />
        <link rel="preconnect" href="https://api.spoonacular.com" />
      </head>
      <body className="bg-background text-text min-h-screen">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}