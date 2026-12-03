import { baseName, extensionOf, hasName, refuse, sizeError } from "./checks.mjs";

export function checkAvatar(file) {
  if (!hasName(file)) return refuse("no file");
  const error = sizeError(file.size, 2 * 1024 * 1024);
  if (error) return refuse(error);
  const name = baseName(file.name.trim());
  return ["png", "jpg", "jpeg"].includes(extensionOf(name).toLowerCase()) ? { ok: true, name } : refuse("wrong type");
}
