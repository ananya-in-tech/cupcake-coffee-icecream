import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import { finishSpotifyRedirect } from "./spotify/account";

// If Spotify just redirected back here, finish connecting before the app reads the URL.
finishSpotifyRedirect().then((error) => {
  if (error) sessionStorage.setItem("cupcake:spotify-error", error);
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
});
