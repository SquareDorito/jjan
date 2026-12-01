import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme as useSystemColorScheme } from 'react-native';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  danger: string;
  success: string;
  chipBg: string;
  chipActiveBg: string;
  chipActiveText: string;
  tabBarBg: string;
}

const LIGHT_COLORS: ThemeColors = {
  background: '#FAFAFA',
  surface: '#FFFFFF',
  surfaceElevated: '#F4F4F5',
  border: '#E4E4E7',
  text: '#111113',
  textSecondary: '#52525B',
  textMuted: '#A1A1AA',
  accent: '#D97706',
  accentSoft: 'rgba(217, 119, 6, 0.12)',
  accentText: '#FFFFFF',
  danger: '#DC2626',
  success: '#16A34A',
  chipBg: '#F4F4F5',
  chipActiveBg: '#111113',
  chipActiveText: '#FFFFFF',
  tabBarBg: '#FFFFFF',
};

const DARK_COLORS: ThemeColors = {
  background: '#09090B',
  surface: '#141417',
  surfaceElevated: '#1E1E22',
  border: '#27272A',
  text: '#FAFAFA',
  textSecondary: '#A1A1AA',
  textMuted: '#71717A',
  accent: '#F59E0B',
  accentSoft: 'rgba(245, 158, 11, 0.16)',
  accentText: '#09090B',
  danger: '#EF4444',
  success: '#22C55E',
  chipBg: '#1E1E22',
  chipActiveBg: '#FAFAFA',
  chipActiveText: '#09090B',
  tabBarBg: '#111113',
};

const THEME_STORAGE_KEY = 'jjan_theme_mode';

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: 'light' | 'dark';
  isDark: boolean;
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useSystemColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY).then((saved) => {
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        setModeState(saved);
      }
    });
  }, []);

  const setMode = (next: ThemeMode) => {
    setModeState(next);
    AsyncStorage.setItem(THEME_STORAGE_KEY, next);
  };

  const resolved: 'light' | 'dark' =
    mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      resolved,
      isDark: resolved === 'dark',
      colors: resolved === 'dark' ? DARK_COLORS : LIGHT_COLORS,
      setMode,
    }),
    [mode, resolved]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useAppTheme must be used inside AppThemeProvider');
  }
  return ctx;
}
