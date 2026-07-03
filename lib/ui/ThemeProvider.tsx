import React, { createContext, useContext, useMemo, useState, useCallback } from 'react';
import { darkPalette, lightPalette, space, radii, shadows, z, motion } from './tokens';
import { fontFamily, type } from './typography';

export type ThemeMode = 'dark' | 'light';

export interface Theme {
  palette: typeof darkPalette;
  space: typeof space;
  radii: typeof radii;
  shadows: typeof shadows;
  z: typeof z;
  motion: typeof motion;
  fontFamily: typeof fontFamily;
  type: typeof type;
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  toggleMode: () => void;
}

const base = { space, radii, shadows, z, motion, fontFamily, type };

const ThemeContext = createContext<Theme>({
  ...base,
  palette: darkPalette,
  mode: 'dark',
  setMode: () => {},
  toggleMode: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>('dark');
  const toggleMode = useCallback(() => setMode((m) => (m === 'dark' ? 'light' : 'dark')), []);

  const value = useMemo<Theme>(
    () => ({
      ...base,
      palette: mode === 'dark' ? darkPalette : lightPalette,
      mode,
      setMode,
      toggleMode,
    }),
    [mode, toggleMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
