// Files that grow too long to be read and understood in one go.
export const MAX_FILE_LINES = 300;

/** A new file over the limit fails; an old file already over it only warns when the change makes it grow. */
export function fileSize(files, { limit = MAX_FILE_LINES, lineCount }) {
  const result = { problems: [], warnings: [] };
  for (const file of files) {
    const lines = lineCount(file.path);
    if (lines <= limit) continue;
    const message = `${file.path}: ${lines} lines (limit ${limit}). Split it by responsibility.`;
    if (file.status === "A") result.problems.push(message);
    else if (file.added.length > (file.removed ?? 0)) result.warnings.push(message);
  }
  return result;
}
