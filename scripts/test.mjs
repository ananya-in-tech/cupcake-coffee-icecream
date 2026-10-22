// Runs the tests in tests/ with Node's built-in test runner. They are TypeScript, so each file is bundled first
// with esbuild (already installed as part of Vite), which also resolves the extensionless imports under src/.
import { build } from "esbuild";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const files = readdirSync("tests").filter((f) => f.endsWith(".test.ts"));
if (!files.length) {
  console.error("No tests found in tests/");
  process.exit(1);
}
const out = mkdtempSync(join(tmpdir(), "cci-tests-"));
try {
  await build({
    entryPoints: files.map((f) => join("tests", f)),
    outdir: out,
    bundle: true,
    format: "esm",
    platform: "node",
    outExtension: { ".js": ".mjs" },
    logLevel: "warning",
  });
  const run = spawnSync(process.execPath, ["--test", ...files.map((f) => join(out, f.replace(/\.ts$/, ".mjs")))], { stdio: "inherit" });
  process.exitCode = run.status ?? 1;
} finally {
  rmSync(out, { recursive: true, force: true });
}
