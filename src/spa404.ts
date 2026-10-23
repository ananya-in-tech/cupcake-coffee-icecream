/**
 * The 404.html that GitHub Pages serves for addresses it has no file for (like /repo/dashboard).
 * It sends the visitor to /repo/?/dashboard, which decodeDeepLink() in routing.ts turns back into /repo/dashboard.
 * `keep` is how many path segments belong to the site itself: 1 for /repo/, 0 on a custom root domain.
 */
export function build404Html(keep: number): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><meta name="robots" content="noindex" /><title>Cupcake Coffee Icecream</title>
<script>
  var keep = ${keep}, l = window.location;
  l.replace(
    l.protocol + "//" + l.hostname + (l.port ? ":" + l.port : "") +
    l.pathname.split("/").slice(0, 1 + keep).join("/") + "/?/" +
    l.pathname.slice(1).split("/").slice(keep).join("/").replace(/&/g, "~and~") +
    (l.search ? "&" + l.search.slice(1).replace(/&/g, "~and~") : "") + l.hash
  );
</script></head><body></body></html>
`;
}
