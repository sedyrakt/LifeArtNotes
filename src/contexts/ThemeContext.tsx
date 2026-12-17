
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

type ThemeMode = 'light' | 'dark';

interface ThemeColors {
  background: string;
  surface: string;
  card: string;
  primary: string;
  secondary: string;
  text: string;
  textSecondary: string;
  border: string;
  input: string;
  success: string;
  danger: string;
  warning: string;
  overlay: string;
  tabBar: string;
  icon: string;
}

interface ThemeContextType {
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
}

const STORAGE_KEY = 'life_art_notes_theme';

const lightColors: ThemeColors = {
  background: '#F5F6FA',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  primary: '#F4C542',
  secondary: '#64748B',
  text: '#171717',
  textSecondary: '#6B7280',
  border: '#E5E7EB',
  input: '#FFFFFF',
  success: '#16A34A',
  danger: '#DC2626',
  warning: '#D97706',
  overlay: 'rgba(0,0,0,0.45)',
  tabBar: '#FFFFFF',
  icon: '#374151',
};

const darkColors: ThemeColors = {
  background: '#000000',
  surface: '#0A0A0A',
  card: '#111111',
  primary: '#F4C542',
  secondary: '#9CA3AF',
  text: '#FFFFFF',
  textSecondary: '#A1A1AA',
  border: '#262626',
  input: '#111111',
  success: '#22C55E',
  danger: '#EF4444',
  warning: '#F59E0B',
  overlay: 'rgba(0,0,0,0.75)',
  tabBar: '#000000',
  icon: '#FFFFFF',
};

const ThemeContext = createContext<ThemeContextType | undefined>(
  undefined
);

interface ThemeProviderProps {
  children: ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const systemColorScheme = useColorScheme();

  const [mode, setModeState] = useState<ThemeMode>(
    systemColorScheme === 'dark' ? 'dark' : 'light'
  );

  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    let mounted = true;

    const loadTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(STORAGE_KEY);

        if (
          mounted &&
          (savedTheme === 'light' || savedTheme === 'dark')
        ) {
          setModeState(savedTheme);
        }
      } catch (error) {
        console.warn('[THEME] Erreur chargement:', error);
      } finally {
        if (mounted) {
          setInitialized(true);
        }
      }
    };

    loadTheme();

    return () => {
      mounted = false;
    };
  }, []);

  const setMode = useCallback(async (newMode: ThemeMode) => {
    setModeState(newMode);

    try {
      await AsyncStorage.setItem(STORAGE_KEY, newMode);
    } catch (error) {
      console.warn('[THEME] Erreur sauvegarde:', error);
    }
  }, []);

  const toggleTheme = useCallback(async () => {
    const newMode = mode === 'dark' ? 'light' : 'dark';
    await setMode(newMode);
  }, [mode, setMode]);

  const colors = useMemo(
    () => (mode === 'dark' ? darkColors : lightColors),
    [mode]
  );

  const value = useMemo<ThemeContextType>(
    () => ({
      mode,
      isDark: mode === 'dark',
      colors,
      setMode,
      toggleTheme,
    }),
    [mode, colors, setMode, toggleTheme]
  );

  if (!initialized) {
    return null;
  }

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextType {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error(
      'useTheme doit être utilisé à l’intérieur de ThemeProvider.'
    );
  }

  return context;
}

export default ThemeContext;
