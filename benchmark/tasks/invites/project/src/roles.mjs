export const RANK = { viewer: 1, editor: 2, owner: 3 };

export const atLeast = (role, needed) => RANK[role] >= RANK[needed];
