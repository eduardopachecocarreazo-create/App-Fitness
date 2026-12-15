// Estilos de la app como "tokens" (plan, sección 6). Todas las pantallas leen de aquí.
// Cuatro estilos, cada uno en oscuro y en claro:
//   D · Deportivo (negro y neón, degradados y anillos de progreso; por defecto)
//   A · Familia Mis Finanzas (oscuro y dorado)
//   B · Blanco y menta (Space Grotesk, secciones separadas por líneas, botones píldora)
//   C · Póster de gym (Barlow Condensed en mayúsculas, bordes negros de 2 px)
//
// Tokens de color del acento:
//   accent / accentText  relleno de botones principales y el texto encima
//   accentInk            el acento como texto o icono sobre la tarjeta (≥ 4,5:1)
//   mark                 barras, gráficos y progreso (≥ 3:1)
//   field / fieldText    bloque de color de la cifra principal (B, C y D)
//   fieldBg              el fondo de ese bloque (en D, un degradado)
// accentInk y mark se calculan con el contraste real: si el color elegido no se lee
// sobre el fondo (la menta o el amarillo sobre blanco), se usa la tinta.

import React, { useContext } from 'react';

// ---------- contraste (WCAG) ----------
const hexRgb = (h) => {
  const x = h.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255);
};
const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const luminance = (h) => { const [r, g, b] = hexRgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// Mezcla de dos colores: t = 0 → a, t = 1 → b
export function mix(a, b, t) {
  const [p, q] = [hexRgb(a), hexRgb(b)];
  return `#${p.map((v, i) => Math.round((v + (q[i] - v) * t) * 255).toString(16).padStart(2, '0')).join('')}`;
}

// ---------- estilos ----------
// A: cada acento tiene su tono para fondo oscuro y otro más oscuro para fondo claro.
export const ACCENTS = {
  gold: { label: 'Dorado', dark: { accent: '#C9A44C', soft: '#E6C878' }, light: { accent: '#87661F', soft: '#C9A44C' } },
  steel: { label: 'Azul acero', dark: { accent: '#6FA8D9', soft: '#9CC6EA' }, light: { accent: '#36659A', soft: '#6FA8D9' } },
  emerald: { label: 'Esmeralda', dark: { accent: '#5FB88A', soft: '#8FD4AE' }, light: { accent: '#23714A', soft: '#5FB88A' } },
  rose: { label: 'Rosa', dark: { accent: '#E08FA6', soft: '#F0B8C7' }, light: { accent: '#A84466', soft: '#E08FA6' } },
};
// B: colores de bloque (claros, con tinta encima).
export const FIELDS_B = {
  mint: { label: 'Menta', color: '#B8F5D0' },
  lemon: { label: 'Limón', color: '#FFE27A' },
  sky: { label: 'Cielo', color: '#BFD7FF' },
  peach: { label: 'Durazno', color: '#FFC6B8' },
};
// C: acentos de póster (con texto negro encima).
export const ACCENTS_C = {
  orange: { label: 'Naranja', color: '#FF4A1C' },
  yellow: { label: 'Amarillo', color: '#FFC400' },
  blue: { label: 'Azul', color: '#3DA9FC' },
  pink: { label: 'Rosa', color: '#FF6FAE' },
};

// D: neones con su degradado (la tinta se lee sobre los tres tonos) y, para fondo claro,
// un tono más oscuro del mismo color para textos (≥ 4,5:1) y barras (≥ 3:1).
export const ACCENTS_D = {
  lime: { label: 'Lima', color: '#C6FF3D', grad: ['#D9FF5C', '#9CF54F', '#3DDC6E'], light: { ink: '#587F18', mark: '#719D21' } },
  cyan: { label: 'Cian', color: '#2EF2DC', grad: ['#7CFFEA', '#2EE6E0', '#3DB8FF'], light: { ink: '#137E7A', mark: '#1B9E95' } },
  orange: { label: 'Naranja', color: '#FF7A2E', grad: ['#FFB23D', '#FF7A2E', '#FF4A3D'], light: { ink: '#BC541E', mark: '#E36A28' } },
  magenta: { label: 'Magenta', color: '#FF4FD8', grad: ['#FF8AE2', '#FF4FD8', '#C04BFF'], light: { ink: '#BF37A7', mark: '#EE49CB' } },
};
const gradCss = (g) => `linear-gradient(135deg, ${g[0]} 0%, ${g[1]} 55%, ${g[2]} 100%)`;

// En este orden salen en Ajustes.
export const STYLES = {
  D: { label: 'D · Deportivo', short: 'Deportivo', accentKey: 'accentD', defaultAccent: 'lime' },
  A: { label: 'A · Familia Mis Finanzas', short: 'Mis Finanzas', accentKey: 'accent', defaultAccent: 'gold' },
  B: { label: 'B · Blanco y menta', short: 'Blanco y menta', accentKey: 'accentB', defaultAccent: 'mint' },
  C: { label: 'C · Póster de gym', short: 'Póster de gym', accentKey: 'accentC', defaultAccent: 'orange' },
};
// Opciones de color de cada estilo, con el color a mostrar en la muestra.
export function accentOptions(style, mode) {
  if (style === 'B') return Object.entries(FIELDS_B).map(([k, v]) => ({ key: k, label: v.label, color: v.color }));
  if (style === 'C') return Object.entries(ACCENTS_C).map(([k, v]) => ({ key: k, label: v.label, color: v.color }));
  if (style === 'D') return Object.entries(ACCENTS_D).map(([k, v]) => ({ key: k, label: v.label, color: v.color, bg: gradCss(v.grad) }));
  return Object.entries(ACCENTS).map(([k, v]) => ({ key: k, label: v.label, color: v[mode === 'light' ? 'light' : 'dark'].accent }));
}

const NEUTRALS = {
  A: {
    dark: {
      bg: '#0B0B14', surface: '#14141F', surfaceAlt: '#1B1B29', border: '#2A2A3C', line: '#1B1B29',
      text: '#F1EEE6', muted: '#8C8AA0', accentText: '#191408', danger: '#E39A88',
      shadow: '0 8px 24px rgba(0,0,0,0.45)', scrim: 'rgba(0,0,0,0.6)',
    },
    light: {
      bg: '#F7F5EF', surface: '#FFFFFF', surfaceAlt: '#F0ECE0', border: '#E5E1D6', line: '#F0ECE0',
      text: '#1A1826', muted: '#67657A', accentText: '#FFFFFF', danger: '#A84B36',
      shadow: '0 8px 24px rgba(30,25,15,0.14)', scrim: 'rgba(20,18,30,0.4)',
    },
  },
  B: {
    dark: {
      bg: '#0E0F12', surface: '#0E0F12', surfaceAlt: '#1D1E23', border: '#34353C', line: '#2A2B31',
      text: '#F4F4F6', muted: '#A3A3AD', accentText: '#0B0B10', danger: '#F2A89F',
      shadow: '0 8px 24px rgba(0,0,0,0.5)', scrim: 'rgba(0,0,0,0.6)',
    },
    light: {
      bg: '#FFFFFF', surface: '#FFFFFF', surfaceAlt: '#F3F3F5', border: '#E6E6EA', line: '#E6E6EA',
      text: '#0B0B10', muted: '#5E5E6A', accentText: '#FFFFFF', danger: '#B3261E',
      shadow: '0 8px 24px rgba(11,11,16,0.12)', scrim: 'rgba(11,11,16,0.4)',
    },
  },
  D: {
    dark: {
      bg: '#0A0A0B', surface: '#151618', surfaceAlt: '#212328', border: '#25272B', line: '#24262A',
      text: '#F5F7F2', muted: '#9A9EA6', accentText: '#0A0A0B', danger: '#FF7A6B',
      shadow: '0 8px 24px rgba(0,0,0,0.55)', scrim: 'rgba(0,0,0,0.65)',
      cardBg: 'linear-gradient(180deg, #191A1D 0%, #131416 100%)', cardShadow: 'none',
    },
    light: {
      bg: '#F1F2ED', surface: '#FFFFFF', surfaceAlt: '#ECEDE7', border: '#E4E5DF', line: '#E9EAE4',
      text: '#0A0A0B', muted: '#5B5F66', accentText: '#C6FF3D', danger: '#C0261A',
      shadow: '0 8px 24px rgba(10,10,11,0.12)', scrim: 'rgba(10,10,11,0.4)',
      cardBg: '#FFFFFF', cardShadow: '0 1px 2px rgba(10,10,11,0.04), 0 6px 18px rgba(10,10,11,0.06)',
    },
  },
  C: {
    dark: {
      bg: '#111111', surface: '#1A1A1A', surfaceAlt: '#2A2A2A', border: '#F2F2F2', line: '#333333',
      text: '#FFFFFF', muted: '#B4B4B4', accentText: '#111111', danger: '#FF8A80',
      shadow: '0 8px 24px rgba(0,0,0,0.5)', scrim: 'rgba(0,0,0,0.65)',
    },
    light: {
      bg: '#FFFFFF', surface: '#FFFFFF', surfaceAlt: '#F2F2F2', border: '#111111', line: '#DDDDDD',
      text: '#111111', muted: '#5C5C5C', accentText: '#111111', danger: '#B00020',
      shadow: '0 8px 24px rgba(0,0,0,0.14)', scrim: 'rgba(0,0,0,0.45)',
    },
  },
};

// Forma de cada estilo: tipografía, esquinas, secciones y barra de pestañas.
const SHAPES = {
  A: {
    display: { fontFamily: 'Fraunces, Georgia, serif', fontWeight: 600 },
    displayScale: 1, radius: 18, btnRadius: 12, borderWidth: 1, sections: 'cards', segmented: 'pill',
  },
  B: {
    display: { fontFamily: '"Space Grotesk", Inter, system-ui, sans-serif', fontWeight: 700, letterSpacing: '-0.01em' },
    displayScale: 1.05, radius: 16, btnRadius: 999, borderWidth: 1, sections: 'ruled', segmented: 'underline',
  },
  C: {
    display: { fontFamily: '"Barlow Condensed", "Arial Narrow", Inter, sans-serif', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.01em' },
    displayScale: 1.22, radius: 14, btnRadius: 10, borderWidth: 2, sections: 'cards', segmented: 'pill',
  },
  D: {
    display: { fontFamily: 'Inter, -apple-system, system-ui, sans-serif', fontWeight: 800, letterSpacing: '-0.025em' },
    displayScale: 1.08, radius: 22, btnRadius: 16, borderWidth: 1, sections: 'cards', segmented: 'pill',
  },
};

// Ajuste 'dark' | 'light' | 'system' → modo real. 'system' sigue al iPhone.
export const resolveMode = (setting, systemMode) =>
  (setting === 'light' || setting === 'dark' ? setting : setting === 'system' ? systemMode || 'dark' : 'dark');

export function makeTheme(settings, systemMode) {
  const s = settings || {};
  const style = STYLES[s.style] ? s.style : 'A';
  let fieldBg = null;
  let stops = null;
  let inkOverride = null;
  let markOverride = null;
  let heroShadow = 'none';
  const mode = resolveMode(s.mode, systemMode);
  const n = NEUTRALS[style][mode];
  const shape = SHAPES[style];
  let accent;
  let soft;
  let field = null;
  let accentText = n.accentText;
  if (style === 'A') {
    const a = (ACCENTS[s.accent] || ACCENTS.gold)[mode];
    accent = a.accent;
    soft = a.soft;
  } else if (style === 'B') {
    field = (FIELDS_B[s.accentB] || FIELDS_B.mint).color;
    // En claro los botones son de tinta (el bloque de color va aparte); en oscuro, del color.
    accent = mode === 'light' ? n.text : field;
    accentText = mode === 'light' ? '#FFFFFF' : '#0B0B10';
  } else if (style === 'C') {
    field = (ACCENTS_C[s.accentC] || ACCENTS_C.orange).color;
    accent = field;
  } else {
    // D: en oscuro, botones de neón con tinta; en claro, botones de tinta con el neón encima.
    const a = ACCENTS_D[s.accentD] || ACCENTS_D.lime;
    field = a.color;
    fieldBg = gradCss(a.grad);
    stops = a.grad;
    if (mode === 'dark') {
      accent = a.color;
      heroShadow = `0 14px 36px -14px ${a.grad[2]}AA`;
    } else {
      accent = n.text;
      accentText = a.color;
      inkOverride = a.light.ink;
      markOverride = a.light.mark;
      heroShadow = `0 12px 28px -14px ${a.grad[2]}CC`;
    }
  }
  const accentInk = inkOverride || (contrast(accent, n.surface) >= 4.5 ? accent : n.text);
  const mark = markOverride || (contrast(accent, n.surface) >= 3 ? accent : n.text);
  const fieldText = field ? (contrast(field, '#0B0B10') >= contrast(field, '#FFFFFF') ? '#0B0B10' : '#FFFFFF') : null;
  // Texto suave del bloque: el más suave que aún se lee (≥ 4,5:1) sobre todos sus tonos.
  const fieldRefs = stops || (field ? [field] : []);
  const fieldMuted = field
    ? [0.3, 0.22, 0.15].map((k) => mix(fieldText, field, k)).find((c) => fieldRefs.every((r) => contrast(c, r) >= 4.5)) || fieldText
    : null;
  const statusBar = mode === 'light' ? (style === 'A' ? '#1A1826' : n.text) : null;
  return {
    name: style,
    mode,
    ...n,
    accent,
    accentText,
    accentInk,
    accentSoft: soft || accentInk,
    mark,
    field,
    fieldBg: fieldBg || field,
    fieldText,
    fieldMuted,
    heroShadow,
    // Anillos de progreso (D) y su degradado; en claro el neón no llega a 3:1, va liso.
    rings: style === 'D',
    ringStops: style === 'D' && mode === 'dark' ? stops : null,
    cardBg: n.cardBg || n.surface,
    cardShadow: n.cardShadow || 'none',
    // En iOS la barra de estado de la app instalada siempre pinta la hora en blanco:
    // en modo claro se pone esta franja oscura detrás para que se lea.
    statusBar,
    fontDisplay: shape.display.fontFamily,
    fontBody: 'Inter, -apple-system, system-ui, sans-serif',
    display: shape.display,
    displayScale: shape.displayScale,
    radius: shape.radius,
    btnRadius: shape.btnRadius,
    borderWidth: shape.borderWidth,
    sections: shape.sections,
    segmented: shape.segmented,
    // Barra de pestañas: C la lleva negra, como el póster; D, con una píldora de neón.
    navBg: style === 'C' && mode === 'light' ? '#111111' : n.bg,
    navInk: style === 'C' && mode === 'light' ? '#BDBDBD' : n.muted,
    navActive: style === 'D' ? (mode === 'dark' ? field : n.text) : style === 'B' ? n.text : accent,
    navPill: style === 'B' ? field : style === 'D' ? (mode === 'dark' ? `${field}26` : field) : null,
    navPillInk: style === 'D' && mode === 'dark' ? field : '#0B0B10',
    glow: style === 'A' && mode === 'dark' ? `0 0 2px ${accent}CC, 0 0 10px ${accent}99, 0 0 26px ${accent}70`
      : style === 'D' && mode === 'dark' ? `0 0 22px ${field}55` : 'none',
  };
}

// El tema dentro de un bloque de color (la cifra principal en B y C): todo en tinta.
export function fieldTheme(t) {
  if (!t.field) return t;
  return {
    ...t,
    surface: t.field,
    surfaceAlt: 'rgba(0,0,0,0.09)',
    text: t.fieldText,
    muted: t.fieldMuted,
    border: t.fieldText,
    line: 'rgba(0,0,0,0.14)',
    accent: t.fieldText,
    accentText: t.field,
    accentInk: t.fieldText,
    accentSoft: t.fieldText,
    mark: t.fieldText,
    danger: t.fieldText,
    glow: 'none',
    field: null,
    fieldBg: null,
    heroShadow: 'none',
    ringStops: null,
  };
}

export const ThemeContext = React.createContext(makeTheme(null));
export const useTheme = () => useContext(ThemeContext);
