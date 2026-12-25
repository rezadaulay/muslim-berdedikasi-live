import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'Muslim Berdedikasi 9',
  description: 'Bagikan kesan selama mengikuti Muslim Berdedikasi.',
  robots: { index: false, follow: false }
};
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><head><link rel="stylesheet" href="/brand/brand.css" /></head><body>{children}</body></html>;
}
