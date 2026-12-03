import { baseName, extensionOf, hasName, refuse } from "./checks.mjs";

export function checkDocument(file) {
  if (!hasName(file)) return refuse("no file");
  const name = baseName(file.name.trim());
  const extension = extensionOf(name).toLowerCase();
  if (!["pdf", "txt", "md"].includes(extension)) return refuse("wrong type");
  if (file.size === 0 && extension === "pdf") return refuse("empty file");
  return file.size >= 10 * 1024 * 1024 ? refuse("too large") : { ok: true, name };
}
