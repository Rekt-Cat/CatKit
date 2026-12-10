/** The `key: value` lines between the first two `---` lines of a Markdown file; null when there is no front matter. */
export function parseFrontmatter(text) {
  const normalized = text.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) return null;
  const end = normalized.indexOf("\n---", 4);
  if (end < 0) return null;
  const data = {};
  for (const line of normalized.slice(4, end).split("\n")) {
    const match = /^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/.exec(line);
    if (match) data[match[1]] = match[2].trim().replace(/^["']|["']$/g, "");
  }
  return data;
}

/** Keys whose unquoted value holds ": ". YAML then fails on the whole block and every field in it is dropped. */
export function unquotedColonKeys(text) {
  const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? "";
  return block.split(/\r?\n/).flatMap((line) => /^([A-Za-z][A-Za-z0-9_-]*):\s+[^"'\s].*:\s/.exec(line)?.[1] ?? []);
}
