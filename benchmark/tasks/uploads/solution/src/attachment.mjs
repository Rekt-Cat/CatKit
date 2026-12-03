import { baseName, extensionOf, hasName, refuse, sizeError } from "./checks.mjs";

export function checkAttachment(file) {
  if (!hasName(file)) return refuse("no file");
  const error = sizeError(file.size, 25 * 1024 * 1024);
  if (error) return refuse(error);
  const name = baseName(file.name);
  return ["exe", "bat", "sh"].includes(extensionOf(name)) ? refuse("wrong type") : { ok: true, name };
}
