import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { build404Html } from "./src/spa404";

// The site lives at /<repo>/ on GitHub Pages and at / in development. The deploy workflow sets VITE_BASE.
const base = (process.env.VITE_BASE || "/").replace(/\/?$/, "/");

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

export default defineConfig({
  plugins: [react(), spaFallback()],
  base,
  // Spotify sign-in only accepts loopback IPs, not "localhost", so serve on 127.0.0.1.
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
});
