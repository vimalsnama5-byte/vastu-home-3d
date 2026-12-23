import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Vastu Home 3D – plot to quotation simulator',
  description: 'Generate Vastu-compliant home layouts in 3D for 1–6 cent plots with interiors, structure, MEP and cost.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
