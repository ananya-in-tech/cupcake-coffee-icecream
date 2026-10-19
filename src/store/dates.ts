const pad = (n: number) => String(n).padStart(2, "0");

/** Local calendar date as YYYY-MM-DD. All dates in the store use this form. */
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const today = () => ymd(new Date());
export const addDays = (s: string, n: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
export const diffDays = (a: string, b: string) => Math.round((parse(a).getTime() - parse(b).getTime()) / 864e5);
/** Monday of the week containing `s`. */
export const weekStart = (s: string = today()) => {
  const d = parse(s);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return ymd(d);
};
export const fmt = (s: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) =>
  parse(s).toLocaleDateString(undefined, opts);
export const fmtLong = (s: string) => fmt(s, { weekday: "short", month: "short", day: "numeric" });
