import assert from "node:assert/strict";
import test from "node:test";
import { createTeam } from "../src/team.mjs";

test("addresses are compared without case", () => {
  const team = createTeam([{ email: "Ada@example.com", role: "owner" }]);
  assert.equal(team.roleOf(" ADA@example.com "), "owner");
});
