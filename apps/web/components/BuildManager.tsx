'use client';

/** Saved configurations, share link and exports. Everything stays in this browser. */
import { BRAND } from '../lib/brand';
import { useRef, useState } from 'react';
import { categoryLabels } from '../lib/labels';
import { encodeShare, MAX_FILE_BYTES, readFile, SHARE_KEY, toCsv, toFile, toPortable, type Portable } from '../lib/portable';
import { formatDay, formatEuros, today, total } from '../lib/prices';
import { isEmpty, isUnsaved, MAX_SAVED, sameSelection } from '../lib/saved';
import { selectionIds } from '../lib/selection';
import { useBuilder } from '../lib/store';
import styles from './configurator.module.css';

const localHosts = ['localhost', '127.0.0.1', '[::1]'];

function download(name: string, type: string, content: string) {
  const link = document.createElement('a');
  link.download = name;
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

const fileName = (name: string) =>
  name.normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'mon-pc';

export function BuildManager({ onImport }: { onImport: (incoming: Portable) => void }) {
  const { selection, saved, currentId, prices, products, saveAs, saveCurrent, open, rename, duplicate, remove } =
    useBuilder();
  const [message, setMessage] = useState<string>();
  const [link, setLink] = useState<{ url: string; selection: typeof selection }>();
  const input = useRef<HTMLInputElement>(null);

  const current = saved.find((b) => b.id === currentId);
  const modified = current && !sameSelection(current.selection, selection);
  const empty = isEmpty(selection);
  const loading = selectionIds(selection).some((id) => !products[id]);

  const ask = (question: string, initial: string) => window.prompt(question, initial)?.trim();

  const save = () => {
    const name = ask('Nom de la configuration', current ? `${current.name} (2)` : 'Ma configuration');
    if (!name) return;
    saveAs(name);
    setMessage('Configuration enregistrée dans ce navigateur.');
  };

  const portable = () => {
    const result = toPortable(selection, (id) => products[id], prices, current?.name);
    setMessage(result.missing
      ? `${result.missing} composant(s) introuvable(s) dans le catalogue, non repris.`
      : undefined);
    return result.portable.parts.length ? result.portable : undefined;
  };

  const share = async () => {
    const data = portable();
    if (!data) return;
    const url = `${location.origin}${location.pathname}${SHARE_KEY}${encodeShare(data)}`;
    setLink({ url, selection });
    try {
      await navigator.clipboard.writeText(url);
      setMessage('Lien copié. Il ne contient pas vos prix.');
    } catch {
      setMessage('Copiez le lien ci-dessous. Il ne contient pas vos prix.');
    }
  };

  const exportAs = (kind: 'json' | 'csv') => {
    const data = portable();
    if (!data) return;
    const base = `${fileName(current?.name ?? 'mon-pc')}-${today()}`;
    if (kind === 'json') download(`${base}.json`, 'application/json', toFile(data));
    else download(`${base}.csv`, 'text/csv;charset=utf-8', toCsv(data, categoryLabels));
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    const data = file.size <= MAX_FILE_BYTES ? readFile(await file.text()) : undefined;
    setMessage(data ? undefined : `Ce fichier n’est pas une configuration exportée par ${BRAND}.`);
    if (data) onImport(data);
  };

  return (
    <section className={styles.manager} aria-label="Sauvegarde et partage">
      <p className={styles.managerName}>
        {current ? <><strong>{current.name}</strong>{modified && ' — modifications non enregistrées'}</>
          : empty ? 'Aucune configuration en cours'
            : isUnsaved(saved, selection) ? 'Configuration non enregistrée' : 'Configuration enregistrée'}
      </p>
      <div className={styles.managerActions}>
        {modified && <button type="button" onClick={() => { saveCurrent(); setMessage('Modifications enregistrées.'); }}>Mettre à jour</button>}
        <button type="button" onClick={save} disabled={empty || saved.length >= MAX_SAVED}>
          {current ? 'Enregistrer une copie' : 'Enregistrer'}
        </button>
        <button type="button" onClick={() => void share()} disabled={empty || loading}>Partager</button>
        <button type="button" onClick={() => exportAs('json')} disabled={empty || loading}>Fichier</button>
        <button type="button" onClick={() => exportAs('csv')} disabled={empty || loading}>Tableur</button>
        <button type="button" onClick={() => input.current?.click()}>Importer</button>
        <input
          ref={input} type="file" accept="application/json,.json" hidden
          onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = ''; }}
        />
      </div>
      {message && <p className={styles.managerMessage} role="status">{message}</p>}
      {/* A link describes the selection it was made from: hide it once that changes. */}
      {link && sameSelection(link.selection, selection) && (
        <>
          <input
            className={styles.shareLink} readOnly value={link.url} aria-label="Lien de partage"
            onFocus={(e) => e.target.select()}
          />
          {localHosts.includes(location.hostname) && (
            <p className={styles.managerMessage}>
              Ce lien pointe vers votre ordinateur : il ne s’ouvrira pas chez quelqu’un d’autre tant que le site n’est pas en ligne.
            </p>
          )}
        </>
      )}

      {saved.length > 0 && (
        <details className={styles.savedList}>
          <summary>Mes configurations ({saved.length})</summary>
          <ul>
            {saved.map((b) => {
              const sum = total(b.selection, prices);
              return (
                <li key={b.id} data-current={b.id === currentId}>
                  <strong>{b.name}</strong>
                  <small>
                    {formatDay(today(new Date(b.updatedAt)))}
                    {sum.priced > 0 && ` — ${formatEuros(sum.cents)}`}
                    {sum.priced > 0 && sum.unpriced > 0 && ` (${sum.unpriced} sans prix)`}
                  </small>
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isUnsaved(saved, selection)
                          || confirm('La configuration en cours n’est pas enregistrée. La remplacer ?')) {
                          open(b.id);
                          setMessage(undefined);
                        }
                      }}
                    >
                      Ouvrir
                    </button>
                    <button type="button" onClick={() => { const name = ask('Nouveau nom', b.name); if (name) rename(b.id, name); }}>Renommer</button>
                    <button type="button" onClick={() => duplicate(b.id)} disabled={saved.length >= MAX_SAVED}>Dupliquer</button>
                    <button type="button" onClick={() => confirm(`Supprimer « ${b.name} » ?`) && remove(b.id)}>Supprimer</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </section>
  );
}
