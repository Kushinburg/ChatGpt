import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Independent Store Finder',
  description: 'Find nearby jewelry stores and prioritize outreach for lab-grown diamond opportunities.'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
