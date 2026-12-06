import Link from 'next/link';
import { Wordmark } from '../components/Logo';

export default function NotFound() {
  return (
    <main id="contenu" style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
      <div className="glass" style={{ padding: '44px 36px', borderRadius: 'var(--radius)', maxWidth: 460 }}>
        <p style={{ margin: 0, fontSize: 28 }}><Wordmark /></p>
        <h1 style={{ margin: '18px 0 8px', font: '780 34px/1.1 var(--display)', letterSpacing: '-0.03em' }}>Page introuvable</h1>
        <p style={{ margin: '0 0 24px', color: 'var(--muted)' }}>Cette adresse n’existe pas, ou plus.</p>
        <Link href="/" style={{ fontWeight: 700 }}>← Retour à l’accueil</Link>
      </div>
    </main>
  );
}
