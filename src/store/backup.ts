import { today } from "./dates";
import type { State } from "./types";

/** Downloads the whole state as a JSON file you can restore later. */
export function downloadBackup(state: State) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = `cupcake-coffee-icecream-${today()}.json`;
  a.click();
  URL.revokeObjectURL(href);
}
