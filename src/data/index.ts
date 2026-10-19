import { slug, type Area, type Item, type Section, type Sheet } from "./parse";
import dsa from "./sheets/dsa";
import { cn, dbms, oop, os, systemDesign } from "./sheets/subjects";

export type { Area, Item, Section, Sheet } from "./parse";

export const SHEETS: Sheet[] = [dsa, os, dbms, cn, oop, systemDesign];

export const AREAS: { id: Area; label: string }[] = [
  { id: "dsa", label: "DSA" },
  { id: "cs", label: "CS subjects" },
  { id: "sd", label: "System design" },
];

export const sheetById = (id: string) => SHEETS.find((s) => s.id === id);

const ITEM_INDEX = new Map<string, { item: Item; sheet: Sheet }>();
SHEETS.forEach((sheet) => sheet.items.forEach((item) => ITEM_INDEX.set(item.id, { item, sheet })));
export const lookupItem = (id: string) => ITEM_INDEX.get(id);

/** A problem counts toward the daily goal; a concept (no difficulty) counts as a topic learned. */
export const isProblem = (sheet: Sheet, item: Item) => sheet.kind === "problems" && !!item.diff;

const q = encodeURIComponent;
const tuf = (s: string) => `https://www.google.com/search?q=${q("takeuforward " + s)}`;
const gfg = (s: string) => `https://www.geeksforgeeks.org/search/?gq=${q(s)}`;
const leetcode = (s: string) => `https://leetcode.com/problemset/?search=${q(s)}`;

/** Search links instead of hard-coded URLs, so nothing points at a page that has moved. */
export function itemLinks(sheet: Sheet, item: Item): { label: string; url: string }[] {
  if (item.url) return [{ label: "Open", url: item.url }];
  const clean = item.title.replace(/\(.*?\)/g, "").replace(/^Pattern \d+ · /, "").trim();
  if (sheet.kind === "topics") return [{ label: "GfG", url: gfg(clean + " " + sheet.short) }];
  const links: { label: string; url: string }[] = [];
  if (item.sources.includes("s")) links.push({ label: "takeUforward", url: tuf(clean) });
  if (item.sources.includes("g")) links.push({ label: "GfG", url: gfg(clean) });
  if (item.diff) links.push({ label: "LeetCode", url: leetcode(clean) });
  return links;
}

/** Where to learn a whole topic. */
export function sectionLinks(sheet: Sheet, section: Section): { label: string; url: string }[] {
  if (sheet.kind !== "problems") return [];
  const links = [
    { label: "takeUforward lectures", url: tuf(section.title + " playlist") },
    { label: "GfG tutorial", url: gfg(section.title) },
  ];
  if (section.lc) links.push({ label: "LeetCode problems", url: `https://leetcode.com/problem-list/${section.lc}/` });
  return links;
}

/** Old ids from the per-platform DSA sheets, mapped onto the merged sheet by problem title. */
const BY_TITLE = new Map<string, string>();
dsa.items.forEach((it) => {
  const k = slug(it.title);
  if (!BY_TITLE.has(k)) BY_TITLE.set(k, it.id);
});
export function migrateItemId(id: string): string | undefined {
  if (ITEM_INDEX.has(id)) return id;
  if (!id.startsWith("a2z:") && !id.startsWith("gfg-dsa:")) return undefined;
  const title = id.slice(id.lastIndexOf(":") + 1).replace(/-\d+$/, "");
  return BY_TITLE.get(title);
}
