// Lógica de entrenos, rutinas, ejercicios y medidas. Todas las funciones son puras:
// reciben `data` y devuelven un `data` nuevo, para usarlas con setData(d => fn(d, ...)).

import { uid, todayISO, isoDate, parseISO, fmtNum, fmtSec, round, weekStart, addDays, LB_KG } from './data';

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

// ---------- carga: kg (mancuernas) o placas (máquina) ----------
// En la máquina se anota el número de placas; los kg se calculan (placas × peso de la
// placa) para que gráficos, récords y volumen funcionen igual que con mancuernas.
export const isStack = (ex) => !!ex && ex.kind === 'weight_reps' && ex.load === 'stack';
export const plateKg = (settings) => ((settings && settings.stack && settings.stack.plateLb) || 10) * LB_KG;
export const kgFromPlates = (settings, plates) => (plates == null ? null : round(plates * plateKg(settings), 2));
// Placas de una serie: las guardadas o, si no hay, las que salen de sus kg.
export const platesOf = (pk, s) => (s.plates != null ? s.plates : s.kg != null ? round(s.kg / pk, 2) : null);
// Peso de una placa en kg si el ejercicio va con placas; null si va en kg.
export function unitFor(data, exOrId) {
  const ex = typeof exOrId === 'string' ? exerciseById(data, exOrId) : exOrId;
  return isStack(ex) ? plateKg(data.settings) : null;
}
export const platesText = (n) => (n == null ? '' : `${fmtNum(n, 2)} ${n === 1 ? 'placa' : 'placas'}`);
export const loadValue = (s, pk) => (pk ? platesOf(pk, s) : s.kg);
export const loadText = (v, pk) => (pk ? platesText(v) : `${fmtNum(v)} kg`);

// ---------- rendimientos anteriores ----------
// Las veces anteriores que hiciste un ejercicio (de la más reciente a la más antigua),
// en sesiones terminadas ANTES de `session`. La prueba de fuerza solo se compara con
// otras pruebas de fuerza, y los entrenos normales con entrenos normales.
export function performances(data, exerciseId, session, limit = 2) {
  const before = session ? session.startedAt : Infinity;
  const test = !!(session && session.test);
  const out = [];
  for (const s of finishedSessions(data)) {
    if (s.startedAt >= before || (session && s.id === session.id) || !!s.test !== test) continue;
    const sets = data.sets.filter((x) => x.sessionId === s.id && x.exerciseId === exerciseId && x.done).sort((a, b) => a.n - b.n);
    if (sets.length) {
      out.push({ session: s, sets });
      if (out.length >= limit) break;
    }
  }
  return out;
}

// Última vez que hiciste este ejercicio, en una sesión terminada ANTERIOR a `session`.
export const lastPerformance = (data, exerciseId, session) => performances(data, exerciseId, session, 1)[0] || null;

// ---------- textos de series ----------
// `pk` = peso de la placa si el ejercicio va con placas (unitFor); si no, null.
export function setLabel(kind, s, pk = null) {
  if (!s) return '';
  if (kind === 'time') return fmtSec(s.sec);
  if (kind === 'weight_reps') return `${loadText(loadValue(s, pk), pk)} × ${s.reps ?? ''}`;
  return `${s.reps ?? ''} reps`;
}

// "3 × 10 con 8 kg", "3 × 10 con 3 placas", "3 × 15", "3 × 0:45" o la lista si cambian.
export function describeSets(kind, sets, pk = null) {
  if (!sets || !sets.length) return '';
  const n = sets.length;
  const same = (k) => sets.every((s) => s[k] === sets[0][k]);
  if (kind === 'time') {
    return same('sec') ? `${n} × ${fmtSec(sets[0].sec)}` : sets.map((s) => fmtSec(s.sec)).join(', ');
  }
  if (kind === 'weight_reps') {
    const loads = sets.map((s) => loadValue(s, pk));
    const sameLoad = loads.every((v) => v === loads[0]);
    if (sameLoad && same('reps')) return `${n} × ${sets[0].reps} con ${loadText(loads[0], pk)}`;
    if (sameLoad) return `${sets.map((s) => s.reps).join(', ')} reps con ${loadText(loads[0], pk)}`;
    return sets.map((s, i) => `${fmtNum(loads[i], 2)}×${s.reps}`).join(', ') + (pk ? ' (placas × reps)' : ' (kg × reps)');
  }
  return same('reps') ? `${n} × ${sets[0].reps}` : `${sets.map((s) => s.reps).join(', ')} reps`;
}

// ---------- sugerencia "hoy prueba" (plan 5.3) ----------
const maxOf = (xs) => xs.reduce((m, x) => (x != null && x > m ? x : m), -Infinity);

// Qué probar hoy según las últimas veces. Con peso: progresión doble (subes reps dentro
// del rango y, cuando llegas al máximo en todas las series, subes un paso de peso).
export function progressionFor(data, exerciseId, session) {
  const ex = exerciseById(data, exerciseId);
  if (!ex) return null;
  const [last, prev] = performances(data, exerciseId, session, 2);
  if (!last) return null;
  const at = (n) => last.sets.find((s) => s.n === n) || last.sets[last.sets.length - 1];

  if (ex.kind === 'time') {
    const best = maxOf(last.sets.map((s) => s.sec));
    return {
      mode: best >= 90 ? 'variant' : 'more',
      secFor: (n) => (at(n).sec || 0) + 5,
      text: best >= 90 ? 'Pasas de 1:30: prueba una variante más difícil.' : 'Hoy prueba 5 s más en cada serie.',
    };
  }
  if (ex.kind === 'reps') {
    const best = maxOf(last.sets.map((s) => s.reps));
    return {
      mode: best >= 20 ? 'variant' : 'more',
      repsFor: (n) => (at(n).reps || 0) + 1,
      text: best >= 20
        ? 'Pasas de 20 seguidas: prueba una variante más difícil o un ejercicio con carga.'
        : 'Hoy prueba 1 repetición más en cada serie.',
    };
  }

  const pk = unitFor(data, ex);
  const lv = (s) => loadValue(s, pk);
  const top = maxOf(last.sets.map(lv));
  if (!Number.isFinite(top)) return null;
  const repMin = ex.repMin || 8;
  const repMax = Math.max(repMin, ex.repMax || 12);
  const step = pk ? 1 : ex.stepKg || data.settings.weightStepKg || 2;
  const maxLoad = pk ? data.settings.stack.plates || 10 : Infinity;
  const bestAtTop = (p) => maxOf(p.sets.filter((s) => lv(s) === top).map((s) => s.reps));
  const allMax = last.sets.filter((s) => lv(s) === top).every((s) => (s.reps || 0) >= repMax);
  let mode = 'reps';
  let load = top;
  if (allMax) {
    if (top + step <= maxLoad + 1e-9) { mode = 'up'; load = round(top + step, 2); } else mode = 'ceiling';
  } else if (prev && maxOf(prev.sets.map(lv)) === top && bestAtTop(last) < repMin && bestAtTop(prev) < repMin && top - step > 0) {
    mode = 'down';
    load = round(top - step, 2);
  }
  const repsFor = (n) => {
    if (mode === 'up' || mode === 'down') return repMin;
    const r = at(n).reps || repMin;
    return mode === 'ceiling' ? r : Math.min(r + 1, repMax);
  };
  const lt = loadText(load, pk);
  const text = {
    up: `Hoy prueba ${lt} × ${repMin}: hiciste ${repMax} en todas, toca subir.`,
    down: `Hoy prueba ${lt} × ${repMin}: dos veces por debajo de ${repMin}, baja un paso.`,
    reps: `Hoy prueba ${lt} con 1 repetición más en cada serie (hasta ${repMax}).`,
    ceiling: pk
      ? 'Ya usas toda la columna: baja en 3 s, haz una pausa arriba o hazlo a una mano.'
      : `Hoy repite ${lt} y baja más despacio.`,
  }[mode];
  return { mode, load, pk, repsFor, text };
}

// Valor sugerido para una serie vacía: la sugerencia "hoy prueba" -> objetivo de la
// rutina -> la serie anterior de hoy -> un valor por defecto. Si hoy ya hiciste una
// serie con otro peso, se respeta ese peso.
export function placeholderFor(data, session, set) {
  const ex = exerciseById(data, set.exerciseId);
  const kind = ex ? ex.kind : 'reps';
  const pk = unitFor(data, ex);
  const out = (load, reps, sec) => ({
    kg: kind === 'weight_reps' ? (pk ? kgFromPlates(data.settings, load) : load ?? null) : null,
    plates: pk ? load ?? null : null,
    reps: kind === 'time' ? null : reps ?? null,
    sec: kind === 'time' ? sec ?? null : null,
  });
  // Anotando un entreno ya hecho: lo gris es lo que seguramente hiciste (la serie de
  // arriba o esa misma serie la vez anterior), no lo que tocaría probar hoy.
  if (session.logged) {
    const above = setsOf(data, session.id, set.exerciseId).filter((s) => s.n < set.n && s.done);
    const prev = above[above.length - 1];
    const lastP = lastPerformance(data, set.exerciseId, session);
    const lastSet = lastP ? lastP.sets.find((s) => s.n === set.n) || lastP.sets[lastP.sets.length - 1] : null;
    const tg = set.target || {};
    const first = (...xs) => xs.find((x) => x != null) ?? null;
    return out(
      first(prev && loadValue(prev, pk), lastSet && loadValue(lastSet, pk), tg.kg != null ? (pk ? round(tg.kg / pk, 2) : tg.kg) : null),
      first(prev && prev.reps, lastSet && lastSet.reps, tg.reps, kind === 'weight_reps' ? (ex && ex.repMin) || 10 : 10),
      first(prev && prev.sec, lastSet && lastSet.sec, tg.sec, 30),
    );
  }
  const earlier = setsOf(data, session.id, set.exerciseId).filter((s) => s.n < set.n && s.done);
  const today = earlier[earlier.length - 1];
  const prog = progressionFor(data, set.exerciseId, session);
  if (prog) {
    const load = today && kind === 'weight_reps' ? loadValue(today, pk) : prog.load;
    return out(load, prog.repsFor ? prog.repsFor(set.n) : null, prog.secFor ? prog.secFor(set.n) : null);
  }
  const t = set.target;
  if (t && (t.reps != null || t.kg != null || t.sec != null)) {
    const tLoad = t.kg != null ? (pk ? round(t.kg / pk, 2) : t.kg) : today ? loadValue(today, pk) : null;
    return out(tLoad, t.reps ?? (today ? today.reps : (ex && ex.repMin) || 10), t.sec ?? (today ? today.sec : 30));
  }
  if (today) return out(loadValue(today, pk), today.reps, today.sec);
  return out(null, kind === 'weight_reps' ? (ex && ex.repMin) || 10 : 10, 30);
}

// Valores de una serie: lo escrito o, si falta, lo sugerido (ph = placeholderFor). Con
// placas (pk), los kg salen siempre de las placas.
export function valuesFor(set, ph, pk = null) {
  const v = {
    kg: set.kg ?? ph.kg ?? null, plates: set.plates ?? ph.plates ?? null,
    reps: set.reps ?? ph.reps ?? null, sec: set.sec ?? ph.sec ?? null,
  };
  if (pk) {
    if (set.plates == null && set.kg != null) v.plates = round(set.kg / pk, 2);
    v.kg = v.plates == null ? null : round(v.plates * pk, 2);
  }
  return v;
}

// ¿Están los datos necesarios para dar la serie por hecha?
export function missingFor(kind, v, stack = false) {
  if (kind === 'time') return v.sec == null || v.sec <= 0 ? 'Indica los segundos' : null;
  if (v.reps == null || v.reps <= 0) return 'Indica las repeticiones';
  if (kind === 'weight_reps' && stack && v.plates == null) return 'Indica las placas';
  if (kind === 'weight_reps' && !stack && v.kg == null) return 'Indica los kg';
  return null;
}

// ---------- récords (plan 5.2 y 5.4) ----------
// Cifra principal de una serie: reps, segundos o 1RM estimado (Epley) con peso.
export const mainMetric = (kind, s) =>
  (kind === 'time' ? s.sec || 0 : kind === 'weight_reps' ? (s.kg || 0) * (1 + (s.reps || 0) / 30) : s.reps || 0);

// Series que son récord: en cada sesión, la mejor serie de cada ejercicio si supera
// todo lo anterior (la primera vez no cuenta). Se calcula siempre desde los datos, así
// editar o borrar una serie antigua no deja récords mal marcados.
let recordCache = { sets: null, sessions: null, exercises: null, ids: new Set() };
export function recordIds(data) {
  const c = recordCache;
  if (c.sets === data.sets && c.sessions === data.sessions && c.exercises === data.exercises) return c.ids;
  const kindOf = new Map(data.exercises.map((e) => [e.id, e.kind]));
  const bySession = new Map();
  data.sets.forEach((s) => {
    if (!s.done) return;
    if (!bySession.has(s.sessionId)) bySession.set(s.sessionId, []);
    bySession.get(s.sessionId).push(s);
  });
  const best = new Map();
  const ids = new Set();
  [...data.sessions].sort((a, b) => a.startedAt - b.startedAt).forEach((ses) => {
    const top = new Map();
    (bySession.get(ses.id) || []).forEach((s) => {
      const m = mainMetric(kindOf.get(s.exerciseId) || 'reps', s);
      const cur = top.get(s.exerciseId);
      if (!cur || m > cur.m) top.set(s.exerciseId, { set: s, m });
    });
    top.forEach(({ set, m }, exId) => {
      const prevBest = best.get(exId);
      if (prevBest !== undefined && m > prevBest + 1e-9) ids.add(set.id);
      if (prevBest === undefined || m > prevBest) best.set(exId, m);
    });
  });
  recordCache = { sets: data.sets, sessions: data.sessions, exercises: data.exercises, ids };
  return ids;
}
export const sessionRecords = (data, sessionId) => {
  const ids = recordIds(data);
  return data.sets.filter((s) => s.sessionId === sessionId && ids.has(s.id));
};

// ---------- sesiones ----------
const blankSet = (sessionId, exerciseId, n, target = null, done = false) => ({
  id: uid(), sessionId, exerciseId, n, kg: null, plates: null, reps: null, sec: null, rpe: null, done, isRecord: false, target,
});

const hasValues = (s) => s.kg != null || s.plates != null || s.reps != null || s.sec != null;

// ---------- entreno ya hecho, anotado después (plan 4.2) ----------
// Sin reloj ni descansos. Mientras lo anotas queda "en curso" (si cierras la app, al
// volver sigue ahí) y al guardarlo toma el día que elegiste y la duración que digas.
export const isLogging = (session) => !!session && !!session.logged && session.endedAt == null;

// Inicio y fin: hoy, terminado ahora; otro día, empezado a las 6 de la tarde.
export function loggedTimes(date, minutes, now = Date.now()) {
  const ms = Math.max(1, minutes || 60) * 60000;
  if (date >= isoDate(new Date(now))) return { startedAt: now - ms, endedAt: now };
  const start = parseISO(date);
  start.setHours(18, 0, 0, 0);
  return { startedAt: start.getTime(), endedAt: start.getTime() + ms };
}

export function startLoggedSession(data, { date = todayISO(), routineId = null, fromSessionId = null, id = uid() } = {}, now = Date.now()) {
  const next = startSession(data, { routineId, fromSessionId, id });
  // Mientras lo anotas, la hora solo sirve para saber qué fue "la vez anterior".
  const startedAt = date >= isoDate(new Date(now)) ? now : loggedTimes(date, 60, now).startedAt;
  return updateSession(next, id, { date, startedAt, logged: true });
}

// La serie con lo que falte rellenado con lo gris (así se guarda al anotar después).
export function completeSet(data, session, set) {
  const pk = unitFor(data, set.exerciseId);
  return { ...set, ...valuesFor(set, placeholderFor(data, session, set), pk) };
}

// Series marcadas a las que les falta un dato que no se puede adivinar (p. ej. los kg
// de un ejercicio que nunca has hecho).
export function loggedProblems(data, sessionId) {
  const session = sessionById(data, sessionId);
  if (!session) return [];
  return setsOf(data, sessionId).filter((s) => s.done).map((s) => {
    const ex = exerciseById(data, s.exerciseId);
    const miss = missingFor(ex ? ex.kind : 'reps', completeSet(data, session, s), isStack(ex));
    return miss ? `${ex ? ex.name : 'Ejercicio'}, serie ${s.n}: ${miss.toLowerCase()}` : null;
  }).filter(Boolean);
}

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
  if (values) Object.assign(s, { kg: values.kg ?? null, plates: values.plates ?? null, reps: values.reps ?? null, sec: values.sec ?? null });
  if (isLogging(session)) s.done = hasValues(s);
  return { ...data, sets: [...data.sets, s] };
}

// Al anotar después, escribir en una serie la marca como hecha (y vaciarla, la desmarca).
export const updateSet = (data, setId, patch) => ({
  ...data,
  sets: data.sets.map((s) => {
    if (s.id !== setId) return s;
    const next = { ...s, ...patch };
    if (!('done' in patch) && isLogging(sessionById(data, s.sessionId))) next.done = hasValues(next);
    return next;
  }),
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
// Si se pide, guarda lo hecho como rutina nueva. Un entreno anotado después rellena lo
// que falte en cada serie con lo gris y toma la duración que digas (`minutes`).
export function finishSession(data, sessionId, { feeling = null, notes = '', saveAsRoutine = false, routineName = '', minutes = null } = {}, now = Date.now()) {
  const session = sessionById(data, sessionId);
  if (!session) return data;
  const logged = isLogging(session);
  const kept = data.sets.filter((s) => s.sessionId !== sessionId || s.done)
    .map((s) => (logged && s.sessionId === sessionId ? completeSet(data, session, s) : s));
  const exerciseIds = session.exerciseIds.filter((exId) => kept.some((s) => s.sessionId === sessionId && s.exerciseId === exId));
  const times = logged ? { ...loggedTimes(session.date, minutes, now), loggedMin: minutes || 60 } : { endedAt: now };
  let next = {
    ...data,
    sets: kept,
    sessions: data.sessions.map((s) =>
      s.id === sessionId ? { ...s, exerciseIds, ...times, feeling, notes, restEndsAt: null, current: 0 } : s),
  };
  if (saveAsRoutine && !session.routineId && !session.test) {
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
  const isEmpty = (s) => s.reps == null && s.kg == null && s.sec == null && s.plates == null;
  const sets = data.sets.filter((s) => s.sessionId !== sessionId || !isEmpty(s)).map((s) =>
    (s.sessionId === sessionId ? { ...s, done: true } : s));
  const exerciseIds = session.exerciseIds.filter((exId) => sets.some((s) => s.sessionId === sessionId && s.exerciseId === exId));
  return { ...data, sets, sessions: data.sessions.map((s) => (s.id === sessionId ? { ...s, exerciseIds, current: 0 } : s)) };
}

// ---------- prueba de fuerza (plan 4.0) ----------
export const STRENGTH_TEST = [
  { exerciseId: 'ex_flexiones', how: 'Flexiones: todas las que puedas seguidas, con buena técnica.' },
  { exerciseId: 'ex_plancha', how: 'Plancha: aguanta hasta que no puedas mantener la postura.' },
  { exerciseId: 'ex_sentadillas', how: 'Sentadillas: todas las que puedas en 1 minuto.' },
];
export function startStrengthTest(data, id = uid()) {
  let d = startSession(data, { id });
  d = updateSession(d, id, { routineName: 'Prueba de fuerza', test: true });
  STRENGTH_TEST.forEach(({ exerciseId }) => { if (exerciseById(d, exerciseId)) d = addExerciseToSession(d, id, exerciseId, 1); });
  return updateSession(d, id, { current: 0 });
}
export const strengthTests = (data) => finishedSessions(data).filter((s) => s.test);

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
  settings: {
    ...data.settings,
    cycle: (data.settings.cycle || []).filter((id) => id !== routineId),
    extraRoutineId: data.settings.extraRoutineId === routineId ? null : data.settings.extraRoutineId,
  },
});

// Plan base Torso / Pierna (plan 1 y 5.12). [id del ejercicio sin 'ex_', series, segundos]
export const DEFAULT_PLAN = [
  { name: 'Torso A', items: [['press_pecho_maquina', 4], ['jalon_pecho', 4], ['press_hombros', 3], ['remo_polea_baja', 3], ['triceps_polea_alta', 2], ['curl_polea_baja', 2]] },
  { name: 'Pierna A', items: [['sentadilla_goblet', 4], ['peso_muerto_rumano', 3], ['extension_cuadriceps', 3], ['curl_femoral', 3], ['plancha', 3, 30]] },
  { name: 'Torso B', items: [['press_pecho_suelo', 3], ['aperturas_contractor', 3], ['remo_mancuerna', 3], ['jalon_estrecho', 3], ['elevaciones_laterales', 3], ['curl_martillo', 2]] },
  { name: 'Pierna B', items: [['sentadilla_bulgara', 3], ['hip_thrust', 3], ['curl_femoral', 3], ['extension_cuadriceps', 3], ['crunch_polea', 3]] },
  { name: 'Extra · Hombros, brazos y core', items: [['lateral_polea_baja', 3], ['face_pull', 3], ['curl_biceps', 3], ['triceps_sobre_cabeza', 3], ['elevacion_piernas', 3]] },
];

// Crea las 5 rutinas del plan base y las pone en el turno (la 5.ª como extra).
export function createDefaultPlan(data) {
  const names = new Set(data.routines.map((r) => r.name));
  const now = Date.now();
  const routines = DEFAULT_PLAN.map((p, i) => {
    let name = p.name;
    for (let k = 2; names.has(name); k++) name = `${p.name} (${k})`;
    names.add(name);
    const items = p.items
      .filter(([id]) => exerciseById(data, 'ex_' + id))
      .map(([id, sets, sec]) => ({ exerciseId: 'ex_' + id, sets, targetReps: null, targetKg: null, targetSec: sec ?? null }));
    return { id: uid() + i, name, items, createdAt: now + i };
  });
  return {
    ...data,
    routines: [...data.routines, ...routines],
    settings: { ...data.settings, cycle: routines.slice(0, 4).map((r) => r.id), extraRoutineId: routines[4].id },
  };
}

// ---------- turno de rutinas (plan 5.12) ----------
export const cycleRoutines = (data) => (data.settings.cycle || []).map((id) => routineById(data, id)).filter(Boolean);

// La siguiente rutina del turno: la que va después de la última que hiciste del turno.
export function nextInCycle(data) {
  const cyc = cycleRoutines(data);
  if (!cyc.length) return null;
  const ids = cyc.map((r) => r.id);
  const lastDone = finishedSessions(data).find((s) => ids.includes(s.routineId));
  return lastDone ? cyc[(ids.indexOf(lastDone.routineId) + 1) % cyc.length] : cyc[0];
}

// Entrenos terminados esta semana (lunes a domingo), sin contar la prueba de fuerza.
export function weekSessions(data, today = todayISO()) {
  const from = weekStart(today);
  const to = addDays(from, 6);
  return finishedSessions(data).filter((s) => !s.test && s.date >= from && s.date <= to);
}

// Qué toca hoy: la siguiente del turno y, si ya cumpliste la semana, la extra.
export function todaySuggestion(data, today = todayISO()) {
  const next = nextInCycle(data);
  const extraR = data.settings.extraRoutineId ? routineById(data, data.settings.extraRoutineId) : null;
  const week = weekSessions(data, today);
  const goal = (data.profile && data.profile.sessionsPerWeek) || 4;
  const extraDone = !!extraR && week.some((s) => s.routineId === extraR.id);
  return { next, extra: week.length >= goal && extraR && !extraDone ? extraR : null, done: week.length, goal };
}

// ---------- ejercicios ----------
export function saveExercise(data, ex) {
  const exists = data.exercises.some((e) => e.id === ex.id);
  if (exists) return { ...data, exercises: data.exercises.map((e) => (e.id === ex.id ? { ...e, ...ex } : e)) };
  const created = { id: 'ex_' + uid(), custom: true, archived: false, load: 'kg', stepKg: null, repMin: 8, repMax: 12, ...ex };
  return { ...data, exercises: [...data.exercises, created] };
}
export const exerciseHasHistory = (data, exerciseId) => data.sets.some((s) => s.exerciseId === exerciseId);

// Cambia la columna de la máquina. Si cambia el peso de la placa, los kg de las series
// con placas se recalculan (lo que hiciste fueron placas; los kg salen de ellas).
export function updateStack(data, patch) {
  const settings = { ...data.settings, stack: { ...data.settings.stack, ...patch } };
  const pk = plateKg(settings);
  const stackIds = new Set(data.exercises.filter(isStack).map((e) => e.id));
  return {
    ...data,
    settings,
    sets: data.sets.map((s) => (stackIds.has(s.exerciseId) && s.plates != null ? { ...s, kg: round(s.plates * pk, 2) } : s)),
  };
}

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
  { key: 'waist', label: 'Cintura', help: 'Hombre: a la altura del ombligo. Mujer: en la parte más estrecha.' },
  { key: 'chest', label: 'Pecho', help: 'A la altura de los pezones, con los brazos relajados.' },
  { key: 'arm', label: 'Brazo', help: 'En la parte más ancha, siempre del mismo lado y de la misma forma (relajado o contraído).' },
  { key: 'thigh', label: 'Muslo', help: 'En la parte más ancha, de pie y relajado.' },
  { key: 'neck', label: 'Cuello', help: 'Justo debajo de la nuez, sin apretar la cinta.' },
  { key: 'hip', label: 'Cadera', help: 'En la parte más ancha de los glúteos.' },
];
