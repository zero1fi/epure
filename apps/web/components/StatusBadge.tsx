import type { Status } from '@pcb/compat';
import { statusLabels } from '../lib/labels';
import styles from './configurator.module.css';

/** Status is always given by a symbol and a text, never by colour alone. */
export function StatusBadge({ status, label }: { status: Status; label?: string }) {
  return (
    <span className={styles.badge} data-status={status}>
      <span aria-hidden="true" className={styles.mark}>{statusLabels[status].mark}</span>
      {label ?? statusLabels[status].label}
    </span>
  );
}
