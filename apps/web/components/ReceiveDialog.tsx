'use client';

/** Shows a received configuration (link or file) and opens it only on request. */
import type { Product } from '@pcb/domain';
import { useEffect, useRef, useState } from 'react';
import { fromPortable, type Portable, type Restored } from '../lib/portable';
import { useBuilder } from '../lib/store';
import styles from './configurator.module.css';

/** `incoming` is 'invalid' for an unreadable link. */
export function ReceiveDialog({ incoming, onClose }: { incoming: Portable | 'invalid'; onClose: () => void }) {
  const receive = useBuilder((s) => s.receive);
  const dialog = useRef<HTMLDialogElement>(null);
  const [restored, setRestored] = useState<Restored>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  useEffect(() => {
    setRestored(undefined);
    setError(undefined);
    if (incoming === 'invalid') return setError('Ce lien de partage est illisible ou incomplet.');
    const controller = new AbortController();
    void fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refs: incoming.parts.map((p) => p.ref) }),
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        const found = new Map((body.products as Product[]).map((p) => [p.ref, p]));
        setRestored(fromPortable(incoming, (ref) => found.get(ref)));
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Catalogue indisponible, réessayez en rechargeant la page.');
      });
    return () => controller.abort();
  }, [incoming]);

  const name = incoming !== 'invalid' ? incoming.name : undefined;

  return (
    <dialog ref={dialog} className={styles.dialog} onClose={onClose} aria-labelledby="receive-title">
      <h2 id="receive-title">{name ? `Configuration « ${name} »` : 'Configuration reçue'}</h2>
      {error ? <p>{error}</p> : !restored ? <p>Lecture du catalogue…</p> : (
        <>
          <ul>{restored.products.map((p) => <li key={p.id}>{p.name}</li>)}</ul>
          {restored.missing > 0 && <p>{restored.missing} composant(s) absent(s) de ce catalogue, non repris.</p>}
          <p>Votre configuration en cours sera d’abord enregistrée si elle ne l’est pas.</p>
        </>
      )}
      <div>
        <button type="button" onClick={() => dialog.current?.close()}>Ignorer</button>
        <button
          type="button" disabled={!restored?.products.length}
          onClick={() => { receive(restored!); dialog.current?.close(); }}
        >
          Ouvrir
        </button>
      </div>
    </dialog>
  );
}
