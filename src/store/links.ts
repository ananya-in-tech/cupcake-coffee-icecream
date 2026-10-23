/**
 * Links you save on a problem are rendered as <a href>, so only web addresses are allowed.
 * Anything else (javascript:, data:, vbscript:…) could run code when clicked.
 * Used when you type a link and again on everything loaded from storage, a backup or the cloud.
 */
export function safeLink(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const v = value.trim();
  return /^https?:\/\/[^\s]/i.test(v) ? v : undefined;
}
