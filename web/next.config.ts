import type { NextConfig } from 'next';

const basePath = process.env.PAGES_BASE_PATH ?? ''; // '/SkyPrompt' on GitHub Pages

const config: NextConfig = {
  output: 'export', // plain files, because GitHub Pages has no server
  trailingSlash: true,
  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath, NEXT_PUBLIC_MODEL: process.env.PAGES_MODEL ?? '' }, // where the small model is, if it is public
  images: { unoptimized: true },
  reactStrictMode: false, // it would start the 3D scene twice during development
  agentRules: false, // or `npm run dev` would write a file into this folder
  experimental: { agentUpgrade: false },
};
export default config;
