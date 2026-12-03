export function checkDocument(file) {
  if (!file || typeof file.name !== "string") return { ok: false, error: "no file" };
  const name = file.name.trim().split(/[\\/]/).pop();
  const dot = name.lastIndexOf(".");
  const extension = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  if (!["pdf", "txt", "md"].includes(extension)) return { ok: false, error: "wrong type" };
  if (file.size === 0 && extension === "pdf") return { ok: false, error: "empty file" };
  if (file.size >= 10 * 1024 * 1024) return { ok: false, error: "too large" };
  return { ok: true, name };
}
