import { Landing } from '../components/landing/Landing';
import { exampleBuild } from '../lib/server/example';

// The figures and the example come from the local catalogue, which does not exist at build time.
export const dynamic = 'force-dynamic';

export default async function Page() {
  return <Landing example={await exampleBuild()} />;
}
