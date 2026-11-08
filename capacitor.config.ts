import type { CapacitorConfig } from "@capacitor/cli";

// The Android app wraps the same build as the website (`dist/`, built with base "/").
const config: CapacitorConfig = {
  appId: "app.cci.prep",
  appName: "Cupcake Coffee Icecream",
  webDir: "dist",
  android: { allowMixedContent: false },
  plugins: {
    LocalNotifications: { iconColor: "#ff9f6e" },
  },
};

export default config;
