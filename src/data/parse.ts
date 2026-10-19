export type Difficulty = "E" | "M" | "H";
export type Area = "dsa" | "cs" | "sd";
/** Where an item is covered: s = takeUforward, g = GeeksforGeeks. */
export type SourceCode = "s" | "g";

export interface Item {
  id: string;
  title: string;
  /** Present on problems. Items without one are concepts to learn, not problems to solve. */
  diff?: Difficulty;
  url?: string;
  sources: SourceCode[];
  section: string;
  group: string;
}

export interface Group {
  title: string;
  items: Item[];
}

export interface Section {
  title: string;
  /** LeetCode problem-list slug for this topic, if there is one. */
  lc?: string;
  groups: Group[];
}

export interface Sheet {
  id: string;
  title: string;
  short: string;
  area: Area;
  /** "problems" sheets count solved items toward the daily goal; "topics" sheets are studied. */
  kind: "problems" | "topics";
  sources: { label: string; url: string }[];
  blurb: string;
  /** Build item ids from the section title instead of the group title. */
  idBySection?: boolean;
  sections: Section[];
  items: Item[];
}

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);

const isDiff = (s: string): s is Difficulty => s === "E" || s === "M" || s === "H";

/**
 * Sheets are written in a small outline format so the data files stay readable:
 *
 *   # Section title | lc=leetcode-list-slug
 *   ## Group title | M          (optional default difficulty for the group)
 *   Item title | H | sg | https://…
 *
 * Item fields after the title can come in any order: a difficulty (E/M/H), the sources
 * covering it (s = takeUforward, g = GeeksforGeeks) and a link.
 */
export function defineSheet(meta: Omit<Sheet, "sections" | "items">, outline: string): Sheet {
  const sections: Section[] = [];
  const items: Item[] = [];
  const seen = new Set<string>();
  let section: Section | null = null;
  let group: Group | null = null;
  let groupDiff: Difficulty | undefined;
  const defaultSources: SourceCode[] = meta.sources.some((s) => s.label.includes("geeksforgeeks")) ? ["g"] : [];

  const ensureSection = () => {
    if (!section) {
      section = { title: meta.title, groups: [] };
      sections.push(section);
    }
    return section;
  };

  for (const raw of outline.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("## ")) {
      const [title, d] = line.slice(3).split("|").map((s) => s.trim());
      group = { title, items: [] };
      groupDiff = d && isDiff(d) ? d : undefined;
      ensureSection().groups.push(group);
    } else if (line.startsWith("# ")) {
      const [title, ...opts] = line.slice(2).split("|").map((s) => s.trim());
      const lc = opts.find((o) => o.startsWith("lc="))?.slice(3);
      section = { title, lc, groups: [] };
      sections.push(section);
      group = null;
    } else {
      const sec = ensureSection();
      if (!group) {
        group = { title: sec.title, items: [] };
        groupDiff = undefined;
        sec.groups.push(group);
      }
      const [title, ...fields] = line.split("|").map((s) => s.trim());
      let diff: Difficulty | undefined = groupDiff;
      let url: string | undefined;
      let sources = defaultSources;
      for (const f of fields) {
        if (!f) continue;
        if (isDiff(f)) diff = f;
        else if (f === "-") diff = undefined;
        else if (/^https?:\/\//.test(f)) url = f;
        else if (/^[sg]+$/.test(f)) sources = [...f] as SourceCode[];
      }
      const scope = meta.idBySection ? sec.title : group.title;
      const base = `${meta.id}:${slug(scope)}:${slug(title)}`;
      let id = base;
      for (let n = 2; seen.has(id); n++) id = `${base}-${n}`;
      seen.add(id);
      const item: Item = { id, title, diff: meta.kind === "problems" ? diff : undefined, url, sources, section: sec.title, group: group.title };
      group.items.push(item);
      items.push(item);
    }
  }
  return { ...meta, sections, items };
}
