import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/manrope';
import '@fontsource-variable/jetbrains-mono';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { MOTION_KEY } from '../lib/motion';
import { BRAND, TAGLINE } from '../lib/brand';
import { THEME_KEY } from '../lib/theme';

// Social previews need absolute addresses: the public address of the hosted site.
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://zero1fi.github.io/epure';
const DESCRIPTION = 'Composez un PC, vérifiez la compatibilité de ses composants sur un catalogue de références réelles et regardez-le en 3D. Gratuit, sans compte, sans publicité.';

export const metadata: Metadata = {
  metadataBase: new URL(`${SITE}/`),
  title: `${BRAND} — ${TAGLINE}`,
  description: DESCRIPTION,
  openGraph: {
    type: 'website', locale: 'fr_FR', siteName: BRAND, title: `${BRAND} — ${TAGLINE}`, description: DESCRIPTION,
    images: [{ url: `${SITE}/og.png`, width: 1200, height: 630, alt: `${BRAND} : ${TAGLINE}` }],
  },
  twitter: { card: 'summary_large_image', title: `${BRAND} — ${TAGLINE}`, description: DESCRIPTION, images: [`${SITE}/og.png`] },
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
      <body>
        <a className="skip" href="#contenu">Aller au contenu</a>
        {children}
      </body>
    </html>
  );
}
