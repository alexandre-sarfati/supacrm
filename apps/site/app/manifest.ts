import type { MetadataRoute } from "next";
import { HOME } from "@/lib/pages";
import { PRODUCT_NAME } from "@/lib/site";

// The web manifest: the site's name, colours and marks, for a browser that pins or installs it.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${PRODUCT_NAME}: the CRM that fills itself`,
    short_name: PRODUCT_NAME,
    description: HOME.description,
    start_url: "/",
    scope: "/",
    display: "minimal-ui",
    lang: "en",
    background_color: "#fbfaf7",
    theme_color: "#fbfaf7",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
