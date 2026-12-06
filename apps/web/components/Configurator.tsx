'use client';

import { checkBuild } from '@pcb/compat';
import type { Category } from '@pcb/domain';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { categoryLabels, categoryOrder, verdictText } from '../lib/labels';
import { decodeShare, SHARE_KEY, type Portable } from '../lib/portable';
import { selectionIds, toBuild } from '../lib/selection';
import { STORAGE_KEY, useBuilder } from '../lib/store';
import { Bilan } from './Bilan';
import { CatalogPanel } from './CatalogPanel';
import { CategoryRail, filledCategories } from './CategoryRail';
import { ReceiveDialog } from './ReceiveDialog';
import { Wordmark } from './Logo';
import { Stage } from './Stage';
import { SummaryPanel } from './SummaryPanel';
import { ThemeToggle } from './ThemeToggle';
import styles from './configurator.module.css';

type View = 'catalog' | 'workbench' | 'summary';

const views: { id: View; label: string }[] = [
  { id: 'catalog', label: 'Composants' },
  { id: 'workbench', label: '3D et cotes' },
  { id: 'summary', label: 'Ma config' },
];

export function Configurator() {
  const selection = useBuilder((s) => s.selection);
  const products = useBuilder((s) => s.products);
  const remember = useBuilder((s) => s.remember);
  const [category, setCategory] = useState<Category>('cpu');
  const [view, setView] = useState<View>('catalog');
  const [restored, setRestored] = useState(false);
  const [bilan, setBilan] = useState(false);
  const [incoming, setIncoming] = useState<Portable | 'invalid'>();

  // Restore the saved selection after the first render, to match the server output.
  useEffect(() => {
    void Promise.resolve(useBuilder.persist.rehydrate()).then(() => setRestored(true));
  }, []);

  // Another tab saved something: reload, so that this one does not overwrite it later.
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) void useBuilder.persist.rehydrate();
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  // A share link is read once the local state is back, then removed from the address bar.
  useEffect(() => {
    if (!restored) return;
    const read = () => {
      if (!location.hash.startsWith(SHARE_KEY)) return;
      setIncoming(decodeShare(location.hash.slice(SHARE_KEY.length)) ?? 'invalid');
      history.replaceState(null, '', location.pathname + location.search);
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [restored]);

  const missing = selectionIds(selection).filter((id) => !products[id]).join(',');
  useEffect(() => {
    if (!missing) return;
    void fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: missing.split(',') }),
    })
      .then((r) => (r.ok ? r.json() : { products: [] }))
      .then((body) => remember(body.products))
      // Server unreachable: the catalogue panel reports it, and a reload retries.
      .catch(() => {});
  }, [missing, remember]);

  const build = useMemo(() => toBuild(selection, (id) => products[id]), [selection, products]);
  const report = useMemo(() => checkBuild(build), [build]);

  const filled = filledCategories(selection).size;
  const unverified = report.findings.filter((f) => f.status === 'non_verifie' && f.essential).length;
  const verdict = verdictText(report.verdict, unverified);

  const pick = (next: Category) => {
    setCategory(next);
    setView('catalog');
  };

  return (
    <div className={styles.shell} data-view={view}>
      <header className={`glass ${styles.topbar}`}>
        <h1><Link href="/" title="Retour à l’accueil"><Wordmark /></Link></h1>
        <div className={styles.status} data-status={filled ? verdict.status : 'idle'}>
          <span className={styles.progress} aria-hidden="true">
            {categoryOrder.map((c, i) => <i key={c} data-on={i < filled} />)}
          </span>
          <span><strong>{filled}/{categoryOrder.length}</strong> familles{filled > 0 && ` — ${verdict.title}`}</span>
        </div>
        <p>Données <a href="https://github.com/buildcores/buildcores-open-db" target="_blank" rel="noreferrer">BuildCores OpenDB</a>,{' '}
          <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.fr" target="_blank" rel="noreferrer">CC BY-NC-SA 4.0</a>,
          converties et filtrées. Non vérifiées une à une. Projet non commercial.</p>
        <button type="button" className={styles.finish} onClick={() => setBilan(true)} disabled={!filled}>Bilan</button>
        <ThemeToggle />
      </header>

      <CategoryRail current={category} selection={selection} onPick={pick} />

      <section className={`glass ${styles.catalog}`} aria-label="Catalogue">
        <h2 className={styles.catalogTitle}>{categoryLabels[category]}</h2>
        {/* Keyed by category so that search and filters restart with each one. */}
        {restored && <CatalogPanel key={category} category={category} />}
      </section>

      <main className={`glass ${styles.center}`}>
        <Stage build={build} report={report} />
      </main>

      <aside className={`glass ${styles.summary}`} aria-label="Récapitulatif">
        {restored && <SummaryPanel build={build} report={report} onPick={pick} onImport={setIncoming} onReport={() => setBilan(true)} />}
      </aside>

      <nav className={`glass ${styles.tabs}`} aria-label="Vues">
        {views.map((v) => (
          <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}>{v.label}</button>
        ))}
      </nav>

      {bilan && <Bilan build={build} report={report} onClose={() => setBilan(false)} />}

      {incoming && <ReceiveDialog incoming={incoming} onClose={() => setIncoming(undefined)} />}
    </div>
  );
}
