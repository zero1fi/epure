'use client';

import { READING_SOURCE } from '@pcb/connectors/readings';
import type { Category } from '@pcb/domain';
import { useEffect, useState } from 'react';
import type { CandidatePage } from '../lib/candidates';
import { categoryLabels, summarize } from '../lib/labels';
import { MAX_COMPARED, useCompare } from '../lib/compare-store';
import { useBuilder } from '../lib/store';
import { CompareDialog } from './CompareDialog';
import { StatusBadge } from './StatusBadge';
import compareStyles from './compare.module.css';
import styles from './configurator.module.css';

const PAGE = 40;

export function CatalogPanel({ category }: { category: Category }) {
  const selection = useBuilder((s) => s.selection);
  const add = useBuilder((s) => s.add);
  const compared = useCompare((s) => s.items);
  const toggleCompared = useCompare((s) => s.toggle);
  const clearCompared = useCompare((s) => s.clear);
  const [comparing, setComparing] = useState(false);
  // Only references of the family on screen are shown in the bar.
  const shown = compared.filter((p) => p.category === category);
  const [search, setSearch] = useState('');
  const [brand, setBrand] = useState('');
  const [includeIncompatible, setIncludeIncompatible] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [page, setPage] = useState<CandidatePage>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    // Short delay so that typing does not send one request per keystroke.
    const timer = setTimeout(async () => {
      try {
        const response = await fetch('/api/candidates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ category, selection, search, brand: brand || undefined, includeIncompatible, limit }),
          signal: controller.signal,
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        setPage(body);
        setError(undefined);
        setLoading(false);
      } catch (cause) {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : 'Catalogue indisponible.');
        setLoading(false);
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [category, selection, search, brand, includeIncompatible, limit]);

  const selected = new Set([
    selection.cpu, selection.motherboard, selection.gpu, selection.case, selection.cooler, selection.psu,
    ...selection.ram, ...selection.storage, ...selection.fans.map((f) => f.id),
  ]);

  return (
    <>
      <div className={styles.filters}>
        <input
          type="search"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setLimit(PAGE); }}
          placeholder={`Rechercher : ${categoryLabels[category].toLowerCase()}`}
          aria-label="Rechercher un composant"
        />
        <select value={brand} onChange={(e) => { setBrand(e.target.value); setLimit(PAGE); }} aria-label="Marque">
          <option value="">Toutes les marques</option>
          {page?.brands.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <label className={styles.toggle}>
          <input type="checkbox" checked={includeIncompatible} onChange={(e) => setIncludeIncompatible(e.target.checked)} />
          Montrer les incompatibles
        </label>
        <p className={styles.count} role="status">
          {error ? error : loading ? 'Recherche…' : page && (
            <>
              {page.total.toLocaleString('fr-FR')} référence{page.total > 1 ? 's' : ''}
              {page.hidden > 0 && ` — ${page.hidden.toLocaleString('fr-FR')} incompatibles masquées`}
            </>
          )}
        </p>
      </div>

      <ul className={styles.results} aria-busy={loading}>
        {page?.items.map(({ product, status, findings }) => {
          const reason = findings.find((f) => f.status === status && status !== 'compatible');
          return (
            <li key={product.id} className={styles.result} data-selected={selected.has(product.id)}>
              <div className={styles.resultHead}>
                <span className={styles.brand}>{product.brand}</span>
                {status && <StatusBadge status={status} />}
              </div>
              <h3>{product.name}</h3>
              <p className={styles.specs}>{summarize(product) || 'Caractéristiques non renseignées'}</p>
              {reason && <p className={styles.reason}>{reason.message}</p>}
              <div className={styles.resultActions}>
                <span>
                  <a href={product.sources[0]?.url} target="_blank" rel="noreferrer">Fiche source</a>
                  {product.sources.filter((s) => s.name === READING_SOURCE).map((s, i) => (
                    <a key={s.url} className={styles.reading} href={s.url} target="_blank" rel="noreferrer">
                      {i === 0 ? 'Complétée chez le fabricant' : `(${i + 1})`}
                    </a>
                  ))}
                </span>
                <span className={styles.pair}>
                  <button
                    type="button"
                    className={compareStyles.toggle}
                    aria-pressed={compared.some((p) => p.id === product.id)}
                    disabled={shown.length >= MAX_COMPARED && !compared.some((p) => p.id === product.id)}
                    title={shown.length >= MAX_COMPARED && !compared.some((p) => p.id === product.id) ? `${MAX_COMPARED} références au plus` : undefined}
                    onClick={() => toggleCompared(product)}
                  >
                    Comparer
                  </button>
                <button type="button" onClick={() => add(product)}>
                  {product.category === 'ram' || product.category === 'storage'
                    ? 'Ajouter'
                    : selected.has(product.id) ? 'Choisi' : 'Choisir'}
                </button>
                </span>
              </div>
            </li>
          );
        })}
        {page && !page.items.length && !loading && <li className={styles.empty}>Aucune référence ne correspond.</li>}
        {page && page.items.length < page.total && limit < 400 && (
          <li><button type="button" className={styles.more} onClick={() => setLimit(limit + PAGE)}>Afficher plus</button></li>
        )}
      </ul>

      {shown.length > 0 && (
        <div className={compareStyles.bar}>
          <span><strong>{shown.length}</strong>/{MAX_COMPARED} à comparer{shown.length < 2 && ' : choisissez-en une autre'}</span>
          <div>
            <button type="button" disabled={shown.length < 2} onClick={() => setComparing(true)}>Comparer</button>
            <button type="button" onClick={clearCompared}>Vider</button>
          </div>
        </div>
      )}
      {comparing && shown.length >= 2 && <CompareDialog onClose={() => setComparing(false)} />}
    </>
  );
}
