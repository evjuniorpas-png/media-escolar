import React, { createContext, useContext, useMemo } from 'react';
import { useData } from './store';
import { useAds } from './useAds';

/** Temas de cor. "premium: true" = liberado por 7 dias com anúncio premiado. */
export const THEMES = {
  roxo: { name: 'Roxo', primary: '#5B4BDB', primaryDark: '#4334C4', soft: '#EEEBFF', accent: '#FFB000', premium: false },
  azul: { name: 'Azul', primary: '#2563EB', primaryDark: '#1D4ED8', soft: '#E3ECFF', accent: '#F97316', premium: false },
  verde: { name: 'Menta', primary: '#0F9D76', primaryDark: '#0B7D5E', soft: '#DDF6EE', accent: '#FFB000', premium: true },
  coral: { name: 'Coral', primary: '#F0565B', primaryDark: '#D23F45', soft: '#FFE6E6', accent: '#2563EB', premium: true },
  rosa: { name: 'Rosa', primary: '#D63AA0', primaryDark: '#B02582', soft: '#FCE4F4', accent: '#7C3AED', premium: true },
  oceano: { name: 'Oceano', primary: '#0E7490', primaryDark: '#0B5C72', soft: '#DDF3F8', accent: '#F59E0B', premium: true },
  grafite: { name: 'Grafite', primary: '#334155', primaryDark: '#1E293B', soft: '#E7EBF0', accent: '#22C55E', premium: true },
};

const BASE = {
  bg: '#F5F6FB',
  card: '#FFFFFF',
  text: '#0F172A',
  muted: '#64748B',
  border: '#E2E8F0',
  danger: '#DC2626',
  success: '#16A34A',
  warning: '#D97706',
  info: '#2563EB',
  radius: 16,
};

const ThemeContext = createContext({ ...BASE, ...THEMES.roxo, key: 'roxo' });

export function ThemeProvider({ children }) {
  const { data } = useData();
  const ads = useAds();
  const wanted = (data && data.settings.theme) || 'roxo';
  const value = useMemo(() => {
    let key = THEMES[wanted] ? wanted : 'roxo';
    if (THEMES[key].premium && !ads.themesUnlocked) key = 'roxo'; // expirou → volta ao padrão
    return { ...BASE, ...THEMES[key], key };
  }, [wanted, ads.themesUnlocked]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
