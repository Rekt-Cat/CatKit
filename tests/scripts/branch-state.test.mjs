// The facts /catkit:commit and /catkit:pr work from, read from real Git repositories.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { branchState } from "../../plugins/catkit/scripts/branch-state.mjs";

const folders = [];
after(() => folders.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
const folder = () => {
  const dir = mkdtempSync(join(tmpdir(), "catkit-branch-"));
  folders.push(dir);
  return dir;
};

function makeRepo() {
  const dir = folder();
  const git = (...args) => execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@example.com", ...args], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const write = (path, text = "x\n") => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  const commit = (path, message, text) => {
    write(path, text);
    git("add", "--", path);
    git("commit", "-q", "-m", message);
  };
  git("init", "-q", "-b", "main");
  commit("CLAUDE.md", "docs: start", "# x\n\n## Project facts\n\n- default-branch: main\n");
  return { dir, git, write, commit };
}

const titles = (commits) => commits.map((c) => c.title);
const merge = (repo, branch) => {
  repo.git("switch", "-q", "main");
  repo.git("merge", "-q", "--no-ff", "-m", `Merge ${branch}`, branch);
  repo.git("switch", "-q", branch);
};

test("the default branch is recognised", () => {
  const repo = makeRepo();
  assert.equal(branchState(repo.dir).onDefault, true);
  repo.git("switch", "-q", "-c", "feat/a");
  assert.equal(branchState(repo.dir).onDefault, false);
});

test("staged, changed and new files are told apart, also with spaces and renames", () => {
  const repo = makeRepo();
  repo.commit("old name.txt", "docs: old", "same text\nmore of it\n");
  repo.commit("b.txt", "docs: b");
  repo.git("switch", "-q", "-c", "feat/a");
  repo.git("mv", "old name.txt", "new name.txt");
  repo.write("b.txt", "changed\n");
  repo.write("dir/new file.txt");
  const files = Object.fromEntries(branchState(repo.dir).files.map((f) => [f.path, f]));
  assert.deepEqual(Object.keys(files).sort(), ["b.txt", "dir/new file.txt", "new name.txt"]);
  assert.deepEqual([files["new name.txt"].staged, files["new name.txt"].from], [true, "old name.txt"]);
  assert.deepEqual([files["b.txt"].staged, files["b.txt"].unstaged, files["b.txt"].untracked], [false, true, false]);
  assert.equal(files["dir/new file.txt"].untracked, true);
});

test("files that must not be committed are marked, and templates are not", () => {
  const repo = makeRepo();
  for (const path of [".env", "notes.local.md", ".catkit/runs/x/brief.md", "app/server.pem", ".env.example", "src/a.js"]) repo.write(path);
  const never = branchState(repo.dir).files.filter((f) => f.neverCommit).map((f) => f.path);
  assert.deepEqual(never.sort(), [".catkit/runs/x/brief.md", ".env", "app/server.pem", "notes.local.md"]);
});

test("a pull request holds the branch's own commits, with their bodies and files", () => {
  const repo = makeRepo();
  repo.git("switch", "-q", "-c", "feat/a");
  repo.commit("a.txt", "feat(x): add a\n\nWhy: needed.");
  const state = branchState(repo.dir);
  assert.deepEqual(titles(state.commits), ["feat(x): add a"]);
  assert.match(state.commits[0].body, /Why: needed\./);
  assert.deepEqual(state.changedFiles, ["a.txt"]);
});

test("after a merge, only the commits made since are listed", () => {
  const repo = makeRepo();
  repo.git("switch", "-q", "-c", "feat/a");
  repo.commit("a.txt", "feat(x): add a");
  merge(repo, "feat/a");
  assert.deepEqual(branchState(repo.dir).commits, []);
  repo.commit("b.txt", "feat(x): add b");
  const state = branchState(repo.dir);
  assert.deepEqual(titles(state.commits), ["feat(x): add b"]);
  assert.deepEqual(state.changedFiles, ["b.txt"]);
});

test("commits merged in from the default branch are not the branch's work", () => {
  const repo = makeRepo();
  repo.git("switch", "-q", "-c", "feat/a");
  repo.commit("a.txt", "feat(x): add a");
  repo.git("switch", "-q", "main");
  repo.commit("m.txt", "docs: on main");
  repo.git("switch", "-q", "feat/a");
  repo.git("merge", "-q", "--no-ff", "-m", "Merge main", "main");
  const state = branchState(repo.dir);
  assert.deepEqual(titles(state.commits), ["feat(x): add a"]);
  assert.deepEqual(state.changedFiles, ["a.txt"]);
});

test("what is new since the last push is listed, and a never pushed branch says so", () => {
  const remote = folder();
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", remote]);
  const repo = makeRepo();
  repo.git("remote", "add", "origin", remote);
  repo.git("push", "-q", "origin", "main");
  repo.git("switch", "-q", "-c", "feat/a");
  repo.commit("a.txt", "feat(x): add a");
  assert.equal(branchState(repo.dir).unpushed, null);
  repo.git("push", "-q", "-u", "origin", "feat/a");
  repo.commit("b.txt", "feat(x): add b");
  const state = branchState(repo.dir);
  assert.equal(state.base, "origin/main");
  assert.deepEqual(titles(state.commits), ["feat(x): add b", "feat(x): add a"]);
  assert.deepEqual(titles(state.unpushed), ["feat(x): add b"]);
});

test("a merge that is still open is reported", () => {
  const repo = makeRepo();
  repo.git("switch", "-q", "-c", "feat/a");
  repo.commit("same.txt", "feat(x): ours", "ours\n");
  repo.git("switch", "-q", "main");
  repo.commit("same.txt", "docs: theirs", "theirs\n");
  repo.git("switch", "-q", "feat/a");
  assert.equal(branchState(repo.dir).merging, false);
  assert.throws(() => repo.git("merge", "main"));
  assert.equal(branchState(repo.dir).merging, true);
});

test("a folder that is not a repository is refused", () => {
  assert.throws(() => branchState(folder()), /not a Git repository/);
});
