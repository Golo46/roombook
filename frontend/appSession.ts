// Sitzungsverwaltung der App als Hook (aus App in main.tsx ausgelagert, B-002 #41).
// Ablauf unverändert: beim Laden Sitzung wiederherstellen, 30 Minuten Inaktivität überwachen (auch über Tabs hinweg),
// bei Ablauf abmelden. Die drei Teile sind jetzt eigene Funktionen statt eines großen Effekts.
import { useCallback, useEffect, useState } from 'react';
import { ApiError, sessionExpired, showError, type Account } from './api';
import { sessionApi } from './endpoints';
import {
  attachSession, attachedSession, detachSession, idleMilliseconds, readSessionDeadline, sessionActivity, sessionStorageKey,
} from './session';

const idleMessage = 'Du wurdest nach 30 Minuten Inaktivität automatisch abgemeldet. Bitte melde dich erneut an.';
const expiredMessage = 'Die Sitzung ist abgelaufen. Bitte melde dich erneut an.';

type Setters = {
  setAccount: (account: Account) => void; setMessage: (message: string) => void; setLoading: (loading: boolean) => void;
};

/** Stellt eine bestehende Sitzung wieder her, sobald der Tab sichtbar ist. */
function useRestoreSession({ setAccount, setMessage, setLoading }: Setters) {
  useEffect(() => {
    let alive = true;
    let restoring = false;
    function restoreVisibleSession() {
      if (restoring || document.visibilityState === 'hidden') return;
      restoring = true;
      const previous = readSessionDeadline();
      if (previous && previous.expiresAt <= Date.now()) {
        if (previous.expiresAt > 0) setMessage(idleMessage);
        setLoading(false);
        return;
      }
      const startedAt = Date.now();
      void sessionApi.current().then(user => {
        if (alive && attachSession(startedAt, previous)) setAccount(user);
      }).catch((error: unknown) => {
        if (alive && !(error instanceof ApiError && error.status === 401)) setMessage(showError(error));
      }).finally(() => { if (alive) setLoading(false); });
    }
    restoreVisibleSession();
    document.addEventListener('visibilitychange', restoreVisibleSession);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', restoreVisibleSession);
    };
  }, [setAccount, setMessage, setLoading]);
}

const windowEvents = (deadline: () => void, expire: () => void) => [
  [sessionExpired, expire], [sessionActivity, deadline], ['pageshow', deadline], ['focus', deadline],
] as const;

/** Überwacht die Inaktivitätsfrist und meldet bei Ablauf ab. */
function useIdleTimeout(account: Account | null, endSession: (notice: string, invalidateOtherTabs?: boolean) => void) {
  useEffect(() => {
    if (!account) return;
    const id = attachedSession();
    let timer: number | undefined;
    let activityPending = false;

    function checkDeadline() {
      window.clearTimeout(timer);
      const current = readSessionDeadline();
      if (!current || current.id !== id || current.expiresAt === 0) {
        endSession(expiredMessage, false);
        return null;
      }
      const remaining = current.expiresAt - Date.now();
      if (remaining <= 0) {
        // Leave the timestamp so a reload can display the same inactivity notice.
        endSession(idleMessage, false);
        return null;
      }
      timer = window.setTimeout(checkDeadline, remaining);
      return current;
    }

    function onActivity(event: Event) {
      const current = checkDeadline();
      if (!current) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (!event.isTrusted || activityPending || current.expiresAt - Date.now() > idleMilliseconds - 60_000) return;
      activityPending = true;
      // This call is driven by real input. Waking or showing a tab only checks the local deadline.
      void sessionApi.current().catch(() => undefined).finally(() => { activityPending = false; });
    }

    function fromOtherTab(event: StorageEvent) {
      if (event.key === sessionStorageKey || event.key === null) checkDeadline();
    }

    function expireSession() { endSession(expiredMessage); }

    checkDeadline();
    const events = windowEvents(checkDeadline, expireSession);
    for (const [name, handler] of events) window.addEventListener(name, handler);
    window.addEventListener('storage', fromOtherTab);
    document.addEventListener('visibilitychange', checkDeadline);
    document.addEventListener('pointerdown', onActivity, true);
    document.addEventListener('keydown', onActivity, true);
    return () => {
      window.clearTimeout(timer);
      for (const [name, handler] of events) window.removeEventListener(name, handler);
      window.removeEventListener('storage', fromOtherTab);
      document.removeEventListener('visibilitychange', checkDeadline);
      document.removeEventListener('pointerdown', onActivity, true);
      document.removeEventListener('keydown', onActivity, true);
    };
  }, [account, endSession]);
}

/** Zustand der Anmeldung für die ganze App. */
export function useAppSession() {
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useRestoreSession({ setAccount, setMessage, setLoading });

  const endSession = useCallback((notice: string, invalidateOtherTabs = true) => {
    detachSession(invalidateOtherTabs);
    setAccount(null);
    setMessage(notice);
  }, []);

  useIdleTimeout(account, endSession);
  return { account, setAccount, loading, message, endSession };
}
