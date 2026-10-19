import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative base so the build works from any GitHub Pages sub-path.
export default defineConfig({
  plugins: [react()],
  base: "./",
  // Spotify sign-in only accepts loopback IPs, not "localhost", so serve on 127.0.0.1.
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
});
