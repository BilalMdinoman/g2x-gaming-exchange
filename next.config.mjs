/** @type {import('next').NextConfig} */
const nextConfig = {
  // Pin the workspace root to this folder (a stray parent lockfile confused Next)
  turbopack: {
    root: import.meta.dirname,
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "**.supabase.co" },
    ],
  },
};

export default nextConfig;
