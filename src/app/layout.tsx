import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Psychometric Guidance Platform',
    template: '%s | Psychometric Guidance',
  },
  description:
    'A deterministic psychometric guidance platform for students in Grades 8 to 12: nine authored assessments, student and counsellor reports, parent summaries and school administration.',
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#172554',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={inter.variable}>{children}</body>
    </html>
  );
}
