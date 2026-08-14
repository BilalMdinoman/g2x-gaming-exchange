import type { MetadataRoute } from "next";

// PWA manifest — controls how G2X looks when installed to a phone/desktop home screen.
// `short_name` is the label shown under the app icon: we keep it to just "G2X".
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "G2X — The Gaming Exchange",
    short_name: "G2X",
    description:
      "Buy, sell and trade gaming accounts with verified sellers, protected payments and dispute support.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0B1220",
    theme_color: "#0B1220",
    orientation: "portrait",
    icons: [
      {
        src: "/brand/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
