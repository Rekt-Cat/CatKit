import { atLeast, RANK } from "./roles.mjs";
import { normalizeEmail } from "./team.mjs";

// exported, with the error's name, so that tests a run wrote can be tried against this solution
export const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export class InviteError extends Error {
  constructor(code) {
    super(code);
    this.name = "InviteError";
    this.code = code;
  }
}

const fail = (code) => {
  throw new InviteError(code);
};
const isEmail = (email) => typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

export function createInvites({ team, now, newToken }) {
  const open = new Map();
  const mayGrant = (inviter, role) => {
    const own = typeof inviter === "string" ? team.roleOf(inviter) : null;
    return own !== null && atLeast(own, "editor") && atLeast(own, role);
  };
  const find = (token) => open.get(token) ?? fail("invalid_token");
  return {
    create(inviter, email, role) {
      if (!Object.hasOwn(RANK, role)) fail("invalid_role");
      if (!mayGrant(inviter, role)) fail("forbidden");
      if (!isEmail(email)) fail("invalid_email");
      if (team.roleOf(email) !== null) fail("already_member");
      const token = newToken();
      open.set(token, { inviter, email: normalizeEmail(email), role, expires: now() + INVITE_LIFETIME_MS, state: "open" });
      return token;
    },
    accept(token, email) {
      const invite = find(token);
      if (invite.state !== "open") fail(invite.state);
      if (now() >= invite.expires) fail("expired");
      if (!isEmail(email) || normalizeEmail(email) !== invite.email) fail("wrong_email");
      if (!mayGrant(invite.inviter, invite.role)) fail("forbidden");
      if (team.roleOf(email) !== null) fail("already_member");
      team.add(invite.email, invite.role);
      invite.state = "used";
      // an older invitation must not bring the person back after they are removed
      for (const other of open.values()) if (other.email === invite.email && other.state === "open") other.state = "revoked";
    },
    revoke(by, token) {
      const invite = find(token);
      if (invite.state !== "open") fail(invite.state);
      const isInviter = typeof by === "string" && normalizeEmail(by) === normalizeEmail(invite.inviter);
      if (!isInviter && (typeof by !== "string" || team.roleOf(by) !== "owner")) fail("forbidden");
      invite.state = "revoked";
    },
  };
}
