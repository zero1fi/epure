'use client';

/** Two or three references of one family, side by side, with what the catalogue knows of each. */
import { useEffect, useRef } from 'react';
import { compare } from '../lib/compare';
import { useCompare } from '../lib/compare-store';
import { categoryLabels } from '../lib/labels';
import { useBuilder } from '../lib/store';
import styles from './compare.module.css';

export function CompareDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { items, remove } = useCompare();
  const add = useBuilder((s) => s.add);
  const rows = compare(items);
  const family = items[0] ? categoryLabels[items[0].category] : '';

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  // With fewer than two references there is nothing left to compare.
  useEffect(() => {
    if (items.length < 2) ref.current?.close();
  }, [items.length]);

  return (
    <dialog ref={ref} className={styles.dialog} onClose={onClose} aria-labelledby="compare-title">
      <header>
        <div>
          <h2 id="compare-title">Comparer : {family.toLowerCase()}</h2>
          <p>Les caractéristiques du catalogue, côte à côte.</p>
        </div>
        <button type="button" onClick={() => ref.current?.close()} aria-label="Fermer la comparaison">✕</button>
      </header>

      <div className={styles.scroll}>
        <table style={{ '--columns': items.length } as React.CSSProperties}>
          <thead>
            <tr>
              <td />
              {items.map((p) => (
                <th key={p.id} scope="col">
                  <span>{p.brand}</span>
                  <strong>{p.name}</strong>
                  <span className={styles.actions}>
                    <button type="button" className={styles.choose} onClick={() => { add(p); ref.current?.close(); }}>Choisir</button>
                    <button type="button" className={styles.drop} onClick={() => remove(p.id)}>Retirer</button>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} data-differs={row.differs}>
                <th scope="row">{row.label}</th>
                {row.cells.map((cell, i) => (
                  <td key={items[i]!.id} data-highest={cell.highest} data-unknown={cell.text === undefined}>
                    {cell.text ?? 'non renseigné'}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row">Référence fabricant</th>
              {items.map((p) => <td key={p.id} data-unknown={!p.mpn}>{p.mpn ?? 'non renseigné'}</td>)}
            </tr>
            <tr>
              <th scope="row">Fiche source</th>
              {items.map((p) => (
                <td key={p.id}>
                  {p.sources[0] ? <a href={p.sources[0].url} target="_blank" rel="noreferrer">{p.sources[0].name}</a> : 'non renseigné'}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <p className={styles.legend}>
        <span className={styles.swatch} aria-hidden="true" /> Les lignes teintées diffèrent d’une référence à l’autre.
        <b>Gras</b> : la valeur la plus haute, sur les chiffres où plus veut dire plus. « Non renseigné » : le
        catalogue ne donne pas la valeur, elle n’est ni supposée ni mise à zéro. Aucune note n’est calculée.
      </p>
    </dialog>
  );
}
