import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { Toaster } from 'react-hot-toast';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Aegis Sandbox AI',
  description: 'Professional digital forensics, OSINT, IPDR analysis, ransomware investigation, evidence management, and AI-assisted reporting platform.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`dark ${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="bg-cyber-bg text-cyber-text min-h-screen antialiased relative">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(6,182,212,0.07),transparent_50%),radial-gradient(ellipse_at_bottom_left,rgba(139,92,246,0.05),transparent_50%)]"
        />
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: '#13192b',
              color: '#e2e8f0',
              border: '1px solid rgba(51, 65, 85, 0.7)',
              boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
            },
          }}
        />
      </body>
    </html>
  );
}
