// Datos de la app: estructura por defecto, ejercicios precargados y utilidades de fechas
// y números. Ver "plan app fitness.txt", sección 3.

export const STORAGE_KEY = 'fitness_data_v1';
export const DATA_VERSION = 2;

export const KINDS = {
  reps: 'Solo repeticiones',
  weight_reps: 'Peso y repeticiones',
  time: 'Tiempo',
};

// v1.1: grupos por músculo (plan 7.1). Antes eran Empuje / Tirón / Piernas / Core.
export const GROUPS = ['Pecho', 'Espalda', 'Hombros', 'Bíceps', 'Tríceps', 'Cuádriceps', 'Femoral y glúteo', 'Core', 'Cuerpo completo'];
// Grupos grandes: los que la app vigila para las 10–20 series por semana (plan 5.11).
export const BIG_GROUPS = ['Pecho', 'Espalda', 'Cuádriceps', 'Femoral y glúteo'];
const OLD_GROUPS = { Empuje: 'Pecho', 'Tirón': 'Espalda', Piernas: 'Cuádriceps' };

export const LB_KG = 0.45359237;

const R8 = [8, 12];
const R10 = [10, 15];
const R12 = [12, 15];
const seed = (id, name, kind, group, load = 'kg', range = R8) => ({
  id: 'ex_' + id, name, kind, group, custom: false, archived: false,
  load, stepKg: null, repMin: range[0], repMax: range[1],
});

export const SEED_EXERCISES = [
  seed('flexiones', 'Flexiones', 'reps', 'Pecho'),
  seed('flexiones_inclinadas', 'Flexiones inclinadas', 'reps', 'Pecho'),
  seed('fondos_silla', 'Fondos en silla', 'reps', 'Tríceps'),
  seed('press_hombros', 'Press de hombros con mancuernas', 'weight_reps', 'Hombros'),
  seed('press_pecho_suelo', 'Press de pecho en el suelo con mancuernas', 'weight_reps', 'Pecho'),
  seed('remo_mancuerna', 'Remo con mancuerna', 'weight_reps', 'Espalda'),
  seed('curl_biceps', 'Curl de bíceps con mancuernas', 'weight_reps', 'Bíceps', 'kg', R10),
  seed('superman', 'Superman', 'reps', 'Espalda'),
  seed('sentadillas', 'Sentadillas', 'reps', 'Cuádriceps'),
  seed('sentadilla_salto', 'Sentadilla con salto', 'reps', 'Cuádriceps'),
  seed('sentadilla_goblet', 'Sentadilla goblet', 'weight_reps', 'Cuádriceps'),
  seed('sentadilla_bulgara', 'Sentadilla búlgara', 'weight_reps', 'Cuádriceps'),
  seed('zancadas', 'Zancadas', 'reps', 'Cuádriceps'),
  seed('zancada_lateral', 'Zancada lateral', 'weight_reps', 'Cuádriceps'),
  seed('peso_muerto_rumano', 'Peso muerto rumano con mancuernas', 'weight_reps', 'Femoral y glúteo'),
  seed('puente_gluteo', 'Puente de glúteo', 'reps', 'Femoral y glúteo'),
  seed('puente_gluteo_una', 'Puente de glúteo a una pierna', 'reps', 'Femoral y glúteo'),
  seed('sentadilla_pared', 'Sentadilla isométrica en pared', 'time', 'Cuádriceps'),
  seed('plancha', 'Plancha', 'time', 'Core'),
  seed('plancha_lateral', 'Plancha lateral', 'time', 'Core'),
  seed('crunch', 'Abdominales (crunch)', 'reps', 'Core'),
  seed('elevacion_piernas', 'Elevación de piernas', 'reps', 'Core'),
  seed('burpees', 'Burpees', 'reps', 'Cuerpo completo'),
  // v1.1 · máquina multiestación (carga en placas)
  seed('jalon_pecho', 'Jalón al pecho', 'weight_reps', 'Espalda', 'stack'),
  seed('jalon_estrecho', 'Jalón con agarre estrecho', 'weight_reps', 'Espalda', 'stack'),
  seed('remo_polea_baja', 'Remo sentado en polea baja', 'weight_reps', 'Espalda', 'stack'),
  seed('press_pecho_maquina', 'Press de pecho en máquina', 'weight_reps', 'Pecho', 'stack'),
  seed('aperturas_contractor', 'Aperturas en contractor', 'weight_reps', 'Pecho', 'stack', R10),
  seed('triceps_polea_alta', 'Extensión de tríceps en polea alta', 'weight_reps', 'Tríceps', 'stack', R10),
  seed('curl_polea_baja', 'Curl de bíceps en polea baja', 'weight_reps', 'Bíceps', 'stack', R10),
  seed('lateral_polea_baja', 'Elevación lateral en polea baja', 'weight_reps', 'Hombros', 'stack', R10),
  seed('face_pull', 'Face pull en polea alta', 'weight_reps', 'Hombros', 'stack', R12),
  seed('extension_cuadriceps', 'Extensión de cuádriceps', 'weight_reps', 'Cuádriceps', 'stack', R10),
  seed('curl_femoral', 'Curl femoral en máquina', 'weight_reps', 'Femoral y glúteo', 'stack', R10),
  seed('crunch_polea', 'Crunch en polea alta', 'weight_reps', 'Core', 'stack', R10),
  // v1.1 · más mancuernas
  seed('elevaciones_laterales', 'Elevaciones laterales con mancuernas', 'weight_reps', 'Hombros', 'kg', R10),
  seed('pajaros', 'Pájaros con mancuernas', 'weight_reps', 'Hombros', 'kg', R10),
  seed('curl_martillo', 'Curl martillo', 'weight_reps', 'Bíceps', 'kg', R10),
  seed('triceps_sobre_cabeza', 'Extensión de tríceps sobre la cabeza con mancuerna', 'weight_reps', 'Tríceps', 'kg', R10),
  seed('hip_thrust', 'Hip thrust con mancuerna', 'weight_reps', 'Femoral y glúteo'),
];
const SEED_BY_ID = Object.fromEntries(SEED_EXERCISES.map((e) => [e.id, e]));

// v1.1 · perfil (plan 3 y 4.0). null hasta que se hace la bienvenida.
export const DEFAULT_PROFILE = {
  sex: null,                // 'm' | 'f'
  birthDate: null,          // 'YYYY-MM-DD'
  heightCm: null,
  goal: 'recomp',           // 'recomp' | 'cut' | 'bulk' | 'maintain'
  daily: 'sit',             // fuera del entreno: 'sit' | 'stand' | 'physical' (da el factor de actividad)
  sessionsPerWeek: 4,
  startDate: null,          // día 0
  kcalAdjust: -10,          // % sobre el mantenimiento
  proteinPerKg: 2,
};

export const DEFAULT_SETTINGS = {
  style: 'D',               // 'D' Deportivo · 'A' Familia Mis Finanzas · 'B' Blanco y menta · 'C' Póster de gym
  styleVersion: 2,          // 2: ya se pasó al estilo D (una sola vez; luego se respeta lo que elijas)
  accent: 'gold',           // color de acento del estilo A
  accentB: 'mint',          // color del bloque del estilo B
  accentC: 'orange',        // color de acento del estilo C
  accentD: 'lime',          // neón del estilo D
  mode: 'dark',             // 'dark' | 'light' | 'system' (sigue al iPhone)
  logMode: 'list',          // 'list' = lista de series · 'single' = una serie cada vez
  demoLook: 'anat',         // demostraciones: 'anat' = figura blanca · 'line' = líneas blancas
  restSec: 90,              // descanso por defecto
  weightStepKg: 2,          // cuánto suben/bajan los botones de kg (mancuernas)
  stack: { plateLb: 10, plates: 10 },  // columna de la máquina (la placa de arriba no se cuenta)
  cycle: [],                // ids de las rutinas del turno, en orden
  extraRoutineId: null,     // rutina del 5.º día (solo se sugiere como extra)
  lastBackupDate: null,     // 'YYYY-MM-DD'
  onboardingCompleted: false,
};

export const DEFAULT_DATA = {
  version: DATA_VERSION,
  profile: null,
  exercises: SEED_EXERCISES,
  routines: [],
  sessions: [],
  sets: [],
  bodyweight: [],
  measurements: [],
  settings: DEFAULT_SETTINGS,
};

const arr = (v) => (Array.isArray(v) ? v : []);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);

// Ejercicio guardado -> forma actual. Los grupos antiguos pasan a grupos por músculo:
// los precargados toman el suyo por id; los creados por ti, Empuje -> Pecho, etc.
function normalizeExercise(e) {
  const s = SEED_BY_ID[e.id];
  let group = e.group;
  if (!GROUPS.includes(group)) group = (s && !e.custom ? s.group : OLD_GROUPS[group]) || group || 'Cuerpo completo';
  return {
    ...e,
    group,
    load: e.load === 'stack' || e.load === 'kg' ? e.load : (s ? s.load : 'kg'),
    stepKg: e.stepKg ?? null,
    repMin: e.repMin ?? (s ? s.repMin : 8),
    repMax: e.repMax ?? (s ? s.repMax : 12),
  };
}

const MEASURE_KEYS = ['waist', 'chest', 'arm', 'thigh', 'neck', 'hip'];

// Une lo guardado con los valores por defecto y migra versiones anteriores (plan 3.1).
// Añade los ejercicios precargados que falten (por id), para que una versión nueva
// pueda sumar ejercicios sin duplicarlos. Se puede llamar varias veces sin cambiar nada.
export function normalizeData(parsed) {
  const p = obj(parsed) || {};
  const saved = arr(p.exercises).length ? arr(p.exercises) : SEED_EXERCISES;
  const have = new Set(saved.map((e) => e.id));
  const missingSeeds = SEED_EXERCISES.filter((e) => !have.has(e.id));
  const ps = obj(p.settings) || {};
  const profile = obj(p.profile);
  return {
    version: DATA_VERSION,
    profile: profile ? { ...DEFAULT_PROFILE, ...profile } : null,
    exercises: [...saved, ...missingSeeds].map(normalizeExercise),
    routines: arr(p.routines),
    sessions: arr(p.sessions).map((s) => ({ exerciseIds: [], current: 0, feeling: null, notes: '', restEndsAt: null, ...s })),
    sets: arr(p.sets),
    bodyweight: arr(p.bodyweight),
    measurements: arr(p.measurements).map((m) => {
      const out = { ...m };
      MEASURE_KEYS.forEach((k) => { if (out[k] === undefined) out[k] = null; });
      return out;
    }),
    settings: {
      ...DEFAULT_SETTINGS,
      ...ps,
      // Quien venía de antes del estilo D pasa a él una vez (lo pidió el usuario: A se veía plano).
      ...(ps.styleVersion === 2 ? {} : { style: 'D', styleVersion: 2 }),
      stack: { ...DEFAULT_SETTINGS.stack, ...(obj(ps.stack) || {}) },
      cycle: arr(ps.cycle),
      extraRoutineId: ps.extraRoutineId ?? null,
    },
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
export function addDays(iso, n) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return isoDate(d);
}
// Lunes de la semana de esa fecha (semana de lunes a domingo).
export function weekStart(iso) {
  const d = parseISO(iso);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return isoDate(d);
}
// Años cumplidos en `on`.
export function ageOn(birthISO, on = todayISO()) {
  if (!birthISO) return null;
  const b = parseISO(birthISO);
  const t = parseISO(on);
  let age = t.getFullYear() - b.getFullYear();
  if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) age -= 1;
  return age >= 0 && age < 120 ? age : null;
}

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
export const round = (n, dec = 2) => Math.round(n * 10 ** dec) / 10 ** dec;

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
