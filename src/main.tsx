import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import { finishSpotifyRedirect } from "./spotify/account";
import { installLinkNavigation, restoreDeepLink } from "./router";

// A direct visit to /dashboard on GitHub Pages arrives as /?/dashboard; put the real address back first.
restoreDeepLink();
installLinkNavigation();

// If Spotify just redirected back here, finish connecting before the app reads the URL.
finishSpotifyRedirect().then((error) => {
  if (error) sessionStorage.setItem("cupcake:spotify-error", error);
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
});
