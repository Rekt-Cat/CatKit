// Copy and paste: a block the change adds that already exists somewhere else in the project. It compares lines after
// trimming, ignoring blank lines, comments, imports and lone brackets. It warns only: some repetition is fine.
export const BLOCK_LINES = 8;

const IGNORED = /^(\/\/|\/\*|\*|#|import\b|from\b|using\b|package\b|export \{)|^[\])}{([;,]*$/;

/** The lines worth comparing, each with its line number. */
function significant(text) {
  return text.split(/\r?\n/).map((line, i) => ({ text: line.trim(), line: i + 1 })).filter((l) => l.text && !IGNORED.test(l.text));
}

function windows(lines, size) {
  return lines.slice(0, Math.max(0, lines.length - size + 1)).map((_, i) => {
    const block = lines.slice(i, i + size);
    return { key: block.map((l) => l.text).join("\n"), lines: block.map((l) => l.line) };
  });
}

/** `files` = changed code files with `addedAt`; `others` = every code file of the project that may hold the original. */
export function duplicates(files, { read, others, size = BLOCK_LINES }) {
  const wanted = new Map();
  for (const file of files) {
    const added = new Set(file.addedAt);
    if (added.size < size) continue;
    for (const w of windows(significant(read(file.path)), size)) {
      if (w.lines.every((n) => added.has(n)) && !wanted.has(w.key)) wanted.set(w.key, { path: file.path, line: w.lines[0] });
    }
  }
  const found = new Map();
  if (wanted.size === 0) return { problems: [], warnings: [] };
  for (const path of others) {
    for (const w of windows(significant(read(path)), size)) {
      const copy = wanted.get(w.key);
      // a block must not count as a copy of itself
      if (!copy || (copy.path === path && copy.line === w.lines[0])) continue;
      const pair = `${copy.path} ${path}`;
      if (!found.has(pair) && !found.has(`${path} ${copy.path}`)) found.set(pair, `${copy.path}:${copy.line} repeats ${size}+ lines of ${path}:${w.lines[0]}. Share it, or say why not.`);
    }
  }
  return { problems: [], warnings: [...found.values()] };
}
