// Lógica de entrenos, rutinas, ejercicios y medidas. Todas las funciones son puras:
// reciben `data` y devuelven un `data` nuevo, para usarlas con setData(d => fn(d, ...)).

import { uid, todayISO, fmtNum, fmtSec } from './data';

// ---------- lecturas ----------
export const exerciseById = (data, id) => data.exercises.find((e) => e.id === id);
export const routineById = (data, id) => data.routines.find((r) => r.id === id);
export const sessionById = (data, id) => data.sessions.find((s) => s.id === id);
export const activeSession = (data) => data.sessions.find((s) => s.endedAt === null || s.endedAt === undefined);

export const finishedSessions = (data) =>
  data.sessions.filter((s) => s.endedAt !== null && s.endedAt !== undefined).sort((a, b) => b.startedAt - a.startedAt);

export const setsOf = (data, sessionId, exerciseId) =>
  data.sets
    .filter((s) => s.sessionId === sessionId && (!exerciseId || s.exerciseId === exerciseId))
    .sort((a, b) => a.n - b.n);

export const sessionTitle = (data, session) => {
  if (!session) return '';
  const r = session.routineId ? routineById(data, session.routineId) : null;
  return r ? r.name : session.routineName || 'Entreno libre';
};

// Última vez que hiciste este ejercicio, en una sesión terminada ANTERIOR a `session`.
export function lastPerformance(data, exerciseId, session) {
  const before = session ? session.startedAt : Infinity;
  const candidates = finishedSessions(data).filter((s) => s.startedAt < before && (!session || s.id !== session.id));
  for (const s of candidates) {
    const sets = data.sets.filter((x) => x.sessionId === s.id && x.exerciseId === exerciseId && x.done).sort((a, b) => a.n - b.n);
    if (sets.length) return { session: s, sets };
  }
  return null;
}

// ---------- textos de series ----------
export function setLabel(kind, s) {
  if (!s) return '';
  if (kind === 'time') return fmtSec(s.sec);
  if (kind === 'weight_reps') return `${fmtNum(s.kg)} kg × ${s.reps ?? ''}`;
  return `${s.reps ?? ''} reps`;
}

// "3 × 10 con 8 kg", "3 × 15", "3 × 0:45" o la lista si cambian entre series.
export function describeSets(kind, sets) {
  if (!sets || !sets.length) return '';
  const n = sets.length;
  const same = (k) => sets.every((s) => s[k] === sets[0][k]);
  if (kind === 'time') {
    return same('sec') ? `${n} × ${fmtSec(sets[0].sec)}` : sets.map((s) => fmtSec(s.sec)).join(', ');
  }
  if (kind === 'weight_reps') {
    if (same('kg') && same('reps')) return `${n} × ${sets[0].reps} con ${fmtNum(sets[0].kg)} kg`;
    if (same('kg')) return `${sets.map((s) => s.reps).join(', ')} reps con ${fmtNum(sets[0].kg)} kg`;
    return sets.map((s) => `${fmtNum(s.kg)}×${s.reps}`).join(', ') + ' (kg × reps)';
  }
  return same('reps') ? `${n} × ${sets[0].reps}` : `${sets.map((s) => s.reps).join(', ')} reps`;
}

const KIND_DEFAULTS = { reps: { reps: 10 }, weight_reps: { reps: 10, kg: null }, time: { sec: 30 } };

// Valor sugerido para una serie vacía: objetivo de la rutina -> misma serie la última
// vez -> la serie anterior de hoy -> un valor por defecto.
export function placeholderFor(data, session, set) {
  const ex = exerciseById(data, set.exerciseId);
  const kind = ex ? ex.kind : 'reps';
  const pick = (src) => (src ? { kg: src.kg ?? null, reps: src.reps ?? null, sec: src.sec ?? null } : null);
  const t = set.target;
  if (t && (t.reps != null || t.kg != null || t.sec != null)) {
    const last = lastPerformance(data, set.exerciseId, session);
    const prevSame = last ? last.sets.find((s) => s.n === set.n) || last.sets[last.sets.length - 1] : null;
    return {
      kg: t.kg ?? (prevSame ? prevSame.kg : null),
      reps: t.reps ?? (prevSame ? prevSame.reps : KIND_DEFAULTS[kind].reps ?? null),
      sec: t.sec ?? (prevSame ? prevSame.sec : KIND_DEFAULTS[kind].sec ?? null),
    };
  }
  const last = lastPerformance(data, set.exerciseId, session);
  if (last) return pick(last.sets.find((s) => s.n === set.n) || last.sets[last.sets.length - 1]);
  const earlier = setsOf(data, session.id, set.exerciseId).filter((s) => s.n < set.n && s.done);
  if (earlier.length) return pick(earlier[earlier.length - 1]);
  return { kg: null, reps: null, sec: null, ...KIND_DEFAULTS[kind] };
}

// ¿Están los datos necesarios para dar la serie por hecha?
export function missingFor(kind, v) {
  if (kind === 'time') return v.sec == null || v.sec <= 0 ? 'Indica los segundos' : null;
  if (v.reps == null || v.reps <= 0) return 'Indica las repeticiones';
  if (kind === 'weight_reps' && v.kg == null) return 'Indica los kg';
  return null;
}

// ---------- sesiones ----------
const blankSet = (sessionId, exerciseId, n, target = null, done = false) => ({
  id: uid(), sessionId, exerciseId, n, kg: null, reps: null, sec: null, rpe: null, done, isRecord: false, target,
});

export function startSession(data, { routineId = null, fromSessionId = null, id = uid() } = {}) {
  const exerciseIds = [];
  const newSets = [];
  let routineRef = null;
  if (routineId) {
    const r = routineById(data, routineId);
    if (r) {
      routineRef = r.id;
      r.items.forEach((it) => {
        if (!exerciseIds.includes(it.exerciseId)) exerciseIds.push(it.exerciseId);
        const target = { kg: it.targetKg ?? null, reps: it.targetReps ?? null, sec: it.targetSec ?? null };
        for (let n = 1; n <= Math.max(1, it.sets || 1); n++) newSets.push(blankSet(id, it.exerciseId, n, target));
      });
    }
  } else if (fromSessionId) {
    const src = sessionById(data, fromSessionId);
    if (src) {
      routineRef = src.routineId && routineById(data, src.routineId) ? src.routineId : null;
      src.exerciseIds.forEach((exId) => {
        const count = data.sets.filter((s) => s.sessionId === src.id && s.exerciseId === exId && s.done).length;
        if (!count) return;
        exerciseIds.push(exId);
        for (let n = 1; n <= count; n++) newSets.push(blankSet(id, exId, n));
      });
    }
  }
  const session = {
    id, date: todayISO(), startedAt: Date.now(), endedAt: null, routineId: routineRef,
    exerciseIds, current: 0, feeling: null, notes: '', restEndsAt: null,
  };
  return { ...data, sessions: [...data.sessions, session], sets: [...data.sets, ...newSets] };
}

export const updateSession = (data, sessionId, patch) => ({
  ...data,
  sessions: data.sessions.map((s) => (s.id === sessionId ? { ...s, ...patch } : s)),
});

export function addExerciseToSession(data, sessionId, exerciseId, count = 3) {
  const session = sessionById(data, sessionId);
  if (!session) return data;
  const editing = session.endedAt != null;
  let exerciseIds = session.exerciseIds;
  let sets = data.sets;
  if (!exerciseIds.includes(exerciseId)) {
    exerciseIds = [...exerciseIds, exerciseId];
    const fresh = [];
    for (let n = 1; n <= count; n++) fresh.push(blankSet(sessionId, exerciseId, n, null, editing));
    sets = [...sets, ...fresh];
  }
  const current = exerciseIds.indexOf(exerciseId);
  return {
    ...data,
    sets,
    sessions: data.sessions.map((s) => (s.id === sessionId ? { ...s, exerciseIds, current } : s)),
  };
}

export function removeExerciseFromSession(data, sessionId, exerciseId) {
  const session = sessionById(data, sessionId);
  if (!session) return data;
  const exerciseIds = session.exerciseIds.filter((id) => id !== exerciseId);
  return {
    ...data,
    sets: data.sets.filter((s) => !(s.sessionId === sessionId && s.exerciseId === exerciseId)),
    sessions: data.sessions.map((s) =>
      s.id === sessionId ? { ...s, exerciseIds, current: Math.min(s.current, Math.max(0, exerciseIds.length - 1)) } : s),
  };
}

export function moveExercise(data, sessionId, index, dir) {
  const session = sessionById(data, sessionId);
  if (!session) return data;
  const to = index + dir;
  if (to < 0 || to >= session.exerciseIds.length) return data;
  const ids = [...session.exerciseIds];
  [ids[index], ids[to]] = [ids[to], ids[index]];
  let current = session.current;
  if (current === index) current = to; else if (current === to) current = index;
  return updateSession(data, sessionId, { exerciseIds: ids, current });
}

export function addSet(data, sessionId, exerciseId, values = null) {
  const session = sessionById(data, sessionId);
  const existing = setsOf(data, sessionId, exerciseId);
  const last = existing[existing.length - 1];
  const n = existing.length ? Math.max(...existing.map((s) => s.n)) + 1 : 1;
  const s = blankSet(sessionId, exerciseId, n, last ? last.target : null, !!(session && session.endedAt != null));
  if (values) Object.assign(s, { kg: values.kg ?? null, reps: values.reps ?? null, sec: values.sec ?? null });
  return { ...data, sets: [...data.sets, s] };
}

export const updateSet = (data, setId, patch) => ({
  ...data,
  sets: data.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
});

// Borra una serie y renumera las demás de ese ejercicio en esa sesión.
export function removeSet(data, setId) {
  const target = data.sets.find((s) => s.id === setId);
  if (!target) return data;
  const rest = data.sets.filter((s) => s.id !== setId);
  const same = rest
    .filter((s) => s.sessionId === target.sessionId && s.exerciseId === target.exerciseId)
    .sort((a, b) => a.n - b.n);
  const renum = new Map(same.map((s, i) => [s.id, i + 1]));
  return { ...data, sets: rest.map((s) => (renum.has(s.id) ? { ...s, n: renum.get(s.id) } : s)) };
}

export const doneSetsCount = (data, sessionId) => data.sets.filter((s) => s.sessionId === sessionId && s.done).length;

// Termina la sesión: quita series sin marcar y ejercicios sin series hechas.
// Si se pide, guarda lo hecho como rutina nueva.
export function finishSession(data, sessionId, { feeling = null, notes = '', saveAsRoutine = false, routineName = '' } = {}) {
  const session = sessionById(data, sessionId);
  if (!session) return data;
  const kept = data.sets.filter((s) => s.sessionId !== sessionId || s.done);
  const exerciseIds = session.exerciseIds.filter((exId) => kept.some((s) => s.sessionId === sessionId && s.exerciseId === exId));
  let next = {
    ...data,
    sets: kept,
    sessions: data.sessions.map((s) =>
      s.id === sessionId ? { ...s, exerciseIds, endedAt: Date.now(), feeling, notes, restEndsAt: null, current: 0 } : s),
  };
  if (saveAsRoutine && !session.routineId) {
    const routine = routineFromSession(next, sessionId, routineName);
    next = {
      ...next,
      routines: [...next.routines, routine],
      sessions: next.sessions.map((s) => (s.id === sessionId ? { ...s, routineId: routine.id } : s)),
    };
  }
  return next;
}

export function deleteSession(data, sessionId) {
  return {
    ...data,
    sessions: data.sessions.filter((s) => s.id !== sessionId),
    sets: data.sets.filter((s) => s.sessionId !== sessionId),
  };
}

// Al editar un entreno pasado: las series vacías no cuentan.
export function cleanEditedSession(data, sessionId) {
  const session = sessionById(data, sessionId);
  if (!session) return data;
  const isEmpty = (s) => s.reps == null && s.kg == null && s.sec == null;
  const sets = data.sets.filter((s) => s.sessionId !== sessionId || !isEmpty(s)).map((s) =>
    (s.sessionId === sessionId ? { ...s, done: true } : s));
  const exerciseIds = session.exerciseIds.filter((exId) => sets.some((s) => s.sessionId === sessionId && s.exerciseId === exId));
  return { ...data, sets, sessions: data.sessions.map((s) => (s.id === sessionId ? { ...s, exerciseIds, current: 0 } : s)) };
}

// ---------- rutinas ----------
export function routineFromSession(data, sessionId, name) {
  const session = sessionById(data, sessionId);
  const items = session.exerciseIds.map((exId) => {
    const ex = exerciseById(data, exId);
    const sets = setsOf(data, sessionId, exId).filter((s) => s.done);
    const first = sets[0] || {};
    return {
      exerciseId: exId,
      sets: Math.max(1, sets.length),
      targetReps: ex && ex.kind !== 'time' ? first.reps ?? null : null,
      targetKg: ex && ex.kind === 'weight_reps' ? first.kg ?? null : null,
      targetSec: ex && ex.kind === 'time' ? first.sec ?? null : null,
    };
  });
  return { id: uid(), name: name.trim() || 'Mi rutina', items, createdAt: Date.now() };
}

export function saveRoutine(data, routine) {
  const exists = data.routines.some((r) => r.id === routine.id);
  return {
    ...data,
    routines: exists ? data.routines.map((r) => (r.id === routine.id ? routine : r)) : [...data.routines, { ...routine, id: routine.id || uid(), createdAt: Date.now() }],
  };
}

export const deleteRoutine = (data, routineId) => ({
  ...data,
  routines: data.routines.filter((r) => r.id !== routineId),
  // las sesiones hechas con esa rutina conservan su nombre
  sessions: data.sessions.map((s) => {
    if (s.routineId !== routineId) return s;
    const r = routineById(data, routineId);
    return { ...s, routineId: null, routineName: r ? r.name : s.routineName };
  }),
});

// ---------- ejercicios ----------
export function saveExercise(data, ex) {
  const exists = data.exercises.some((e) => e.id === ex.id);
  if (exists) return { ...data, exercises: data.exercises.map((e) => (e.id === ex.id ? { ...e, ...ex } : e)) };
  const created = { id: 'ex_' + uid(), custom: true, archived: false, ...ex };
  return { ...data, exercises: [...data.exercises, created] };
}
export const exerciseHasHistory = (data, exerciseId) => data.sets.some((s) => s.exerciseId === exerciseId);

// ---------- peso corporal y medidas (uno por día: se sobrescribe) ----------
export function setBodyweight(data, date, kg) {
  const rest = data.bodyweight.filter((b) => b.date !== date);
  return { ...data, bodyweight: [...rest, { date, kg }].sort((a, b) => a.date.localeCompare(b.date)) };
}
export const deleteBodyweight = (data, date) => ({ ...data, bodyweight: data.bodyweight.filter((b) => b.date !== date) });

export function setMeasurement(data, entry) {
  const rest = data.measurements.filter((m) => m.date !== entry.date);
  return { ...data, measurements: [...rest, entry].sort((a, b) => a.date.localeCompare(b.date)) };
}
export const deleteMeasurement = (data, date) => ({ ...data, measurements: data.measurements.filter((m) => m.date !== date) });

export const MEASURES = [
  { key: 'waist', label: 'Cintura' },
  { key: 'chest', label: 'Pecho' },
  { key: 'arm', label: 'Brazo' },
  { key: 'thigh', label: 'Muslo' },
];
