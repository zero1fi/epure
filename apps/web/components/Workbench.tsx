'use client';

/** Measured clearances of the build, drawn from catalogue figures only. */
import type { Build } from '@pcb/domain';
import { describeCooling, estimatePower } from '@pcb/power';
import styles from './configurator.module.css';

interface Gauge {
  label: string;
  value: number | undefined;
  max: number | undefined;
  unit: string;
  /** What is needed before this gauge means anything. */
  needs: string;
  ready: boolean;
}

function gauges(build: Build): Gauge[] {
  const { case: pcCase, gpu, cooler, psu, motherboard } = build;
  const power = estimatePower(build);
  const air = cooler?.spec.type !== 'aio';
  return [
    {
      label: 'Longueur de la carte graphique', unit: 'mm', needs: 'une carte graphique et un boîtier',
      ready: Boolean(gpu && pcCase), value: gpu?.spec.lengthMm, max: pcCase?.spec.maxGpuLengthMm,
    },
    {
      label: 'Hauteur du ventirad', unit: 'mm', needs: 'un ventirad et un boîtier',
      ready: Boolean(cooler && air && pcCase), value: cooler?.spec.heightMm, max: pcCase?.spec.maxCpuCoolerHeightMm,
    },
    {
      label: 'Longueur de l’alimentation', unit: 'mm', needs: 'une alimentation et un boîtier',
      ready: Boolean(psu && pcCase), value: psu?.spec.lengthMm, max: pcCase?.spec.maxPsuLengthMm,
    },
    {
      label: power.missing.length ? 'Consommation (minimum connu)' : 'Consommation estimée', unit: 'W',
      needs: 'une alimentation et un processeur ou une carte graphique',
      ready: Boolean(psu && (build.cpu || gpu)), value: power.totalW, max: psu?.spec.wattageW,
    },
    {
      label: 'Barrettes de mémoire', unit: '', needs: 'une carte mère et de la mémoire',
      ready: Boolean(motherboard && build.ram.length),
      value: build.ram.every((k) => k.spec.modules) ? build.ram.reduce((n, k) => n + k.spec.modules!, 0) : undefined,
      max: motherboard?.spec.memorySlots,
    },
  ];
}

const zoneLabels = { front: 'avant', top: 'haut', rear: 'arrière', bottom: 'bas', side: 'côté' } as const;

export function Workbench({ build }: { build: Build }) {
  const power = estimatePower(build);
  const cooling = describeCooling(build);
  const hasCooling = cooling.sources.length > 0 || cooling.cooler.length > 0 || cooling.missing.length > 0;
  return (
    <div className={styles.workbench}>
      <header>
        <h2>{build.case ? build.case.name : 'Votre machine'}</h2>
        <p>Les cotes connues de votre configuration.</p>
      </header>

      <ul className={styles.gauges}>
        {gauges(build).map((g) => {
          const known = g.ready && g.value !== undefined && g.max !== undefined;
          const over = known && g.value! > g.max!;
          return (
            <li key={g.label} data-state={!g.ready ? 'idle' : !known ? 'unknown' : over ? 'over' : 'ok'}>
              <div className={styles.gaugeHead}>
                <span>{g.label}</span>
                <strong>
                  {!g.ready ? '—' : (
                    <>
                      {g.value ?? '?'} <em>/ {g.max ?? '?'} {g.unit}</em>
                    </>
                  )}
                </strong>
              </div>
              <div className={styles.track} aria-hidden="true">
                {known && <div style={{ width: `${Math.min(100, (g.value! / g.max!) * 100)}%` }} />}
              </div>
              <p>
                {!g.ready ? `Choisissez ${g.needs}.`
                  : !known ? 'Donnée absente du catalogue : non vérifié.'
                    : over ? `Dépassement de ${g.value! - g.max!} ${g.unit}`
                      : `Marge de ${Math.round((g.max! - g.value!) * 10) / 10} ${g.unit}`}
              </p>
            </li>
          );
        })}
      </ul>

      {hasCooling && (
        <section className={styles.heat} aria-label="Chaleur et refroidissement">
          <h3>Chaleur et refroidissement</h3>
          {cooling.sources.length > 0 && (
            <p>
              <strong>{cooling.heatW} W{cooling.missing.some((m) => !m.startsWith('puissance de refroidissement') && m !== 'refroidisseur du processeur') ? ' au minimum' : ''}</strong>{' '}
              de chaleur à évacuer au maximum, d’après la puissance documentée{' '}
              {cooling.sources.map((l) => `${l.label.startsWith('Processeur') ? 'du processeur' : 'de la carte graphique'} (${l.watts} W)`).join(' et ')}.
            </p>
          )}
          {(cooling.cooler.length > 0 || cooling.fans.length > 0) && (
            <ul>
              {cooling.cooler.length > 0 && <li>Processeur : {cooling.cooler.join(', ')}.</li>}
              {cooling.fans.length > 0 && (
                <li>Ventilateurs du boîtier : {cooling.fans.map((f) => `${f.count} ${zoneLabels[f.zone]}`).join(', ')}.</li>
              )}
            </ul>
          )}
          <p className={styles.heatNote}>
            Aucune température n’est affichée : le catalogue ne donne ni puissance de refroidissement ni mesure
            thermique, un chiffre en °C serait inventé.
            {cooling.missing.length > 0 && <> Non renseigné : {cooling.missing.join(', ')}.</>}
          </p>
        </section>
      )}

      {power.lines.length > 0 && (
        <details className={styles.assumptions}>
          <summary>Détail de la consommation (estimation indicative)</summary>
          <table>
            <tbody>
              {power.lines.map((line, i) => (
                <tr key={i}>
                  <td>{line.label}</td>
                  <td>{line.watts} W</td>
                  <td>{line.basis === 'documented' ? 'donnée du catalogue' : 'forfait supposé'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {power.missing.length > 0 && <p>Non compté, faute de donnée : {power.missing.join(', ')}.</p>}
        </details>
      )}
    </div>
  );
}
