import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/manrope';
import '@fontsource-variable/jetbrains-mono';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { MOTION_KEY } from '../lib/motion';
import { BRAND, TAGLINE } from '../lib/brand';
import { THEME_KEY } from '../lib/theme';

export const metadata: Metadata = {
  title: `${BRAND} — ${TAGLINE}`,
  description: 'Composez un PC, vérifiez la compatibilité de ses composants et regardez-le en 3D.',
};

export const viewport: Viewport = { themeColor: '#e9ebf5' };

const themeScript = `try{if(localStorage.getItem('${THEME_KEY}')==='dark')document.documentElement.dataset.theme='dark';if(localStorage.getItem('${MOTION_KEY}')==='off')document.documentElement.dataset.motion='off'}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The saved theme and motion choice are applied before the first paint, so React must accept the attribute.
    <html lang="fr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
