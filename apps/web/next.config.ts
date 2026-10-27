import { varlockNextConfigPlugin } from '@varlock/nextjs-integration/plugin';
import type { NextConfig } from 'next';

const withVarlock = varlockNextConfigPlugin();

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default withVarlock(nextConfig);
