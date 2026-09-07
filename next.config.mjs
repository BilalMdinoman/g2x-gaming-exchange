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
  // /compete was renamed to /arena (the G2X Arena). Keep old links + SEO alive.
  async redirects() {
    return [
      { source: "/compete", destination: "/arena", permanent: true },
      { source: "/compete/:path*", destination: "/arena/:path*", permanent: true },
    ];
  },
};

export default nextConfig;
