/** The reading part of the home page, below the machine. */
import type { CSSProperties } from 'react';
import { categoryLabels, categoryOrder } from '../../lib/labels';
import type { Example } from '../../lib/server/example';
import { checks, faq, glossary, mistakes, steps } from './content';
import { Counter } from './Counter';
import { Guide } from './Guide';
import page from './landing.module.css';
import styles from './sections.module.css';

const delay = (i: number) => ({ '--d': `${i * 70}ms` }) as CSSProperties;

/** Decorative band: the nine families, sliding past. */
export function Marquee() {
  const names = categoryOrder.map((c) => categoryLabels[c]);
  return (
    <div className={styles.marquee} aria-hidden="true">
      <div>
        {[0, 1].map((copy) => (
          <ul key={copy}>{names.map((n) => <li key={n}>{n}</li>)}</ul>
        ))}
      </div>
    </div>
  );
}

export function Numbers({ example }: { example: Example | undefined }) {
  if (!example) return null;
  return (
    <section className={page.block}>
      <header data-reveal>
        <h2>Un vrai catalogue, pas une vitrine.</h2>
        <p>Les références proviennent d’une base ouverte. Voici ce qu’elle contient sur cette installation.</p>
      </header>
      <ul className={styles.numbers}>
        {categoryOrder.map((c, i) => (
          <li key={c} data-reveal data-spot style={delay(i % 3)}>
            <strong><Counter value={example.categories[c] ?? 0} /></strong>
            <span>{categoryLabels[c]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Checks({ rules }: { rules: number | undefined }) {
  return (
    <section id="controles" className={page.block}>
      <header data-reveal>
        <h2>{rules ? `${rules} contrôles à chaque changement.` : 'Contrôlé à chaque changement.'}</h2>
        <p>Chaque pièce ajoutée relance la vérification. Voici ce qui est regardé.</p>
      </header>
      <div className={styles.checks}>
        {checks.map((c, i) => (
          <article key={c.title} data-reveal data-spot style={delay(i % 3)}>
            <h3>{c.title}</h3>
            <ul>{c.items.map((item) => <li key={item}>{item}</li>)}</ul>
          </article>
        ))}
      </div>
    </section>
  );
}

export function Learn() {
  return (
    <>
      <section id="guide" className={page.block}>
        <header data-reveal>
          <h2>Bien choisir chaque pièce.</h2>
          <p>Neuf familles, leur rôle et les points à vérifier. Choisissez-en une.</p>
        </header>
        <Guide />
      </section>

      <section id="montage" className={page.block}>
        <header data-reveal>
          <h2>Le montage, en huit étapes.</h2>
          <p>Un ordre qui évite de démonter pour recommencer. La notice de vos pièces reste la référence.</p>
        </header>
        <ol className={styles.timeline}>
          {steps.map((s, i) => (
            <li key={s.title} data-reveal data-spot>
              <span aria-hidden="true">{i + 1}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={page.block}>
        <header data-reveal>
          <h2>Les erreurs qui font perdre une soirée.</h2>
        </header>
        <ul className={styles.mistakes}>
          {mistakes.map((m, i) => (
            <li key={m.title} data-reveal data-spot style={delay(i % 3)}>
              <h3>{m.title}</h3>
              <p>{m.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="lexique" className={page.block}>
        <header data-reveal>
          <h2>Le jargon, en clair.</h2>
        </header>
        <dl className={`glass ${styles.glossary}`} data-reveal>
          {glossary.map(([term, text]) => (
            <div key={term}><dt>{term}</dt><dd>{text}</dd></div>
          ))}
        </dl>
      </section>
    </>
  );
}

export function Faq() {
  return (
    <section id="faq" className={page.block}>
      <header data-reveal>
        <h2>Questions fréquentes.</h2>
      </header>
      <div className={styles.faq}>
        {faq.map(([question, answer]) => (
          <details key={question} className="glass" data-reveal>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
