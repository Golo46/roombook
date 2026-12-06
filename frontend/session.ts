export const idleMilliseconds = 30 * 60_000;
export const sessionStorageKey = 'expenseflow-session-deadline';
export const sessionActivity = 'expenseflow:session-activity';

type Deadline = { id: string; expiresAt: number };

let fallback: Deadline | null = null;
let attachedId: string | null = null;

export const attachedSession = () => attachedId;

export function readSessionDeadline(): Deadline | null {
  try {
    const value = JSON.parse(localStorage.getItem(sessionStorageKey) ?? 'null');
    return value && typeof value.id === 'string' && Number.isFinite(value.expiresAt) ? value : null;
  } catch {
    return fallback;
  }
}

function writeDeadline(value: Deadline) {
  fallback = value;
  try { localStorage.setItem(sessionStorageKey, JSON.stringify(value)); } catch {
    // When storage is unavailable, timeout still works within this tab.
  }
}

export function attachSession(startedAt: number, previous?: Deadline | null) {
  const latest = readSessionDeadline();
  if (previous !== undefined && (latest?.id !== previous?.id || (latest && latest.expiresAt <= Date.now()))) {
    return false;
  }
  attachedId = previous?.id ?? crypto.randomUUID();
  const expiresAt = Math.max(startedAt + idleMilliseconds, previous && latest?.id === previous.id ? latest.expiresAt : 0);
  writeDeadline({ id: attachedId, expiresAt });
  return true;
}

export function isCurrentSession(id: string | null) {
  return id !== null && id === attachedId && id === readSessionDeadline()?.id;
}

export function recordSessionActivity(id: string | null, startedAt: number) {
  const deadline = readSessionDeadline();
  if (!deadline || deadline.id !== id || attachedId !== id || deadline.expiresAt <= Date.now()) return;
  const expiresAt = startedAt + idleMilliseconds;
  if (expiresAt > deadline.expiresAt) {
    writeDeadline({ id: deadline.id, expiresAt });
    window.dispatchEvent(new Event(sessionActivity));
  }
}

export function detachSession(invalidateOtherTabs: boolean) {
  const deadline = readSessionDeadline();
  if (invalidateOtherTabs && deadline && deadline.id === attachedId && deadline.expiresAt > 0) {
    writeDeadline({ id: deadline.id, expiresAt: 0 });
  }
  attachedId = null;
}
