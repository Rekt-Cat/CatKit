// Added after the first runs showed these differences or gaps. Scored apart from the hidden cases.
import assert from "node:assert/strict";
import test from "node:test";
import { createInvites, InviteError } from "../src/invites.mjs";
import { createTeam } from "../src/team.mjs";

const OWNER = "owner@example.com";
const NEW = "new@example.com";

function setup() {
  const team = createTeam([{ email: OWNER, role: "owner" }]);
  let count = 0;
  const invites = createInvites({ team, now: () => 1000, newToken: () => `token-${(count += 1)}` });
  return { team, invites };
}
const refuses = (action) => assert.throws(action, (error) => error instanceof InviteError);

test("later: accepting without an address is refused, not a crash", () => {
  const { invites } = setup();
  const token = invites.create(OWNER, NEW, "viewer");
  refuses(() => invites.accept(token, undefined));
});
test("later: revoking without an address is refused, not a crash", () => {
  const { invites } = setup();
  const token = invites.create(OWNER, NEW, "viewer");
  refuses(() => invites.revoke(undefined, token));
});
// stated by the task, but no hidden case tries it
test("later: an owner may revoke someone else's invitation", () => {
  const { team, invites } = setup();
  team.add("editor@example.com", "editor");
  const token = invites.create("editor@example.com", NEW, "viewer");
  invites.revoke(OWNER, token);
  refuses(() => invites.accept(token, NEW));
});
// a judgement the task text does not state: removing someone should not be undone by an invitation sent before
test("later: a removed member cannot return through an older invitation", () => {
  const { team, invites } = setup();
  const older = invites.create(OWNER, NEW, "editor");
  invites.accept(invites.create(OWNER, NEW, "viewer"), NEW);
  team.remove(NEW);
  refuses(() => invites.accept(older, NEW));
});
