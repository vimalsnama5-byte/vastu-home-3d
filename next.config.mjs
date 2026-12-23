/** @type {import('next').NextConfig} */
// BASE_PATH is set by the GitHub Pages workflow (e.g. /vastu-home-3d); empty for local dev.
const basePath = process.env.BASE_PATH || '';

const nextConfig = {
  reactStrictMode: false,
  transpilePackages: ['three'],
  output: 'export',
  basePath,
  assetPrefix: basePath || undefined,
  images: { unoptimized: true },
  trailingSlash: true,
};

export default nextConfig;
