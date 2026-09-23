import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Scheduliz",
    short_name: "Scheduliz",
    description:
      "AI-powered social media scheduling, content planning, and analytics.",
    start_url: "/",
    display: "standalone",
    background_color: "#0f0a1e",
    theme_color: "#0f0a1e",
    icons: [
      {
        src: "/web-app-manifest-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/web-app-manifest-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
