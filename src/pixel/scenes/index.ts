import { canyon } from "./canyon";
import { koi } from "./koi";
import { temple } from "./temple";
import { village } from "./village";
import type { Scene, SceneKind } from "./common";

export type { Scene, SceneKind };

/** The four seasons: spring canyon, summer sky temple, autumn koi pond, winter village. */
export type SceneName = "canyon" | "temple" | "koi" | "village";

export function buildScene(name: SceneName, W: number, H: number, kind: SceneKind): Scene {
  const build = { canyon, temple, koi, village }[name] ?? canyon;
  return build(W, H, kind);
}
