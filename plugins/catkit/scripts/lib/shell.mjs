// A small reader of shell command lines, so the guards look at the commands that would run instead of searching the text
// (a message that merely mentions "git push" must not be refused). It is deliberately simple: it does not follow scripts,
// variables or programs that run other programs in unusual ways. The deny rules, Git hooks and CI are the other layers.

const WRAPPERS = new Set(["env", "nohup", "time", "command", "exec", "nice", "stdbuf", "xargs", "npx", "bunx"]);
const SHELLS = new Set(["sh", "bash", "zsh", "dash", "ksh"]);

/** Removes the bodies of here-documents (text fed to a command, not commands). */
function stripHeredocs(command) {
  const lines = command.split("\n");
  const kept = [];
  const pending = [];
  for (const line of lines) {
    if (pending.length > 0) {
      if (line.trim() === pending[0]) pending.shift();
      continue;
    }
    kept.push(line);
    for (const match of line.matchAll(/(?<!<)<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/g)) pending.push(match[2]);
  }
  return kept.join("\n");
}

/** Splits a command line into segments: { words, redirects, operator (what follows the segment) }. */
function split(command) {
  const segments = [];
  let words = [];
  let redirects = [];
  let word = "";
  let hasWord = false;
  let redirect = null;
  const endWord = () => {
    if (!hasWord) return;
    if (redirect) {
      redirects.push({ direction: redirect, target: word });
      redirect = null;
    } else words.push(word);
    word = "";
    hasWord = false;
  };
  const endSegment = (operator) => {
    endWord();
    if (words.length > 0 || redirects.length > 0) segments.push({ words, redirects, operator });
    words = [];
    redirects = [];
    redirect = null;
  };
  const text = stripHeredocs(command);
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === "'" || char === '"') {
      const end = findClosingQuote(text, i);
      const inner = text.slice(i + 1, end);
      word += char === '"' ? inner.replace(/\\(["\\$`])/g, "$1") : inner;
      hasWord = true;
      i = end;
    } else if (char === "\\" && i + 1 < text.length) {
      if (text[i + 1] !== "\n") {
        word += text[i + 1];
        hasWord = true;
      }
      i += 1;
    } else if (char === " " || char === "\t") {
      endWord();
    } else if (char === "<" || char === ">") {
      if (/^\d$/.test(word)) {
        word = "";
        hasWord = false;
      }
      endWord();
      while (text[i + 1] === ">" || text[i + 1] === "<") i += 1;
      if (text[i + 1] === "&") {
        i += 1;
        while (/[\d-]/.test(text[i + 1] ?? "")) i += 1;
      } else redirect = char === "<" ? "in" : "out";
    } else if (";&|\n()`".includes(char)) {
      const double = (char === "&" || char === "|") && text[i + 1] === char;
      endSegment(double ? char + char : char);
      if (double) i += 1;
    } else if (char === "#" && !hasWord) {
      while (i + 1 < text.length && text[i + 1] !== "\n") i += 1;
    } else {
      word += char;
      hasWord = true;
    }
  }
  endSegment("");
  return segments;
}

function findClosingQuote(text, start) {
  const quote = text[start];
  for (let i = start + 1; i < text.length; i += 1) {
    if (quote === '"' && text[i] === "\\") i += 1;
    else if (text[i] === quote) return i;
  }
  return text.length;
}

export function programName(word) {
  return (word.split(/[\\/]/).pop() ?? "").replace(/\.(exe|cmd|bat)$/i, "").toLowerCase();
}

/** A PowerShell line with its path separators made forward slashes: there a backslash is not an escape character. */
export function commandText(toolName, command) {
  const text = String(command ?? "");
  return toolName === "PowerShell" ? text.replace(/\\/g, "/") : text;
}

/**
 * The commands a command line would run: { name, args, redirects, operator, wrappers }. Looks through `FOO=1`, wrappers
 * such as env, sudo, npx, `pnpm exec`, and the text given to `bash -c` or `eval`.
 */
export function parseCommands(command, depth = 0) {
  const found = [];
  for (const segment of split(command)) {
    const words = [...segment.words];
    const wrappers = [];
    for (;;) {
      if (words.length === 0) break;
      if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(words[0])) {
        words.shift();
        continue;
      }
      const name = programName(words[0]);
      const subcommand = words[1];
      if (name === "sudo" || (WRAPPERS.has(name) && words.length > 1)) {
        wrappers.push(name);
        words.shift();
        while (words[0]?.startsWith("-")) words.shift();
        continue;
      }
      if (["pnpm", "yarn", "npm"].includes(name) && (subcommand === "exec" || subcommand === "dlx")) {
        wrappers.push(`${name} ${subcommand}`);
        words.splice(0, 2);
        if (words[0] === "--") words.shift();
        continue;
      }
      break;
    }
    const name = words.length > 0 ? programName(words[0]) : "";
    const args = words.slice(1);
    found.push({ name, args, redirects: segment.redirects, operator: segment.operator, wrappers });
    if (depth < 3) {
      const flag = args.findIndex((a) => /^-[a-z]*c$/.test(a));
      if (SHELLS.has(name) && flag >= 0 && args[flag + 1]) found.push(...parseCommands(args[flag + 1], depth + 1));
      if (name === "eval") found.push(...parseCommands(args.join(" "), depth + 1));
    }
  }
  return found;
}
