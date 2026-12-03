export const refuse = (error) => ({ ok: false, error });

export const hasName = (file) => Boolean(file) && typeof file.name === "string";

export const baseName = (path) => path.split(/[\\/]/).pop();

export function extensionOf(name) {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1) : "";
}

export function sizeError(size, max) {
  if (size === 0) return "empty file";
  return size > max ? "too large" : null;
}
