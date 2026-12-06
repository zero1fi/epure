import { Landing } from '../components/landing/Landing';
import { readExample } from '../lib/example-data';

// The figures and the example come from the static export of the catalogue (`npm run data:export`).
export default function Page() {
  return <Landing example={readExample()} />;
}
