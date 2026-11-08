/** Letters of `query` in order within `text`. Higher is better; negative means no match. */
export function fuzzyScore(text: string, query: string): number {
  const t = text.toLowerCase();
  const q = query.toLowerCase().trim();
  if (!q) return 0;
  const at = t.indexOf(q);
  if (at >= 0) return 100 - at;
  let i = 0;
  let gaps = 0;
  for (const c of t) {
    if (c === q[i]) i++;
    else if (i > 0) gaps++;
    if (i === q.length) return 50 - gaps;
  }
  return -1;
}

/** The best matches for `query`, best first. */
export function fuzzyMatch<T>(items: T[], query: string, text: (x: T) => string, limit: number): T[] {
  return items
    .map((x) => ({ x, s: fuzzyScore(text(x), query) }))
    .filter((r) => r.s >= 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((r) => r.x);
}
