// The popup of /catkit:settings, built here so it is the same every time. The question dialogue holds at most 4 questions
// of 2 to 4 choices (and always lets the owner type another answer), so a group is shown in pages of up to 3 settings and
// the 4th question of each page is the way on or back.
import { GROUPS, SETTINGS } from "./settings-catalog.mjs";

export const PAGE_SIZE = 3;
export const NAV = { next: "Next page", previous: "Previous page", areas: "Back to areas", finish: "Save and finish" };
const KEEP = "Keep current";
const BACK = "Back to default";
const WEAKER_WARNING = " A weaker model lowers the quality of checks.";
const CAREFUL = new Set(["model-reviewer", "model-architect", "model-auditor"]);

const LABELS = {
  "session-notes": "Notes", "suggest-pipeline": "Pipeline", "default-branch": "Main branch", "commit-scopes": "Commit areas", "plans-folder": "Plans folder",
  "docs-paths": "Docs folders", "docs-map": "Docs map", "test-paths": "Test paths", "risk-paths": "Risky paths",
  "max-file-lines": "File length", "changed-coverage-min": "Coverage", "coverage-report": "Reports",
  "structure-ignore": "Skipped dirs", layers: "Layers", "import-aliases": "Aliases", types: "Types", lint: "Lint", test: "Test",
};
export const labelOf = (s) => LABELS[s.key] ?? s.key.replace(/^model-/, "").replace(/^./, (c) => c.toUpperCase());

const editable = (group) => SETTINGS.filter((s) => s.group === group && s.where !== "env");
export const pagesOf = (group) => Math.max(1, Math.ceil(editable(group).length / PAGE_SIZE));

/** The first popup: which area to change. Each choice says how much of it the project has set. */
export function rootPopup(valueOf) {
  const options = GROUPS.map((group) => {
    const list = editable(group);
    const set = list.filter((s) => valueOf(s)).length;
    return { label: group, description: `${list.length} ${list.length === 1 ? "setting" : "settings"}, ${set} set by this project; the rest are on defaults.` };
  });
  return { questions: [{ header: "Settings", question: "Which settings do you want to change?", multiSelect: false, options }], keys: [], page: "1 of 1" };
}

function questionFor(setting, value) {
  const now = value || setting.usual;
  const about = `${labelOf(setting)}: ${setting.about}. Now: ${now}.`;
  const header = labelOf(setting);
  if (setting.key === "session-notes") {
    const options = [
      { label: "Local (recommended)", description: "Stay on this computer; never committed, so the team never sees them." },
      { label: "Committed", description: "Part of the repository, so they reach your other computers and the team." },
    ];
    return { header, question: `${about} Where should session notes live?`, multiSelect: false, options };
  }
  const keep = { label: KEEP, description: `Leave it as it is: ${now}.` };
  if (setting.key === "suggest-pipeline") {
    const options = [keep, { label: "On", description: "Remind at session start that /catkit:do feature starts the pipeline." }, { label: "Off", description: "Say nothing about it." }, { label: BACK, description: "Remove this project's choice; the default is on." }];
    return { header, question: `${about} Pick on or off.`, multiSelect: false, options };
  }
  if (setting.options) {
    const note = CAREFUL.has(setting.key) ? WEAKER_WARNING : "";
    return {
      header,
      question: `${about}${note} Pick a model, or type haiku or fable.`,
      multiSelect: false,
      options: [keep, { label: "Opus", description: "Strongest and costliest." }, { label: "Sonnet", description: "Strong and cheaper." }, { label: "Kit's choice", description: "Remove this project's choice." }],
    };
  }
  const typed = setting.number ? "Type a whole number" : "Type the new value";
  return { header, question: `${about} ${typed} to change it.`, multiSelect: false, options: [keep, { label: BACK, description: `Remove this project's value; the default is ${setting.usual}.` }] };
}

/** The last question of a page: where to go next. A choice that does not apply (no page before the first) is left out. */
function navigation(page, pages, mark) {
  const options = [
    page < pages && { label: NAV.next, description: "Show the next page of this area." },
    page > 1 && { label: NAV.previous, description: "Show the page before this one." },
    { label: NAV.areas, description: "Pick another area; your answers so far are kept." },
    { label: NAV.finish, description: "Save every answer given so far and close." },
  ].filter(Boolean);
  return { header: "Go to", question: `${mark}Where next?`, multiSelect: false, options };
}

/** One popup (page, counted from 1) of a group: a question for each setting, then the navigation question (it has no key). Null when the group or page does not exist. */
export function groupPopup(group, page, valueOf) {
  const all = editable(group);
  const pages = pagesOf(group);
  if (!GROUPS.includes(group) || !Number.isInteger(page) || page < 1 || page > pages) return null;
  const chosen = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const mark = pages > 1 ? `[${page}/${pages}] ` : "";
  const questions = chosen.map((s) => {
    const q = questionFor(s, valueOf(s));
    return { ...q, question: mark + q.question };
  });
  return { questions: [...questions, navigation(page, pages, mark)], keys: chosen.map((s) => s.key), page: `${page} of ${pages}` };
}

/** Every popup in one value, so the whole flow needs no command between two popups: the first one, then each page of each group. */
export function allPopups(valueOf) {
  const groups = Object.fromEntries(GROUPS.map((group) => [group, Array.from({ length: pagesOf(group) }, (_, i) => groupPopup(group, i + 1, valueOf))]));
  return { root: rootPopup(valueOf), groups };
}

/** What a popup answer means for a setting: null (leave it), "default" (remove the choice) or the value to save. */
export function interpret(setting, answer) {
  const text = answer.trim();
  if (text.toLowerCase().startsWith(KEEP.toLowerCase())) return null;
  if (/^(back to default|kit's choice)/i.test(text)) return "default";
  if (setting.key === "session-notes") return /^committed|^tracked/i.test(text) ? "tracked" : /^local/i.test(text) ? "local" : text;
  return setting.options ? text.toLowerCase() : text;
}
