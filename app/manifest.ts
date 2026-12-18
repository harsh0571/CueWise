import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CueWise — AI Relationship Clarity",
    short_name: "CueWise",
    description:
      "Separate facts from assumptions, spot recurring behavioral patterns, and make grounded love-life decisions.",
    start_url: "/app",
    display: "standalone",
    background_color: "#FFFBFB",
    theme_color: "#E11D48",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
