import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'My Money Manager',
  description:
    'Track every rupee you earn and spend, manage your ₹5,000 monthly budget, and stay on top of bills and savings goals.',
  applicationName: 'My Money Manager',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Money Manager',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#0f172a',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-slate-50 text-slate-900 font-sans selection:bg-emerald-100">
        {children}
      </body>
    </html>
  );
}
