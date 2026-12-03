export function checkAvatar(file) {
  if (!file || typeof file.name !== "string") return { ok: false, error: "no file" };
  if (file.size === 0) return { ok: false, error: "empty file" };
  if (file.size > 2 * 1024 * 1024) return { ok: false, error: "too large" };
  const name = file.name.trim().split(/[\\/]/).pop();
  const dot = name.lastIndexOf(".");
  const extension = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  if (!["png", "jpg", "jpeg"].includes(extension)) return { ok: false, error: "wrong type" };
  return { ok: true, name };
}
