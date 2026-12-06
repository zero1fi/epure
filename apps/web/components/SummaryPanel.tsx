'use client';

import type { Report, Status } from '@pcb/compat';
import type { Build, Category, MountZone, Product } from '@pcb/domain';
import { categoryLabels, categoryOrder, summarize, uncheckedTopics, verdictText, zoneLabels } from '../lib/labels';
import type { Portable } from '../lib/portable';
import { formatDay, formatEuros, quantities, total } from '../lib/prices';
import { useBuilder } from '../lib/store';
import { BuildManager } from './BuildManager';
import { PriceField } from './PriceField';
import { StatusBadge } from './StatusBadge';
import styles from './configurator.module.css';

const zones = Object.keys(zoneLabels) as MountZone[];

const findingGroups: { status: Status; title: string }[] = [
  { status: 'incompatible', title: 'Incompatibilités' },
  { status: 'attention', title: 'Points d’attention' },
  { status: 'non_verifie', title: 'Non vérifié' },
  { status: 'compatible', title: 'Vérifié sans conflit' },
];

interface Props {
  build: Build;
  report: Report;
  onPick: (category: Category) => void;
  onImport: (incoming: Portable) => void;
  onReport: () => void;
}

export function SummaryPanel({ build, report, onPick, onImport, onReport }: Props) {
  const { removeSingle, removeAt, removeFan, setFan, setRadiatorZone, selection, reset, prices } = useBuilder();
  const sum = total(selection, prices);
  const counts = quantities(selection);
  const unverified = report.findings.filter((f) => f.status === 'non_verifie' && f.essential).length;
  const verdict = verdictText(report.verdict, unverified);
  const empty = report.missingParts.length > 0 && !report.findings.length;

  const entries = (category: Category): { product: Product; remove: () => void }[] => {
    if (category === 'ram' || category === 'storage') {
      return build[category].map((product, i) => ({ product, remove: () => removeAt(category, i) }));
    }
    if (category === 'fan') return build.fans.map(({ fan }) => ({ product: fan, remove: () => removeFan(fan.id) }));
    const product = build[category];
    return product ? [{ product, remove: () => removeSingle(category) }] : [];
  };

  return (
    <>
      <section className={styles.verdict} data-status={empty ? 'idle' : verdict.status} aria-live="polite">
        <h2>{empty ? 'Commencez par choisir un composant' : verdict.title}</h2>
        {report.missingParts.length > 0 && !empty && (
          <p>Il manque : {report.missingParts.map((c) => categoryLabels[c].toLowerCase()).join(', ')}.</p>
        )}
      </section>

      <BuildManager onImport={onImport} />

      <ul className={styles.parts}>
        {categoryOrder.map((category) => {
          const list = entries(category);
          return (
            <li key={category}>
              <button type="button" className={styles.slot} onClick={() => onPick(category)}>
                <span>{categoryLabels[category]}</span>
                {!list.length && <em>Ajouter</em>}
              </button>
              {list.map(({ product, remove }, i) => {
                const fan = category === 'fan' ? selection.fans.find((f) => f.id === product.id) : undefined;
                return (
                  <div key={`${product.id}-${i}`} className={styles.part}>
                    <div>
                      <p>{product.name}</p>
                      <small>{summarize(product)}</small>
                    </div>
                    <button type="button" onClick={remove} aria-label={`Retirer ${product.name}`}>✕</button>
                    {/* The same kit twice shares one unit price: show the field once. */}
                    {list.findIndex((e) => e.product.id === product.id) === i && (
                      <PriceField id={product.id} name={product.name} quantity={counts.get(product.id) ?? 1} />
                    )}
                    {fan && (
                      <div className={styles.placement}>
                        <select value={fan.zone} aria-label="Emplacement" onChange={(e) => setFan(fan.id, { zone: e.target.value as MountZone })}>
                          {zones.map((z) => <option key={z} value={z}>{zoneLabels[z]}</option>)}
                        </select>
                        <select value={fan.quantity} aria-label="Quantité" onChange={(e) => setFan(fan.id, { quantity: Number(e.target.value) })}>
                          {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>× {n}</option>)}
                        </select>
                      </div>
                    )}
                    {category === 'cooler' && build.cooler?.spec.type === 'aio' && (
                      <div className={styles.placement}>
                        <label>
                          Radiateur
                          <select value={selection.radiatorZone ?? ''} onChange={(e) => setRadiatorZone((e.target.value || undefined) as MountZone | undefined)}>
                            <option value="">Emplacement libre</option>
                            {zones.map((z) => <option key={z} value={z}>{zoneLabels[z]}</option>)}
                          </select>
                        </label>
                      </div>
                    )}
                  </div>
                );
              })}
            </li>
          );
        })}
      </ul>

      <section className={styles.total}>
        <span>{sum.priced > 0 && sum.unpriced > 0 ? 'Total partiel' : 'Total'}</span>
        <strong>{sum.priced > 0 ? formatEuros(sum.cents) : 'Non disponible'}</strong>
        <small>
          {sum.priced > 0
            ? [
              'D’après vos prix, hors livraison',
              sum.unpriced > 0 && `${sum.unpriced} article(s) sans prix, non compté(s)`,
              sum.oldest && `prix le plus ancien : ${formatDay(sum.oldest)}`,
            ].filter(Boolean).join(' — ')
            : 'Aucune source de prix n’est branchée : saisissez les vôtres sous chaque composant.'}
        </small>
      </section>

      <button type="button" className={styles.openReport} onClick={onReport}>Voir le bilan : prix et performances</button>

      {findingGroups.map(({ status, title }) => {
        const list = report.findings.filter((f) => f.status === status);
        if (!list.length) return null;
        return (
          <details key={status} className={styles.findings} open={status === 'incompatible' || status === 'attention'}>
            <summary><StatusBadge status={status} label={`${title} (${list.length})`} /></summary>
            <ul>
              {list.map((f, i) => (
                <li key={i}>
                  {f.message}
                  {f.missing && <small>Donnée manquante : {f.missing.join(', ')}.</small>}
                </li>
              ))}
            </ul>
          </details>
        );
      })}

      <details className={styles.findings}>
        <summary>Ce qui n’est pas contrôlé</summary>
        <ul>{uncheckedTopics.map((t) => <li key={t}>{t}</li>)}</ul>
      </details>

      <button type="button" className={styles.reset} onClick={() => confirm('Vider la configuration en cours ? Les configurations enregistrées sont conservées.') && reset()}>
        Nouvelle configuration
      </button>
    </>
  );
}
