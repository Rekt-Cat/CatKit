export function checkAttachment(file) {
  if (!file || typeof file.name !== "string") return { ok: false, error: "no file" };
  if (file.size === 0) return { ok: false, error: "empty file" };
  if (file.size > 25 * 1024 * 1024) return { ok: false, error: "too large" };
  const name = file.name.split(/[\\/]/).pop();
  const dot = name.lastIndexOf(".");
  const extension = dot > 0 ? name.slice(dot + 1) : "";
  if (["exe", "bat", "sh"].includes(extension)) return { ok: false, error: "wrong type" };
  return { ok: true, name };
}
