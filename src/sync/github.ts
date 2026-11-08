import { allNotesNow } from "../notes/store";
import { buildBackup, notesAsFiles } from "../store/backup";
import type { State } from "../store/types";

/** The token stays in this browser only: it's never part of your synced progress or a backup file. */
const KEY = "cci:github-backup";
const API = "https://api.github.com";

export interface GitHubConfig {
  token: string;
  /** "owner/name". */
  repo: string;
  lastBackup?: number;
}

export function readGitHub(): GitHubConfig | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
}
export const saveGitHub = (c: GitHubConfig) => localStorage.setItem(KEY, JSON.stringify(c));
export const forgetGitHub = () => localStorage.removeItem(KEY);

export const validRepo = (repo: string) => /^[\w.-]+\/[\w.-]+$/.test(repo.trim());

async function gh(token: string, path: string, init?: RequestInit) {
  const res = await fetch(API + path, {
    ...init,
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "X-GitHub-Api-Version": "2022-11-28", ...(init?.body ? { "Content-Type": "application/json" } : {}) },
  });
  if (res.status === 401) throw new Error("GitHub rejected the token. Check it hasn't expired");
  if (res.status === 403) throw new Error("The token can't write to that repository. It needs Contents: read and write");
  if (res.status === 404) throw new Error("GitHub can't find that repository with this token");
  return res;
}

const post = async (token: string, path: string, body: unknown, method = "POST") => {
  const res = await gh(token, path, { method, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  return res.json();
};

/** Commits a JSON backup and every note as Markdown, in one commit. */
export async function backupToGitHub(state: State, config: GitHubConfig) {
  const { token, repo } = config;
  const base = `/repos/${repo.trim()}`;
  const info = await (await gh(token, base)).json();
  // Notes and your journal are personal, so this never writes them somewhere the public can read.
  if (!info.private) throw new Error("That repository is public. Use a private one for your backup");
  const branch = info.default_branch as string;

  let ref = await gh(token, `${base}/git/ref/heads/${branch}`).catch(() => null);
  if (!ref || !ref.ok) {
    // A brand-new repository has no commits to build on, and the Git API can't start one.
    await post(token, `${base}/contents/README.md`, { message: "Start backup repository", content: btoa("Backups from Cupcake Coffee Icecream.\n"), branch }, "PUT");
    ref = await gh(token, `${base}/git/ref/heads/${branch}`);
  }
  const head = (await ref.json()).object.sha as string;
  const baseTree = (await (await gh(token, `${base}/git/commits/${head}`)).json()).tree.sha as string;

  const files: Record<string, string> = { "cci-backup.json": JSON.stringify(await buildBackup(state), null, 2) };
  Object.entries(notesAsFiles(allNotesNow())).forEach(([path, text]) => (files[`notes/${path}`] = text));
  const tree = await Promise.all(
    Object.entries(files).map(async ([path, content]) => {
      const blob = await post(token, `${base}/git/blobs`, { content, encoding: "utf-8" });
      return { path, mode: "100644", type: "blob", sha: blob.sha };
    })
  );
  const newTree = await post(token, `${base}/git/trees`, { base_tree: baseTree, tree });
  const commit = await post(token, `${base}/git/commits`, { message: `Backup ${new Date().toISOString().slice(0, 10)}`, tree: newTree.sha, parents: [head] });
  await post(token, `${base}/git/refs/heads/${branch}`, { sha: commit.sha }, "PATCH");
  return { files: tree.length };
}
