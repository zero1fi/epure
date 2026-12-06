'use client';

/** The end of the journey: what the machine costs and what has been measured for its card. */
import type { Report } from '@pcb/compat';
import { BENCHMARK_SOURCE } from '@pcb/connectors/benchmarks';
import type { Build, Product } from '@pcb/domain';
import { useEffect, useRef, useState } from 'react';
import { categoryLabels, verdictText } from '../lib/labels';
import { formatDay, formatEuros, quantities, total } from '../lib/prices';
import type { GpuResults } from '../lib/server/benchmarks';
import { useBuilder } from '../lib/store';
import { PriceField } from './PriceField';
import styles from './bilan.module.css';

const shops = [
  { name: 'Amazon.fr', url: (q: string) => `https://www.amazon.fr/s?k=${encodeURIComponent(q)}` },
  { name: 'LDLC', url: (q: string) => `https://www.ldlc.com/recherche/${encodeURIComponent(q)}/` },
];

const allParts = (b: Build): Product[] => [
  b.cpu, b.motherboard, ...b.ram, b.gpu, b.cooler, ...b.storage, b.psu, b.case, ...b.fans.map((f) => f.fan),
].filter((p): p is NonNullable<typeof p> => Boolean(p)) as Product[];

export function Bilan({ build, report, onClose }: { build: Build; report: Report; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { selection, prices } = useBuilder();
  const sum = total(selection, prices);
  const counts = quantities(selection);
  const parts = [...new Map(allParts(build).map((p) => [p.id, p])).values()];
  const unverified = report.findings.filter((f) => f.status === 'non_verifie' && f.essential).length;
  const verdict = verdictText(report.verdict, unverified);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog ref={ref} className={styles.bilan} onClose={onClose} aria-labelledby="bilan-title">
      <header>
        <div>
          <h2 id="bilan-title">Votre PC</h2>
          <p data-status={verdict.status}>{verdict.title}</p>
        </div>
        <button type="button" onClick={() => ref.current?.close()} aria-label="Fermer le bilan">✕</button>
      </header>

      {!parts.length ? <p className={styles.note}>Choisissez d’abord des composants.</p> : (
        <>
          <div className={styles.total}>
            <span>{sum.priced > 0 && sum.unpriced > 0 ? 'Total partiel' : 'Prix de la configuration'}</span>
            <strong>{sum.priced > 0 ? formatEuros(sum.cents) : '— €'}</strong>
            <small>
              {sum.priced === 0 ? 'Saisissez le prix que vous trouvez pour chaque pièce : le total se calcule tout seul.'
                : [
                  'D’après vos prix, hors livraison',
                  sum.unpriced > 0 && `${sum.unpriced} article(s) sans prix, non compté(s)`,
                  sum.oldest && `prix le plus ancien : ${formatDay(sum.oldest)}`,
                ].filter(Boolean).join(' — ')}
            </small>
          </div>

          <ul className={styles.parts}>
            {parts.map((p) => (
              <li key={p.id}>
                <div>
                  <span>{categoryLabels[p.category]}{(counts.get(p.id) ?? 1) > 1 && ` × ${counts.get(p.id)}`}</span>
                  <strong>{p.name}</strong>
                  <span className={styles.shops}>
                    Chercher le prix :{' '}
                    {shops.map((s) => <a key={s.name} href={s.url(p.name)} target="_blank" rel="noreferrer">{s.name}</a>)}
                  </span>
                </div>
                <PriceField id={p.id} name={p.name} quantity={counts.get(p.id) ?? 1} />
              </li>
            ))}
          </ul>

          <Performance gpu={build.gpu} cpu={build.cpu?.name} />
        </>
      )}
    </dialog>
  );
}

function Performance({ gpu, cpu }: { gpu: Build['gpu']; cpu: string | undefined }) {
  const [data, setData] = useState<GpuResults>();
  const [failed, setFailed] = useState(false);
  const id = gpu?.id;

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    setData(undefined);
    setFailed(false);
    fetch('/api/benchmarks', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gpu: id }), signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        setData(await r.json());
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [id]);

  return (
    <section className={styles.performance}>
      <h3>Performances en jeu</h3>
      {!gpu ? <p className={styles.note}>Choisissez une carte graphique.</p>
        : failed ? <p className={styles.note}>Les mesures n’ont pas pu être chargées.</p>
          : !data ? <p className={styles.note}>Recherche des mesures…</p>
            : !data.imported ? (
              <p className={styles.note}>
                Les mesures ne sont pas encore importées sur cette installation. Aucune estimation n’est affichée à la place.
              </p>
            ) : !data.results.length ? (
              <p className={styles.note}>
                Aucune mesure disponible pour la {gpu.name}. Aucun chiffre n’est déduit d’une autre carte.
              </p>
            ) : (
              <>
                <div className={styles.scroll}>
                  <table>
                    <thead>
                      <tr><th>Jeu</th><th>Réglages</th><th>FPS moyens</th><th>1 % bas</th><th>Système</th><th>Processeur du test</th></tr>
                    </thead>
                    <tbody>
                      {data.results.map((r) => (
                        <tr key={[r.game, r.resolution, r.preset, r.upscaling, r.cpu, r.os].join('|')}>
                          <td>{r.game}</td>
                          <td>{[r.resolution, r.preset, r.upscaling].filter(Boolean).join(' / ')}</td>
                          <td><strong>{r.avgFps.toLocaleString('fr-FR')}</strong></td>
                          <td>{r.p1Low?.toLocaleString('fr-FR') ?? '—'}</td>
                          <td>{r.os}</td>
                          <td>{r.cpu}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className={styles.note}>
                  Mesures faites avec la même puce graphique, pas forcément le même modèle de carte, et avec le processeur
                  indiqué{cpu ? ` (vous avez choisi : ${cpu})` : ''}. Vos résultats peuvent différer.
                </p>
              </>
            )}
      <p className={styles.credit}>
        Mesures : <a href={BENCHMARK_SOURCE.url} target="_blank" rel="noreferrer">{BENCHMARK_SOURCE.name}</a>,{' '}
        <a href={BENCHMARK_SOURCE.licenseUrl} target="_blank" rel="noreferrer">{BENCHMARK_SOURCE.license}</a>. Source tierce, non
        vérifiée par ce site.
      </p>
    </section>
  );
}
