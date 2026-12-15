import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    formats: ["image/avif", "image/webp"],
    // Next 16 exige a lista explícita de qualidades aceitas pelo otimizador.
    qualities: [75, 85, 90],
  },
};

export default nextConfig;
