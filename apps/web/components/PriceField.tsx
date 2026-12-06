'use client';

/** Unit price typed by the user. Committed on Enter or when leaving the field. */
import { useEffect, useState } from 'react';
import { formatDay, formatEuros, parsePrice } from '../lib/prices';
import { useBuilder } from '../lib/store';
import styles from './configurator.module.css';

const editable = (cents: number | undefined) => (cents === undefined ? '' : (cents / 100).toFixed(2).replace('.', ','));

export function PriceField({ id, name, quantity }: { id: string; name: string; quantity: number }) {
  const price = useBuilder((s) => s.prices[id]);
  const setPrice = useBuilder((s) => s.setPrice);
  const [text, setText] = useState(editable(price?.cents));
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setText(editable(price?.cents));
    setInvalid(false);
  }, [price?.cents]);

  const commit = () => {
    if (text === editable(price?.cents)) return setInvalid(false);
    const cents = parsePrice(text);
    if (text.trim() && cents === undefined) return setInvalid(true);
    setInvalid(false);
    setPrice(id, cents);
    setText(editable(cents));
  };

  return (
    <div className={styles.price}>
      <input
        inputMode="decimal" value={text} placeholder="Votre prix" aria-label={`Prix unitaire de ${name}, en euros`}
        aria-invalid={invalid} onChange={(e) => setText(e.target.value)} onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') commit(); }}
      />
      <span aria-hidden="true">€</span>
      <small>
        {invalid ? 'Montant illisible (exemple : 129,90)'
          : !price ? 'Prix non disponible'
            : [
              quantity > 1 && `× ${quantity} = ${formatEuros(price.cents * quantity)}`,
              `${price.origin === 'user' ? 'saisi par vous' : 'repris d’un fichier'} le ${formatDay(price.date)}`,
            ].filter(Boolean).join(' — ')}
      </small>
    </div>
  );
}
