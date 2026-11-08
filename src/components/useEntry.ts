import { navigate } from "../router";
import { useToast } from "./ui";
import { firebaseConfigured } from "../sync/firebase";
import { useSync } from "../sync/SyncProvider";
import { restoreBackup } from "../store/backup";
import { useStore } from "../store/store";

/**
 * The ways into the tracker from the landing page and the footer: start, sign in with Google, or restore a backup.
 * Both places share this so they always behave the same.
 */
export function useEntry() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const sync = useSync();
  const returning = state.settings.onboarded || !!sync.user;

  const start = () => {
    if (!returning) dispatch({ type: "settings", patch: { onboarded: true } });
    navigate("dashboard");
  };

  const signInLabel = firebaseConfigured && !sync.user ? "Sign in" : returning ? "Open tracker" : "Start";
  const signInOrStart = async () => {
    if (firebaseConfigured && !sync.user) {
      if (await sync.signIn()) start();
    } else start();
  };

  const restore = async (file: File) => {
    try {
      const data = await restoreBackup(JSON.parse(await file.text()));
      dispatch({ type: "replace", state: { ...data, settings: { ...data.settings, onboarded: true } } });
      toast("Backup restored");
      navigate("dashboard");
    } catch {
      toast("That file isn't a Cupcake Coffee Icecream backup");
    }
  };

  return { returning, start, signInLabel, signInOrStart, restore, sync };
}
