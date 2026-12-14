// JSON.stringify does not escape "</script>", so a crafted WordPress title
// could break out of a JSON-LD block. Escape "<" (and line separators) so
// structured data can never terminate its own script tag.
export function jsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
