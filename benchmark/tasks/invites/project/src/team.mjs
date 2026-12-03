// The members of one team, kept in memory.
export const normalizeEmail = (email) => email.trim().toLowerCase();

export function createTeam(members = []) {
  const byEmail = new Map(members.map((m) => [normalizeEmail(m.email), m.role]));
  return {
    roleOf: (email) => byEmail.get(normalizeEmail(email)) ?? null,
    add: (email, role) => void byEmail.set(normalizeEmail(email), role),
    remove: (email) => byEmail.delete(normalizeEmail(email)),
    size: () => byEmail.size,
  };
}
