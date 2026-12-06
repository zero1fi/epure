import path from 'node:path';
import type { NextConfig } from 'next';

// The site is hosted as static files (GitHub Pages): the catalogue is exported to `public/data`
// and read by the browser. Under a project page the site lives below `/<repository>`.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

const config: NextConfig = {
  // Do not generate AGENTS.md files in the project.
  agentRules: false,
  experimental: { agentUpgrade: false },
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  ...(basePath ? { basePath } : {}),
  transpilePackages: ['@pcb/compat', '@pcb/connectors', '@pcb/db', '@pcb/domain', '@pcb/power', '@pcb/scene'],
  turbopack: { root: path.resolve(process.cwd(), '../..') },
};

export default config;
