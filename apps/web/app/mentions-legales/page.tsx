import type { Metadata } from 'next';
import Link from 'next/link';
import { Wordmark } from '../../components/Logo';
import { ThemeToggle } from '../../components/ThemeToggle';
import { BRAND } from '../../lib/brand';
import styles from './legal.module.css';

export const metadata: Metadata = { title: `Mentions légales et licences — ${BRAND}` };

const REPO = 'https://github.com/zero1fi/epure';
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

const ext = { target: '_blank', rel: 'noreferrer' } as const;

export default function Page() {
  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <Link href="/" aria-label="Retour à l’accueil"><Wordmark /></Link>
        <ThemeToggle />
      </header>

      <main id="contenu" tabIndex={-1} className={`glass ${styles.card}`}>
        <h1>Mentions légales et licences</h1>
        <p className={styles.lead}>
          {BRAND} est un projet personnel, non commercial. Cette page dit qui le publie, ce qu’il utilise et sous quelles licences.
        </p>

        <section>
          <h2>Éditeur</h2>
          <p>
            Site publié à titre personnel et non professionnel par <a href="https://github.com/zero1fi" {...ext}>zero1fi</a> (pseudonyme GitHub).
            Pour toute question ou demande, ouvrez une discussion ou un ticket sur <a href={`${REPO}/issues`} {...ext}>le dépôt du projet</a>.
          </p>
        </section>

        <section>
          <h2>Hébergement</h2>
          <p>
            Site statique hébergé par GitHub Pages : GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.{' '}
            <a href="https://docs.github.com/fr/site-policy/privacy-policies/github-general-privacy-statement" {...ext}>Politique de confidentialité de GitHub</a>.
          </p>
        </section>

        <section>
          <h2>Ce que le site est, et n’est pas</h2>
          <ul>
            <li>Les vérifications de compatibilité sont <strong>indicatives</strong>. Elles reposent sur des données publiques non vérifiées une à une : confirmez toujours auprès du fabricant avant d’acheter.</li>
            <li>Le site ne vend rien, ne comporte ni publicité ni lien d’affiliation, et n’affiche aucun prix autre que ceux que vous saisissez vous-même.</li>
            <li>Les mesures en jeu ne sont affichées que lorsqu’une mesure réelle existe pour la même puce et la même mémoire. Rien n’est estimé.</li>
            <li>Les modèles 3D sont des formes approximatives, pas des modèles officiels des produits.</li>
            <li>Les noms de produits et de marques appartiennent à leurs propriétaires. {BRAND} n’est affilié à aucun fabricant ni revendeur.</li>
          </ul>
        </section>

        <section>
          <h2>Licence du code et du site</h2>
          <p>
            Le code, les textes, le logo et le design d’{BRAND} sont publiés sous licence{' '}
            <a href="https://polyformproject.org/licenses/noncommercial/1.0.0" {...ext}>PolyForm Noncommercial 1.0.0</a> :
            usage, copie et modification permis à des fins non commerciales, avec conservation de l’avis de droits d’auteur.
            Texte complet : <a href={`${REPO}/blob/main/LICENSE`} {...ext}>fichier LICENSE</a>. © 2026 zero1fi.
          </p>
        </section>

        <section>
          <h2>Données et attributions</h2>
          <ul>
            <li>
              <strong>Catalogue de composants :</strong> <a href="https://github.com/buildcores/buildcores-open-db" {...ext}>BuildCores OpenDB</a>,
              licence <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.fr" {...ext}>CC BY-NC-SA 4.0</a>.
              Les données ont été <strong>converties et filtrées</strong>, et certaines valeurs complétées d’après les pages des fabricants.
              Elles sont redistribuées ici sous la même licence : attribution, usage non commercial, partage dans les mêmes conditions.
              Elles ne sont pas vérifiées une à une et ne sont ni approuvées ni garanties par BuildCores.
            </li>
            <li>
              <strong>Mesures en jeu :</strong> <a href="https://opengpubenchmarks.com" {...ext}>Open GPU Benchmarks</a>,
              licence <a href="https://creativecommons.org/licenses/by/4.0/deed.fr" {...ext}>CC BY 4.0</a>. Mesures reprises sans modification.
            </li>
          </ul>
        </section>

        <section>
          <h2>Polices et logiciels libres</h2>
          <ul>
            <li>Polices Bricolage Grotesque, Manrope et JetBrains Mono : <a href="https://openfontlicense.org" {...ext}>SIL Open Font License 1.1</a> — <a href={`${base}/licences/polices-OFL-1.1.txt`}>textes complets</a>.</li>
            <li>Next.js, React, three.js, React Three Fiber, drei, Zustand, Zod et Lenis : licence MIT — <a href={`${base}/licences/logiciels.txt`}>avis et textes</a>.</li>
            <li>Liste détaillée : <a href={`${REPO}/blob/main/THIRD_PARTY_NOTICES.md`} {...ext}>THIRD_PARTY_NOTICES.md</a>.</li>
          </ul>
        </section>

        <section>
          <h2>Données personnelles et cookies</h2>
          <p>
            {BRAND} ne collecte aucune donnée personnelle, n’utilise aucun cookie, aucun traceur et aucun outil de mesure d’audience.
            Votre configuration, vos configurations enregistrées, les prix que vous saisissez, le thème et le réglage des animations
            sont conservés <strong>uniquement dans votre navigateur</strong> (stockage local : <code>pcb-selection</code>, <code>pcb-theme</code>, <code>pcb-motion</code>)
            et ne sont jamais envoyés. Vous pouvez les effacer en vidant les données du site dans votre navigateur.
            Comme pour tout site web, l’hébergeur peut enregistrer des journaux techniques (adresse IP) selon sa propre politique.
          </p>
        </section>

        <p className={styles.back}><Link href="/">← Retour à l’accueil</Link></p>
      </main>
    </div>
  );
}
