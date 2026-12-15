// Datos de la app: estructura por defecto, ejercicios precargados y utilidades de fechas
// y números. Ver "plan app fitness.txt", sección 3.

export const STORAGE_KEY = 'fitness_data_v1';
export const DATA_VERSION = 1;

export const KINDS = {
  reps: 'Solo repeticiones',
  weight_reps: 'Peso y repeticiones',
  time: 'Tiempo',
};

export const GROUPS = ['Piernas', 'Empuje', 'Tirón', 'Core', 'Cuerpo completo'];

const seed = (id, name, kind, group) => ({ id: 'ex_' + id, name, kind, group, custom: false, archived: false });

export const SEED_EXERCISES = [
  seed('flexiones', 'Flexiones', 'reps', 'Empuje'),
  seed('flexiones_inclinadas', 'Flexiones inclinadas', 'reps', 'Empuje'),
  seed('fondos_silla', 'Fondos en silla', 'reps', 'Empuje'),
  seed('press_hombros', 'Press de hombros con mancuernas', 'weight_reps', 'Empuje'),
  seed('press_pecho_suelo', 'Press de pecho en el suelo con mancuernas', 'weight_reps', 'Empuje'),
  seed('remo_mancuerna', 'Remo con mancuerna', 'weight_reps', 'Tirón'),
  seed('curl_biceps', 'Curl de bíceps con mancuernas', 'weight_reps', 'Tirón'),
  seed('superman', 'Superman', 'reps', 'Tirón'),
  seed('sentadillas', 'Sentadillas', 'reps', 'Piernas'),
  seed('sentadilla_salto', 'Sentadilla con salto', 'reps', 'Piernas'),
  seed('sentadilla_goblet', 'Sentadilla goblet', 'weight_reps', 'Piernas'),
  seed('sentadilla_bulgara', 'Sentadilla búlgara', 'weight_reps', 'Piernas'),
  seed('zancadas', 'Zancadas', 'reps', 'Piernas'),
  seed('zancada_lateral', 'Zancada lateral', 'weight_reps', 'Piernas'),
  seed('peso_muerto_rumano', 'Peso muerto rumano con mancuernas', 'weight_reps', 'Piernas'),
  seed('puente_gluteo', 'Puente de glúteo', 'reps', 'Piernas'),
  seed('puente_gluteo_una', 'Puente de glúteo a una pierna', 'reps', 'Piernas'),
  seed('sentadilla_pared', 'Sentadilla isométrica en pared', 'time', 'Piernas'),
  seed('plancha', 'Plancha', 'time', 'Core'),
  seed('plancha_lateral', 'Plancha lateral', 'time', 'Core'),
  seed('crunch', 'Abdominales (crunch)', 'reps', 'Core'),
  seed('elevacion_piernas', 'Elevación de piernas', 'reps', 'Core'),
  seed('burpees', 'Burpees', 'reps', 'Cuerpo completo'),
];

export const DEFAULT_SETTINGS = {
  style: 'A',               // 'A' | 'B' | 'C' (B y C llegan en la fase 3)
  accent: 'gold',           // color de acento del estilo A
  mode: 'dark',             // 'dark' | 'light' | 'system' (sigue al iPhone)
  logMode: 'list',          // 'list' = lista de series · 'single' = una serie cada vez
  restSec: 90,              // descanso por defecto
  weightStepKg: 2,          // cuánto suben/bajan los botones de kg
  lastBackupDate: null,     // 'YYYY-MM-DD'
  onboardingCompleted: false,
};

export const DEFAULT_DATA = {
  version: DATA_VERSION,
  exercises: SEED_EXERCISES,
  routines: [],
  sessions: [],
  sets: [],
  bodyweight: [],
  measurements: [],
  settings: DEFAULT_SETTINGS,
};

const arr = (v) => (Array.isArray(v) ? v : []);

// Une lo guardado con los valores por defecto. Añade los ejercicios precargados que
// falten (por id), para que una versión nueva pueda sumar ejercicios sin duplicarlos.
export function normalizeData(parsed) {
  const p = parsed && typeof parsed === 'object' ? parsed : {};
  const exercises = arr(p.exercises).length ? arr(p.exercises) : SEED_EXERCISES;
  const have = new Set(exercises.map((e) => e.id));
  const missingSeeds = SEED_EXERCISES.filter((e) => !have.has(e.id));
  return {
    version: DATA_VERSION,
    exercises: [...exercises, ...missingSeeds],
    routines: arr(p.routines),
    sessions: arr(p.sessions).map((s) => ({ exerciseIds: [], current: 0, feeling: null, notes: '', restEndsAt: null, ...s })),
    sets: arr(p.sets),
    bodyweight: arr(p.bodyweight),
    measurements: arr(p.measurements),
    settings: { ...DEFAULT_SETTINGS, ...(p.settings || {}) },
  };
}

// ---------- ids ----------
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ---------- fechas (siempre en hora local, nunca toISOString) ----------
export const pad = (n) => String(n).padStart(2, '0');
export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => isoDate(new Date());
export function parseISO(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
export const daysBetween = (fromISO, toISO) => Math.round((parseISO(toISO) - parseISO(fromISO)) / 86400000);

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
export const fmtDateLong = (s) => cap(parseISO(s).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', ''));
export const fmtDateShort = (s) => parseISO(s).toLocaleDateString('es', { day: 'numeric', month: 'short' }).replace('.', '');
export function fmtDateRelative(s) {
  const diff = daysBetween(s, todayISO());
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Ayer';
  if (diff > 1 && diff < 7) return `Hace ${diff} días`;
  return fmtDateShort(s);
}

// ---------- números ----------
// Acepta coma o punto decimal ("72,4" o "72.4"). Vacío o no válido -> null.
export function parseNum(v) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
// "1 serie", "3 series"
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export const fmtNum = (n, max = 1) => (n === null || n === undefined ? '' : Number(n).toLocaleString('es', { maximumFractionDigits: max }));

// 75 -> "1:15"
export function fmtSec(sec) {
  if (sec === null || sec === undefined) return '';
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
}
// Cronómetro: "12:05" o "1:02:05"
export function fmtClock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}
// Duración legible: "45 min" o "1 h 05 min"
export function fmtDuration(ms) {
  const min = Math.max(0, Math.round(ms / 60000));
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${pad(min % 60)} min`;
}
