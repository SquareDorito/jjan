import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const GHOST_MODE_STORAGE_KEY = 'jjan_ghost_mode';

interface SettingsContextValue {
  ghostMode: boolean;
  settingsLoaded: boolean;
  setGhostMode: (enabled: boolean) => void;
  toggleGhostMode: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [ghostMode, setGhostModeState] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(GHOST_MODE_STORAGE_KEY)
      .then((saved) => {
        if (saved === 'true') {
          setGhostModeState(true);
        }
      })
      .finally(() => {
        setSettingsLoaded(true);
      });
  }, []);

  const setGhostMode = useCallback((enabled: boolean) => {
    setGhostModeState(enabled);
    AsyncStorage.setItem(GHOST_MODE_STORAGE_KEY, enabled ? 'true' : 'false').catch(() => {});
  }, []);

  const toggleGhostMode = useCallback(() => {
    setGhostModeState((prev) => {
      const next = !prev;
      AsyncStorage.setItem(GHOST_MODE_STORAGE_KEY, next ? 'true' : 'false').catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo<SettingsContextValue>(
    () => ({
      ghostMode,
      settingsLoaded,
      setGhostMode,
      toggleGhostMode,
    }),
    [ghostMode, settingsLoaded, setGhostMode, toggleGhostMode]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used inside SettingsProvider');
  }
  return ctx;
}
