import { Appearance } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { applyPalette } from './index';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type Scheme = 'light' | 'dark';

const KEY = 'theme_mode';

function resolve(mode: ThemeMode): Scheme {
  if (mode !== 'auto') return mode;
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}

/** სინქრონული წაკითხვა — თემა პირველივე კადრიდან სწორი უნდა იყოს. */
function readMode(): ThemeMode {
  try {
    const stored = SecureStore.getItem(KEY);
    return stored === 'light' || stored === 'dark' || stored === 'auto' ? stored : 'auto';
  } catch {
    return 'auto';
  }
}

interface ThemeState {
  mode: ThemeMode;
  scheme: Scheme;
  /** იზრდება ყოველ შეცვლაზე — root ამით ხელახლა ხატავს ეკრანებს */
  version: number;
  setMode: (mode: ThemeMode) => void;
}

const initialMode = readMode();
const initialScheme = resolve(initialMode);
applyPalette(initialScheme);

/**
 * თემის არჩევანი: მუქი, ღია ან ავტომატური (ტელეფონის პარამეტრით).
 *
 * არჩევანი SecureStore-შია და არა AsyncStorage-ში, რადგან იქიდან
 * სინქრონულად იკითხება — აპი პირველივე კადრს სწორ ფერებში ხატავს.
 */
export const useThemeMode = create<ThemeState>((set, get) => ({
  mode: initialMode,
  scheme: initialScheme,
  version: 0,

  setMode(mode) {
    try {
      SecureStore.setItem(KEY, mode);
    } catch {
      // შენახვა ვერ მოხერხდა — მიმდინარე სესიაში მაინც ვცვლით
    }
    const scheme = resolve(mode);
    const changed = scheme !== get().scheme;
    if (changed) applyPalette(scheme);
    set({ mode, scheme, version: changed ? get().version + 1 : get().version });
  },
}));

// ავტომატურ რეჟიმში ტელეფონის თემის შეცვლას მივყვებით
Appearance.addChangeListener(({ colorScheme }) => {
  const { mode, scheme, version } = useThemeMode.getState();
  if (mode !== 'auto') return;
  const next: Scheme = colorScheme === 'dark' ? 'dark' : 'light';
  if (next === scheme) return;
  applyPalette(next);
  useThemeMode.setState({ scheme: next, version: version + 1 });
});
