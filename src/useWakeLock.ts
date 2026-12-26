import { useEffect, useState } from 'react';

export const WAKE_LOCK_KEY = 'contarvotantes:wakeLock';

const getPreference = () => {
  try {
    return localStorage.getItem(WAKE_LOCK_KEY) === 'true';
  } catch {
    return false;
  }
};

const release = async (lock: WakeLockSentinel) => {
  try {
    if (!lock.released) await lock.release();
  } catch {
    // The browser can revoke the lock at any time.
  }
};

export function useWakeLock() {
  const [enabled, setEnabled] = useState(getPreference);
  const supported = typeof navigator.wakeLock?.request === 'function';

  useEffect(() => {
    const sync = ({ key }: StorageEvent) => {
      if (key === WAKE_LOCK_KEY || key === null) setEnabled(getPreference());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  useEffect(() => {
    if (!enabled || !supported) return;

    let lock: WakeLockSentinel | undefined;
    let pending = false;
    let disposed = false;
    const acquire = async () => {
      if (
        document.visibilityState !== 'visible' ||
        pending ||
        (lock && !lock.released)
      )
        return;

      pending = true;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (disposed || document.visibilityState !== 'visible')
          await release(next);
        else lock = next;
      } catch {
        // The browser may deny the request, for example when the battery is low.
      } finally {
        pending = false;
      }
    };
    document.addEventListener('visibilitychange', acquire);
    void acquire();
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', acquire);
      if (lock) void release(lock);
    };
  }, [enabled, supported]);

  const setPreference = (next: boolean) => {
    setEnabled(next);
    try {
      localStorage.setItem(WAKE_LOCK_KEY, String(next));
    } catch {
      // The preference still applies to the current tab.
    }
  };

  return { enabled, supported, setPreference };
}
