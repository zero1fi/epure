import { BRAND } from '../../lib/brand';
import type { Metadata } from 'next';
import { Configurator } from '../../components/Configurator';

export const metadata: Metadata = { title: `Mon PC — ${BRAND}` };

export default function Page() {
  return <Configurator />;
}
