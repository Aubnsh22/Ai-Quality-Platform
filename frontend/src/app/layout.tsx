import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import AuthGate from '../components/AuthGate';
import QueryProvider from '../components/QueryProvider';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'AI Software Quality Platform',
  description: 'Automated GitHub PR Code Reviews & Quality Assurance Dashboard',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} bg-zinc-950 text-zinc-100 min-h-screen antialiased selection:bg-indigo-500 selection:text-white`}>
        <QueryProvider><AuthGate>{children}</AuthGate></QueryProvider>
      </body>
    </html>
  );
}
