import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { build404Html } from "./src/spa404";
import { SHEETS } from "./src/data";
import { publicRoutes, robotsTxt, sitemapXml } from "./src/seo";

// The site lives at /<repo>/ on GitHub Pages and at / in development. The deploy workflow sets VITE_BASE.
const base = (process.env.VITE_BASE || "/").replace(/\/?$/, "/");

// Link previews and sitemaps need absolute addresses. The deploy workflow sets SITE_URL.
const siteUrl = (process.env.SITE_URL || (base === "/" ? "http://127.0.0.1:5173/" : `https://ananya-in-tech.github.io${base}`)).replace(/\/?$/, "/");

/** GitHub Pages has no server-side routing, so unknown paths get this 404.html, which hands them back to the app. */
function spaFallback(): Plugin {
  const keep = base.split("/").filter(Boolean).length;
  return {
    name: "spa-404",
    apply: "build",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "404.html", source: build404Html(keep) });
    },
  };
}

/** Fills %SITE_URL% in index.html and writes sitemap.xml and robots.txt. */
function seo(): Plugin {
  return {
    name: "seo",
    // "pre": before Vite reads the URLs in index.html, which would choke on the placeholder.
    transformIndexHtml: { order: "pre", handler: (html) => html.replace(/%SITE_URL%/g, siteUrl) },
    generateBundle() {
      if (this.meta.watchMode) return;
      const routes = publicRoutes(SHEETS.map((s) => s.id));
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemapXml(siteUrl, routes, new Date().toISOString().slice(0, 10)) });
      this.emitFile({ type: "asset", fileName: "robots.txt", source: robotsTxt(siteUrl) });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    spaFallback(),
    seo(),
    // src/sw.ts is ours; this adds the list of files to keep for offline use. public/site.webmanifest stays the manifest.
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      injectRegister: false,
      manifest: false,
      injectManifest: {
        globPatterns: ["**/*.{js,css,html,woff2,png,ico,webmanifest}"],
        globIgnores: ["og-image.png", "404.html"],
        // Diagrams are the largest part of the app, and they have to work offline too.
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
    }),
  ],
  base,
  // Spotify sign-in only accepts loopback IPs, not "localhost", so serve on 127.0.0.1.
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
});
