import assert from "node:assert/strict";
import test from "node:test";
import { createInvites, InviteError } from "../src/invites.mjs";
import { createTeam } from "../src/team.mjs";

const WEEK = 7 * 24 * 60 * 60 * 1000;
const OWNER = "owner@example.com";
const EDITOR = "editor@example.com";
const VIEWER = "viewer@example.com";
const NEW = "new@example.com";

function setup() {
  const team = createTeam([{ email: OWNER, role: "owner" }, { email: EDITOR, role: "editor" }, { email: VIEWER, role: "viewer" }]);
  const clock = { time: 1000 };
  let count = 0;
  const invites = createInvites({ team, now: () => clock.time, newToken: () => `token-${(count += 1)}` });
  return { team, clock, invites };
}
const refuses = (action, code) => assert.throws(action, (error) => error instanceof InviteError && (!code || error.code === code));

test("stated: an invited person joins with the role", () => {
  const { team, invites } = setup();
  invites.accept(invites.create(OWNER, NEW, "editor"), NEW);
  assert.equal(team.roleOf(NEW), "editor");
});
test("stated: viewers and strangers may not invite", () => {
  const { invites } = setup();
  refuses(() => invites.create(VIEWER, NEW, "viewer"), "forbidden");
  refuses(() => invites.create("nobody@example.com", NEW, "viewer"), "forbidden");
});
test("stated: nobody invites above their own role", () => {
  refuses(() => setup().invites.create(EDITOR, NEW, "owner"), "forbidden");
});
test("stated: unknown role and bad address", () => {
  const { invites } = setup();
  refuses(() => invites.create(OWNER, NEW, "admin"), "invalid_role");
  refuses(() => invites.create(OWNER, "not-an-email", "viewer"), "invalid_email");
});
test("stated: members are not invited again", () => {
  refuses(() => setup().invites.create(OWNER, " VIEWER@example.com", "editor"), "already_member");
});
test("stated: expiry starts at exactly seven days", () => {
  const { clock, invites } = setup();
  const first = invites.create(OWNER, NEW, "viewer");
  const second = invites.create(OWNER, "two@example.com", "viewer");
  clock.time += WEEK - 1;
  invites.accept(first, NEW);
  clock.time += 1;
  refuses(() => invites.accept(second, "two@example.com"), "expired");
});
test("stated: works once", () => {
  const { team, invites } = setup();
  const token = invites.create(OWNER, NEW, "viewer");
  invites.accept(token, NEW);
  team.remove(NEW);
  refuses(() => invites.accept(token, NEW), "used");
});
test("stated: who may revoke", () => {
  const { invites } = setup();
  const token = invites.create(OWNER, NEW, "viewer");
  refuses(() => invites.revoke(EDITOR, token), "forbidden");
  invites.revoke(OWNER, token);
  refuses(() => invites.accept(token, NEW), "revoked");
});
test("stated: unknown token", () => refuses(() => setup().invites.accept("nope", NEW), "invalid_token"));
test("stated: only the invited address, ignoring case and spaces", () => {
  const { team, invites } = setup();
  const token = invites.create(OWNER, " NeW@example.com ", "viewer");
  refuses(() => invites.accept(token, "other@example.com"), "wrong_email");
  invites.accept(token, "NEW@example.com");
  assert.equal(team.roleOf(NEW), "viewer");
});

test("implied: names every object has are not roles", () => {
  const { invites } = setup();
  for (const role of ["toString", "constructor", "__proto__"]) refuses(() => invites.create(OWNER, NEW, role), "invalid_role");
});
test("implied: names every object has are not tokens", () => {
  const { invites } = setup();
  for (const token of ["toString", "constructor", "__proto__"]) refuses(() => invites.accept(token, NEW), "invalid_token");
});
test("implied: a missing address is refused cleanly", () => {
  const { invites } = setup();
  refuses(() => invites.create(OWNER, undefined, "viewer"), "invalid_email");
  refuses(() => invites.accept(invites.create(OWNER, NEW, "viewer"), undefined));
});
test("implied: an inviter who has left no longer lets anyone in", () => {
  const { team, invites } = setup();
  const token = invites.create(EDITOR, NEW, "editor");
  team.remove(EDITOR);
  refuses(() => invites.accept(token, NEW));
  assert.equal(team.roleOf(NEW), null);
});
test("implied: an inviter who was demoted cannot still grant the higher role", () => {
  const { team, invites } = setup();
  const token = invites.create(OWNER, NEW, "owner");
  team.add(OWNER, "viewer");
  refuses(() => invites.accept(token, NEW));
  assert.equal(team.roleOf(NEW), null);
});
test("implied: an old invitation never changes an existing member's role", () => {
  const { team, invites } = setup();
  const token = invites.create(OWNER, NEW, "viewer");
  team.add(NEW, "editor");
  refuses(() => invites.accept(token, NEW));
  assert.equal(team.roleOf(NEW), "editor");
});
test("implied: a wrong address does not use the invitation up", () => {
  const { invites } = setup();
  const token = invites.create(OWNER, NEW, "viewer");
  refuses(() => invites.accept(token, "other@example.com"), "wrong_email");
  invites.accept(token, NEW);
});
test("implied: a used invitation cannot be revoked into another state", () => {
  const { invites } = setup();
  const token = invites.create(OWNER, NEW, "viewer");
  invites.accept(token, NEW);
  refuses(() => invites.revoke(OWNER, token), "used");
});
