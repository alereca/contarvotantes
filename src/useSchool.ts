import { useCallback, useEffect, useRef, useState } from 'react';
import {
  loadSchool,
  saveSchool,
  SCHOOL_KEY,
  type School,
} from './domain/school';

export const SCHOOL_BOARD_KEY = 'contarvotantes:schoolBoard';

const getPreference = () => {
  try {
    return localStorage.getItem(SCHOOL_BOARD_KEY) === 'true';
  } catch {
    return false;
  }
};

export const useSchool = () => {
  const [enabled, setEnabled] = useState(getPreference);
  const [state, setState] = useState(() => ({
    school: loadSchool(),
    saved: true,
  }));
  const latest = useRef(state);
  const sync = useCallback((next: typeof state) => {
    latest.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    const onStorage = ({ key }: StorageEvent) => {
      if (key === SCHOOL_BOARD_KEY || key === null) setEnabled(getPreference());
      if ((key === SCHOOL_KEY || key === null) && latest.current.saved)
        sync({ school: loadSchool(), saved: true });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [sync]);

  return {
    ...state,
    enabled,
    setPreference: (next: boolean) => {
      setEnabled(next);
      try {
        localStorage.setItem(SCHOOL_BOARD_KEY, String(next));
      } catch {
        // The board still opens in this tab.
      }
    },
    /** Applies a change on top of what other tabs saved. */
    update: (change: (school: School) => School) => {
      const school = change(
        latest.current.saved ? loadSchool() : latest.current.school,
      );
      sync({ school, saved: saveSchool(school) });
    },
  };
};
