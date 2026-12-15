// Estilos de la app como "tokens" (plan, sección 6). Todas las pantallas leen de aquí.
// Fase 1: solo el estilo A (familia Mis Finanzas), en modo oscuro y claro.
// B y C se añaden en la fase 3.

import React, { useContext } from 'react';

// Cada acento tiene su tono para fondo oscuro y otro más oscuro para fondo claro:
// en claro se usa como texto ("Volver", "Empezar"…) y con texto blanco encima, y así
// todos pasan 4,5:1 de contraste sobre el fondo y la superficie.
export const ACCENTS = {
  gold: { label: 'Dorado', dark: { accent: '#C9A44C', soft: '#E6C878' }, light: { accent: '#87661F', soft: '#C9A44C' } },
  steel: { label: 'Azul acero', dark: { accent: '#6FA8D9', soft: '#9CC6EA' }, light: { accent: '#36659A', soft: '#6FA8D9' } },
  emerald: { label: 'Esmeralda', dark: { accent: '#5FB88A', soft: '#8FD4AE' }, light: { accent: '#23714A', soft: '#5FB88A' } },
  rose: { label: 'Rosa', dark: { accent: '#E08FA6', soft: '#F0B8C7' }, light: { accent: '#A84466', soft: '#E08FA6' } },
};

const NEUTRALS = {
  dark: {
    bg: '#0B0B14', surface: '#14141F', surfaceAlt: '#1B1B29', border: '#2A2A3C',
    text: '#F1EEE6', muted: '#8C8AA0', accentText: '#191408', danger: '#E39A88',
    shadow: '0 8px 24px rgba(0,0,0,0.45)', scrim: 'rgba(0,0,0,0.6)',
  },
  light: {
    bg: '#F7F5EF', surface: '#FFFFFF', surfaceAlt: '#F0ECE0', border: '#E5E1D6',
    text: '#1A1826', muted: '#67657A', accentText: '#FFFFFF', danger: '#A84B36',
    shadow: '0 8px 24px rgba(30,25,15,0.14)', scrim: 'rgba(20,18,30,0.4)',
  },
};

// Ajuste 'dark' | 'light' | 'system' → modo real. 'system' sigue al iPhone.
export const resolveMode = (setting, systemMode) =>
  (setting === 'light' || setting === 'dark' ? setting : setting === 'system' ? systemMode || 'dark' : 'dark');

export function makeTheme(settings, systemMode) {
  const mode = resolveMode(settings && settings.mode, systemMode);
  const a = (ACCENTS[settings && settings.accent] || ACCENTS.gold)[mode];
  return {
    name: 'A',
    mode,
    ...NEUTRALS[mode],
    accent: a.accent,
    accentSoft: a.soft,
    // En iOS la barra de estado de la app instalada siempre pinta la hora en blanco:
    // en modo claro se pone esta franja detrás para que se lea.
    statusBar: mode === 'light' ? '#1A1826' : null,
    fontDisplay: 'Fraunces, Georgia, serif',
    fontBody: 'Inter, -apple-system, system-ui, sans-serif',
    radius: 18,
    glow: mode === 'dark' ? `0 0 2px ${a.accent}CC, 0 0 10px ${a.accent}99, 0 0 26px ${a.accent}70` : 'none',
  };
}

export const ThemeContext = React.createContext(makeTheme(null));
export const useTheme = () => useContext(ThemeContext);
