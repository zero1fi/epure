import path from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  // Do not generate AGENTS.md files in the project.
  agentRules: false,
  experimental: { agentUpgrade: false },
  transpilePackages: ['@pcb/compat', '@pcb/connectors', '@pcb/db', '@pcb/domain', '@pcb/power', '@pcb/scene'],
  serverExternalPackages: ['@electric-sql/pglite'],
  turbopack: { root: path.resolve(process.cwd(), '../..') },
};

export default config;
