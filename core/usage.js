// Counts how often each tile is opened, only on this phone, so unused ones can be hidden.
const DAY_MS = 86400000;
const QUIET_DAYS = 30;

export function bump(usage, id, now) {
  const old = usage ?? { since: now.toISOString(), opens: {} };
  const seen = old.opens[id] ?? { count: 0 };
  return { ...old, opens: { ...old.opens, [id]: { count: seen.count + 1, last: now.toISOString() } } };
}

// Tiles not opened for 30 days. Nothing is suggested until the counting itself is 30 days old.
export function idle(usage, ids, now) {
  if (!usage || now.getTime() - Date.parse(usage.since) < QUIET_DAYS * DAY_MS) return [];
  return ids.filter((id) => {
    const seen = usage.opens[id];
    return !seen || now.getTime() - Date.parse(seen.last) >= QUIET_DAYS * DAY_MS;
  });
}
