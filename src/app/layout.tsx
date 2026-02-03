import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AMZIMAGES - Amazon Perfume Listing Generator',
  description: 'Generate Amazon-compliant listing images for perfume products',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
