import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  reactStrictMode: true,
  basePath: process.env.NODE_ENV === 'production' ? '/next-formation-ez' : undefined,
};

export default nextConfig;
