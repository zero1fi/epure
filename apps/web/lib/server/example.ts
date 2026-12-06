/**
 * The machine shown on the home page: real catalogue references, run through the real
 * compatibility engine. Nothing on that page about it is written by hand.
 */
import { checkBuild, rules } from '@pcb/compat';
import { emptyBuild, type Category, type Product } from '@pcb/domain';
import { layoutBuild, type SceneLayout } from '@pcb/scene';
import { categoryLabels, verdictText } from '../labels';
import { getCatalogue } from './catalogue';

const refs = [
  '4dcfffec-423b-4052-8aca-db6c0f84bb43', // Ryzen 7 7800X3D
  '835f4a47-295d-4ad3-b15a-6fb8ea53de1f', // Asus TUF B650-PLUS WIFI
  '2fb6caf5-4060-48a2-869d-49e68b9f4e9e', // DeepCool AK620
  '01aa1aa3-c1c7-4d4f-9872-ce0c94739ca8', // Corsair Vengeance 32 Go
  'b81b5813-7344-4945-b08f-ab043b683feb', // RTX 4070 SUPER Founders Edition
  '96a56703-3f5b-4115-b3f9-b72525fb9c9a', // Samsung 990 Pro 1 To
  '94cdec36-43a8-43c8-9e58-c9b17d4f5f04', // Corsair RM850x
  '27e9107f-8ab1-4e5b-8c2f-43cb540c1b2a', // Corsair 4000D Airflow
];

export interface Example {
  references: number;
  /** Catalogue references per family. */
  categories: Partial<Record<Category, number>>;
  rules: number;
  layout: SceneLayout;
  parts: { category: string; name: string }[];
  verdict: ReturnType<typeof verdictText>;
  counts: { clear: number; attention: number; incompatible: number; unverified: number };
}

/** `undefined` when the catalogue has not been imported: the page then shows no figure. Run by the data export. */
export async function computeExample(): Promise<Example | undefined> {
  try {
    const { products, byRef } = await getCatalogue();
    const chosen = refs.flatMap((ref) => byRef(ref) ?? []);
    const build = emptyBuild();
    for (const product of chosen) add(build, product);
    const report = checkBuild(build);
    const count = (status: string) => report.findings.filter((f) => f.status === status).length;
    const unverified = report.findings.filter((f) => f.status === 'non_verifie' && f.essential).length;
    return {
      references: products.length,
      categories: products.reduce<Example['categories']>((all, p) => {
        all[p.category as Category] = (all[p.category as Category] ?? 0) + 1;
        return all;
      }, {}),
      rules: rules.length,
      layout: layoutBuild(build),
      parts: chosen.map((p) => ({ category: categoryLabels[p.category as Category], name: p.name })),
      verdict: verdictText(report.verdict, unverified),
      counts: {
        clear: count('compatible'),
        attention: count('attention'),
        incompatible: count('incompatible'),
        unverified: count('non_verifie'),
      },
    };
  } catch (error) {
    console.error('Exemple de la page d’accueil indisponible :', error);
    return undefined;
  }
}

function add(build: ReturnType<typeof emptyBuild>, product: Product) {
  if (product.category === 'ram') build.ram.push(product as Product<'ram'>);
  else if (product.category === 'storage') build.storage.push(product as Product<'storage'>);
  else if (product.category !== 'fan') Object.assign(build, { [product.category]: product });
}
