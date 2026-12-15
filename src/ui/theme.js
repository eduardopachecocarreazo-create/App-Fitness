// Estilos de la app como "tokens" (plan, sección 6). Todas las pantallas leen de aquí.
// Fase 1: solo el estilo A (familia Mis Finanzas). B y C se añaden en la fase 3.

import React, { useContext } from 'react';

export const ACCENTS = {
  gold: { label: 'Dorado', accent: '#C9A44C', soft: '#E6C878' },
  steel: { label: 'Azul acero', accent: '#6FA8D9', soft: '#9CC6EA' },
  emerald: { label: 'Esmeralda', accent: '#5FB88A', soft: '#8FD4AE' },
  rose: { label: 'Rosa', accent: '#E08FA6', soft: '#F0B8C7' },
};

export function makeTheme(settings) {
  const a = ACCENTS[settings && settings.accent] || ACCENTS.gold;
  return {
    name: 'A',
    bg: '#0B0B14',
    surface: '#14141F',
    surfaceAlt: '#1B1B29',
    border: '#2A2A3C',
    text: '#F1EEE6',
    muted: '#8C8AA0',
    accent: a.accent,
    accentSoft: a.soft,
    accentText: '#191408',
    danger: '#E39A88',
    fontDisplay: 'Fraunces, Georgia, serif',
    fontBody: 'Inter, -apple-system, system-ui, sans-serif',
    radius: 18,
    glow: `0 0 2px ${a.accent}CC, 0 0 10px ${a.accent}99, 0 0 26px ${a.accent}70`,
  };
}

export const ThemeContext = React.createContext(makeTheme(null));
export const useTheme = () => useContext(ThemeContext);
