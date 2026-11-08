import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import { finishSpotifyRedirect } from "./spotify/account";
import { installLinkNavigation, restoreDeepLink } from "./router";
import { startPwa } from "./pwa";
import { installExternalLinks } from "./platform";

// A direct visit to /dashboard on GitHub Pages arrives as /?/dashboard; put the real address back first.
restoreDeepLink();
installLinkNavigation();
startPwa();
installExternalLinks();

// If Spotify just redirected back here, finish connecting before the app reads the URL.
finishSpotifyRedirect().then((error) => {
  if (error) sessionStorage.setItem("cupcake:spotify-error", error);
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
});
