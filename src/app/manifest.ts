import type { MetadataRoute } from "next";
import { APP } from "@/config/app";

/** Manifeste d'application : nom, couleurs et icônes quand on l'ajoute à l'écran d'accueil. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP.name,
    short_name: APP.name,
    description: APP.description,
    lang: APP.locale,
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f9f8f5",
    theme_color: "#5b52d6",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
