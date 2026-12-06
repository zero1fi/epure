'use client';

import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Component, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { reducedMotion } from '../../lib/motion';
import type { Example } from '../../lib/server/example';
import { SHARE_KEY } from '../../lib/portable';
import { Wordmark } from '../Logo';
import { ThemeToggle } from '../ThemeToggle';
import { Curtain, useIntro } from './Intro';
import { MotionToggle } from './MotionToggle';
import { Checks, Faq, Learn, Marquee, Numbers } from './Sections';
import styles from './landing.module.css';

const Machine = dynamic(() => import('./Machine'), { ssr: false });

const BUILDER = '/configurateur';

/** Without WebGL the page keeps its text and loses only the picture. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed
      ? <p className={styles.noScene}>La vue 3D ne peut pas s’afficher sur cet appareil.</p>
      : this.props.children;
  }
}

const menu = [
  ['methode', 'Méthode'], ['verdicts', 'Verdicts'], ['guide', 'Guide'], ['montage', 'Montage'], ['faq', 'FAQ'],
] as const;

const statuses = [
  { status: 'compatible', mark: '✓', title: 'Aucun conflit', text: 'Le contrôle a été fait avec des données connues des deux côtés.' },
  { status: 'attention', mark: '!', title: 'Attention', text: 'Ça fonctionne sous condition : mise à jour du BIOS, adaptateur, marge faible.' },
  { status: 'incompatible', mark: '✕', title: 'Incompatible', text: 'Un conflit est établi : socket, format, longueur, hauteur…' },
  { status: 'unknown', mark: '?', title: 'Non vérifié', text: 'La donnée manque. On vous le dit au lieu de supposer que tout va bien.' },
];

export function Landing({ example }: { example: Example | undefined }) {
  const chapters = useRef<HTMLDivElement>(null);
  const position = useRef(0);
  const progress = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const intro = useIntro(Boolean(example), page, stage);
  const references = example?.references.toLocaleString('fr-FR');

  useEffect(() => {
    // Links shared before the home page existed pointed here.
    if (location.hash.startsWith(SHARE_KEY)) location.replace(`${BUILDER}${location.hash}`);
  }, []);

  useEffect(() => {
    // Inertia on the wheel and eased jumps to anchors; native scrolling stays underneath.
    if (reducedMotion()) return;
    // Lenis would otherwise stand still on systems that ask for less motion.
    const lenis = new Lenis({ autoRaf: true, anchors: { offset: -20 }, lerp: 0.09, respectReducedMotion: false });
    return () => lenis.destroy();
  }, []);

  useEffect(() => {
    // A soft light that follows the mouse over the cards.
    const light = (e: PointerEvent) => {
      const card = (e.target as Element).closest?.<HTMLElement>('[data-spot]');
      if (!card) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty('--x', `${e.clientX - box.left}px`);
      card.style.setProperty('--y', `${e.clientY - box.top}px`);
    };
    addEventListener('pointermove', light, { passive: true });
    return () => removeEventListener('pointermove', light);
  }, []);

  useEffect(() => {
    const sections = () => [...(chapters.current?.children ?? [])] as HTMLElement[];
    // Chapter index, with decimals, of what sits at the middle of the screen.
    const measure = () => {
      const room = document.documentElement.scrollHeight - innerHeight;
      if (progress.current) progress.current.style.scale = `${room > 0 ? Math.min(1, scrollY / room) : 0} 1`;
      nav.current?.toggleAttribute('data-scrolled', scrollY > 40);
      // The section being read lights up in the menu.
      let current = '';
      for (const [id] of menu) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < innerHeight * 0.4) current = id;
      }
      nav.current?.querySelectorAll<HTMLElement>('[data-section]').forEach((a) => {
        a.toggleAttribute('data-active', a.dataset.section === current);
      });
      const middles = sections().map((s) => s.offsetTop + s.offsetHeight / 2);
      const eye = scrollY + innerHeight / 2 - (chapters.current?.offsetTop ?? 0);
      const next = middles.findIndex((m) => m > eye);
      if (next === 0) position.current = 0;
      else if (next < 0) position.current = middles.length - 1;
      else position.current = next - 1 + (eye - middles[next - 1]!) / (middles[next]! - middles[next - 1]!);
    };
    measure();
    addEventListener('scroll', measure, { passive: true });
    addEventListener('resize', measure);

    const seen = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute('data-seen', 'true');
        seen.unobserve(entry.target);
      }
    }, { threshold: 0.12 });
    document.querySelectorAll('[data-reveal]').forEach((el) => {
      el.setAttribute('data-seen', 'false');
      seen.observe(el);
    });
    return () => {
      removeEventListener('scroll', measure);
      removeEventListener('resize', measure);
      seen.disconnect();
    };
  }, []);

  return (
    <div ref={page} className={styles.page} data-intro={intro.phase}>
      <Curtain phase={intro.phase} />
      <MotionToggle />
      <div ref={progress} className={styles.progress} aria-hidden="true" />
      <header ref={nav} className={styles.nav}>
        <Link href="/" className={styles.logo}><Wordmark /></Link>
        <nav aria-label="Sections">
          {menu.map(([id, label]) => (
            <a key={id} href={`#${id}`} data-section={id}>{label}</a>
          ))}
        </nav>
        <div className={styles.navEnd}>
          <ThemeToggle />
          <Link href={BUILDER} className={styles.cta}>Monter mon PC <span aria-hidden="true">→</span></Link>
        </div>
      </header>

      <main id="contenu" tabIndex={-1}>
        <div className={styles.journey}>
          <div ref={stage} className={styles.stage} data-slot>
            <div className={styles.canvas}>
              {example
                ? <SceneBoundary><Machine layout={example.layout} position={position} intro={intro.phase} onStart={intro.start} onEnd={intro.end} /></SceneBoundary>
                : <p className={styles.noScene}>Catalogue non importé : l’exemple en 3D apparaîtra après l’import.</p>}
            </div>
            {example && <p className={styles.fidelity}>PC d’exemple — formes approximatives à l’échelle, pas des modèles officiels</p>}
          </div>

          <div ref={chapters} className={styles.chapters}>
            <section className={`${styles.chapter} ${styles.hero}`}>
              <h1><span>Montez-le</span> <em>avant</em> <span>de l’acheter.</span></h1>
              <p className={styles.lead}>
                Choisissez vos composants, voyez tout de suite s’ils vont ensemble et regardez la machine prendre forme en 3D.
              </p>
              <div className={styles.actions}>
                <Link href={BUILDER} className={`${styles.primary} ${styles.large}`}>Créer mon PC <span aria-hidden="true">→</span></Link>
                <a href="#methode" className={`${styles.secondary} ${styles.large}`}>Voir comment ça marche</a>
              </div>
              <a href="#methode" className={styles.cue}><span aria-hidden="true" />Faites défiler : le PC s’ouvre</a>
            </section>

            <section id="methode" className={styles.chapter}>
              <article className="glass" data-reveal>
                <span className={styles.step}>Choisir</span>
                <h2>Pièce par pièce, sans perdre le fil.</h2>
                <p>
                  Neuf familles de composants, une recherche et un filtre par marque. Les références qui ne vont pas avec
                  ce que vous avez déjà choisi sont masquées.
                </p>
                {example && (
                  <ul className={styles.partList}>
                    {example.parts.map((p) => <li key={p.name}><span>{p.category}</span>{p.name}</li>)}
                  </ul>
                )}
              </article>
            </section>

            <section className={styles.chapter}>
              <article className="glass" data-reveal>
                <span className={styles.step}>Vérifier</span>
                <h2>Un verdict, et ses raisons.</h2>
                <p>Socket, mémoire, BIOS, dimensions, connecteurs, puissance : chaque point est expliqué.</p>
                {example && (
                  <div className={styles.live}>
                    <p>Résultat réel pour ce PC d’exemple</p>
                    <strong data-status={example.verdict.status}>{example.verdict.title}</strong>
                    <dl>
                      <div><dt>sans conflit</dt><dd>{example.counts.clear}</dd></div>
                      <div><dt>à surveiller</dt><dd>{example.counts.attention}</dd></div>
                      <div><dt>incompatibles</dt><dd>{example.counts.incompatible}</dd></div>
                      <div><dt>non vérifiés</dt><dd>{example.counts.unverified}</dd></div>
                    </dl>
                  </div>
                )}
              </article>
            </section>

            <section className={styles.chapter}>
              <article className="glass" data-reveal>
                <span className={styles.step}>Regarder</span>
                <h2>Ouvrez le boîtier.</h2>
                <p>
                  Tournez autour, zoomez, passez en vue éclatée, retirez la vitre, masquez une famille de pièces, réglez la
                  lumière et la couleur RGB. Les formes sont dessinées à partir des cotes du catalogue.
                </p>
              </article>
            </section>

            <section className={styles.chapter}>
              <article className="glass" data-reveal>
                <span className={styles.step}>Garder</span>
                <h2>Enregistrez, partagez, reprenez quand vous voulez.</h2>
                <p>
                  Vos configurations restent dans votre navigateur. Partagez-les par lien, exportez-les en fichier ou en
                  tableur, et notez les prix que vous trouvez pour suivre le total.
                </p>
                <Link href={BUILDER} className={styles.primary}>Commencer le mien <span aria-hidden="true">→</span></Link>
              </article>
            </section>
          </div>
        </div>

        <Marquee />
        <Numbers example={example} />

        <section id="verdicts" className={styles.block}>
          <header data-reveal>
            <h2>Quatre réponses, pas deux.</h2>
            <p>Un configurateur qui répond toujours « compatible » ne sert à rien.</p>
          </header>
          <ul className={styles.statuses}>
            {statuses.map((s, i) => (
              <li key={s.status} className="glass" data-status={s.status} data-spot data-reveal style={{ '--d': `${i * 70}ms` } as CSSProperties}>
                <span aria-hidden="true">{s.mark}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <Checks rules={example?.rules} />
        <Learn />

        <section id="outils" className={styles.block}>
          <header data-reveal>
            <h2>Ce que le site fait, et ce qu’il ne fait pas encore.</h2>
          </header>
          <div className={styles.bento}>
            <article className={`glass ${styles.wide}`} data-reveal>
              <strong className={styles.figure}>{references ?? '—'}</strong>
              <p>
                références importées de BuildCores OpenDB. Elles ne sont pas vérifiées une à une ; certaines fiches sont
                complétées d’après les pages des fabricants, avec le lien.
              </p>
            </article>
            <article className="glass" data-reveal>
              <h3>Consommation</h3>
              <p>Une estimation indicative, avec le détail de ce qui est connu et de ce qui est supposé.</p>
            </article>
            <article className="glass" data-reveal>
              <h3>Prix</h3>
              <p>Ce sont les vôtres. Aucune source de prix n’est branchée et rien n’est inventé.</p>
            </article>
            <article className={`glass ${styles.wide}`} data-reveal>
              <h3>Pas encore là</h3>
              <p>Températures en °C (le catalogue ne donne aucune mesure thermique, seule la chaleur à évacuer est affichée), prix automatiques, modèles 3D officiels et comptes. Les FPS ne s’affichent que là où une mesure réelle existe, ce qui est encore rare.</p>
            </article>
          </div>
        </section>

        <Faq />

        <section className={`glass ${styles.final}`} data-reveal>
          <h2>Votre PC commence par une pièce.</h2>
          <Link href={BUILDER} className={`${styles.primary} ${styles.large}`}>Créer mon PC <span aria-hidden="true">→</span></Link>
        </section>
      </main>

      <footer className={styles.footer}>
        <p>
          Données <a href="https://github.com/buildcores/buildcores-open-db" target="_blank" rel="noreferrer">BuildCores OpenDB</a>{' '}
          (<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.fr" target="_blank" rel="noreferrer">CC BY-NC-SA 4.0</a>), converties et filtrées.
          Mesures <a href="https://opengpubenchmarks.com" target="_blank" rel="noreferrer">Open GPU Benchmarks</a>{' '}
          (<a href="https://creativecommons.org/licenses/by/4.0/deed.fr" target="_blank" rel="noreferrer">CC BY 4.0</a>).
          Les marques citées appartiennent à leurs propriétaires.
        </p>
        <p>
          Projet personnel non commercial, code sous <a href="https://polyformproject.org/licenses/noncommercial/1.0.0" target="_blank" rel="noreferrer">PolyForm Noncommercial 1.0.0</a>.
          Aucun cookie, aucun traceur.
        </p>
        <nav aria-label="Informations légales">
          <Link href="/mentions-legales">Mentions légales et licences</Link>
          <a href="https://github.com/zero1fi/epure" target="_blank" rel="noreferrer">Code source</a>
        </nav>
      </footer>
    </div>
  );
}
