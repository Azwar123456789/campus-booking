import type { NextConfig } from 'next';

// The portal calls the API on its own origin (/api/...), so the browser needs no CORS and the token
// never goes to another host. In production Caddy sends /api/* straight to the API container
// (infra/Caddyfile); in development this rewrite does the same (ADR-035).
const apiUrl = process.env.API_URL ?? 'http://localhost:3000';

const nextConfig: NextConfig = {
  output: 'standalone',
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
};

export default nextConfig;
