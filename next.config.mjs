/** @type {import('next').NextConfig} */
const privateFiles = [
  './.env*',
  './.local-db/**/*',
  './sample-netlify/**/*',
  './supabase/.temp/**/*',
  './.pnpm-store/**/*',
];
const config = {
  allowedDevOrigins: ['127.0.0.1'],
  devIndicators: false,
  serverExternalPackages: ['pg', '@electric-sql/pglite'],
  outputFileTracingExcludes: { '/*': privateFiles, 'next-server': privateFiles },
  experimental: { cpus: 2 }
};
export default config;
