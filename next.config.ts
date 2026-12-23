import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Plain HTML/CSS/JS in ./out: runs on Vercel, or any web server.
  output: "export",
  // Same URLs as the old WordPress site: /about/, /services/, /contact/
  trailingSlash: true,
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  images: {
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    deviceSizes: [480, 800, 1200, 1600],
    imageSizes: [],
  },
};

export default nextConfig;
