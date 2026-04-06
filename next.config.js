/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: '15mb',
    },
    serverComponentsExternalPackages: ['@libsql/client', '@libsql/client/web', 'bcryptjs'],
  },
};

module.exports = nextConfig;
