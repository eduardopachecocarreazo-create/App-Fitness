// Progreso (plan 4.3 y 5.1–5.12): periodos, peso por semanas, tendencia, medidas, índice
// de fuerza, lectura de la recomposición, series por músculo, comida, mantenimiento real
// y pautas. Funciones puras: reciben los datos y `today` ('YYYY-MM-DD').

import { addDays, weekStart, daysBetween, round, parseISO, isoDate, fmtDateLong, fmtNum, BIG_GROUPS, GROUPS } from './data';
import {
  finishedSessions, exerciseById, mainMetric, recordIds, strengthTests, weekSessions, activeSession, STRENGTH_TEST,
} from './workout';
import { bodyFatPct, recentWeight } from './body';
import { dailyTotals, dayTargets, MIN_DAY_KCAL } from './food';

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const kindMap = (data) => new Map(data.exercises.map((e) => [e.id, e.kind]));
const doneSetsBySession = (data) => {
  const m = new Map();
  data.sets.forEach((s) => {
    if (!s.done) return;
    if (!m.has(s.sessionId)) m.set(s.sessionId, []);
    m.get(s.sessionId).push(s);
  });
  return m;
};
// Lunes = 0 … domingo = 6
export const dayOfWeek = (iso) => daysBetween(weekStart(iso), iso);

// ---------- periodos y comparativas (5.5) ----------
export const PERIODS = [
  { value: 'week', label: 'Semana', prev: 'la semana anterior' },
  { value: 'month', label: 'Mes', prev: 'el mes anterior' },
  { value: '3m', label: '3 meses', prev: 'los 3 meses anteriores' },
];
const monthStart = (iso, add = 0) => { const d = parseISO(iso); return isoDate(new Date(d.getFullYear(), d.getMonth() + add, 1)); };

export function periodRange(period, today) {
  if (period === 'week') {
    const from = weekStart(today);
    return { from, to: addDays(from, 6), prevFrom: addDays(from, -7), prevTo: addDays(from, -1) };
  }
  const months = period === '3m' ? 3 : 1;
  const from = monthStart(today, -(months - 1));
  return { from, to: addDays(monthStart(today, 1), -1), prevFrom: monthStart(from, -months), prevTo: addDays(from, -1) };
}

// Entrenos (sin pruebas de fuerza), series, récords, repeticiones y volumen de [from, to].
export function periodStats(data, from, to) {
  const ids = recordIds(data);
  const kinds = kindMap(data);
  const ses = new Set(finishedSessions(data).filter((s) => !s.test && s.date >= from && s.date <= to).map((s) => s.id));
  const sets = data.sets.filter((x) => x.done && ses.has(x.sessionId));
  return {
    sessions: ses.size,
    sets: sets.length,
    records: sets.filter((x) => ids.has(x.id)).length,
    reps: sets.reduce((a, x) => a + (x.reps || 0), 0),
    volume: Math.round(sets.reduce((a, x) => a + (kinds.get(x.exerciseId) === 'weight_reps' ? (x.kg || 0) * (x.reps || 0) : 0), 0)),
  };
}

export function comparePeriods(data, period, today) {
  const r = periodRange(period, today);
  return { range: r, cur: periodStats(data, r.from, r.to), prev: periodStats(data, r.prevFrom, r.prevTo) };
}

// ---------- peso corporal (5.1) ----------
// Media de cada semana (lunes a domingo); una semana sin pesajes queda en null.
export function weeklyWeights(data, today, weeks = 8) {
  const start = weekStart(today);
  return Array.from({ length: weeks }, (_, i) => {
    const from = addDays(start, -7 * (weeks - 1 - i));
    const to = addDays(from, 6);
    const xs = data.bodyweight.filter((b) => b.date >= from && b.date <= to).map((b) => b.kg);
    return { week: from, value: xs.length ? round(mean(xs), 2) : null, n: xs.length };
  });
}

export function weightSummary(data, today) {
  const weeks = weeklyWeights(data, today, 8);
  const thisWeek = weeks[7].value;
  const ago = weeks[3].value;
  return {
    weeks,
    thisWeek,
    lastWeek: weeks[6].value,
    ago4: ago,
    delta: thisWeek != null && ago != null ? round(thisWeek - ago, 1) : null,
  };
}

// Tendencia: la recta que mejor se ajusta a los pesajes de [from, to] (no primero contra último).
export function weightTrend(data, from, to) {
  const pts = data.bodyweight.filter((b) => b.date >= from && b.date <= to);
  if (pts.length < 2) return null;
  const x0 = pts[0].date;
  const xs = pts.map((p) => daysBetween(x0, p.date));
  const ys = pts.map((p) => p.kg);
  const mx = mean(xs);
  const my = mean(ys);
  const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  if (!den) return null;
  const perDay = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / den;
  return { perDay, perWeek: round(perDay * 7, 2), n: pts.length, span: xs[xs.length - 1] };
}

// ---------- medidas ----------
// Última medida de `key` y la de hace unas 4 semanas (al menos 14 días antes).
export function measureChange(data, key, today) {
  const ms = data.measurements.filter((m) => m[key] != null && m.date <= today).sort((a, b) => a.date.localeCompare(b.date));
  if (!ms.length) return null;
  const last = ms[ms.length - 1];
  const target = addDays(last.date, -28);
  const older = ms.filter((m) => daysBetween(m.date, last.date) >= 14);
  if (!older.length) return { last, prev: null, delta: null, days: null };
  const prev = older.reduce((b, m) => (Math.abs(daysBetween(m.date, target)) < Math.abs(daysBetween(b.date, target)) ? m : b));
  return { last, prev, delta: round(last[key] - prev[key], 1), days: daysBetween(prev.date, last.date) };
}

// El cuerpo en una fecha (5.6): últimas medidas hasta ese día y el peso medio de esa semana.
const MEASURE_KEYS = ['waist', 'chest', 'arm', 'thigh', 'neck', 'hip'];
export function bodyAt(data, date) {
  const p = data.profile || {};
  const m = {};
  [...data.measurements].filter((x) => x.date <= date).sort((a, b) => a.date.localeCompare(b.date))
    .forEach((x) => MEASURE_KEYS.forEach((k) => { if (x[k] != null) m[k] = x[k]; }));
  const ws = data.bodyweight.filter((b) => b.date > addDays(date, -7) && b.date <= addDays(date, 3)).map((b) => b.kg);
  const kg = ws.length ? mean(ws) : null;
  const bfRaw = bodyFatPct(p.sex, p.heightCm, m);
  const bf = bfRaw != null ? round(bfRaw, 1) : null;
  const fatKg = bf != null && kg ? round((kg * bf) / 100, 1) : null;
  return {
    whtr: m.waist && p.heightCm ? round(m.waist / p.heightCm, 2) : null,
    bf,
    fatKg,
    leanKg: fatKg != null ? round(kg - fatKg, 1) : null,
  };
}

// ---------- fuerza (5.10) ----------
// Mejor cifra principal de cada ejercicio en [from, to], sin contar las pruebas de fuerza.
function bestByExercise(data, from, to) {
  const kinds = kindMap(data);
  const ses = new Set(finishedSessions(data).filter((s) => !s.test && s.date >= from && s.date <= to).map((s) => s.id));
  const best = new Map();
  data.sets.forEach((x) => {
    if (!x.done || !ses.has(x.sessionId)) return;
    const m = mainMetric(kinds.get(x.exerciseId) || 'reps', x);
    if (m > 0 && m > (best.get(x.exerciseId) || 0)) best.set(x.exerciseId, m);
  });
  return best;
}

// Índice: media del % de cambio de cada ejercicio hecho en los dos periodos (al menos 3).
// Normal: 2 últimas semanas contra hace unas 4. Desde el día 0: contra las 2 primeras.
export function strengthIndex(data, today, sinceStart = false) {
  const recent = bestByExercise(data, addDays(today, -13), today);
  let base;
  if (sinceStart) {
    const s0 = data.profile && data.profile.startDate;
    if (!s0 || daysBetween(s0, today) < 28) return null;
    base = bestByExercise(data, s0, addDays(s0, 13));
  } else {
    base = bestByExercise(data, addDays(today, -41), addDays(today, -28));
  }
  const items = [];
  recent.forEach((now, exerciseId) => {
    const before = base.get(exerciseId);
    if (before) items.push({ exerciseId, before, now, pct: round((now / before - 1) * 100, 1) });
  });
  return { pct: items.length >= 3 ? round(mean(items.map((i) => i.pct)), 1) : null, n: items.length, items };
}

// La mejor marca de cada ejercicio de una prueba de fuerza.
function testResults(data, session) {
  const kinds = kindMap(data);
  const out = {};
  data.sets.filter((x) => x.sessionId === session.id && x.done).forEach((x) => {
    const m = mainMetric(kinds.get(x.exerciseId) || 'reps', x);
    if (m > (out[x.exerciseId] || 0)) out[x.exerciseId] = m;
  });
  return out;
}

// ---------- lectura de la recomposición (5.9) ----------
const weightSignal = (w) => (w == null ? null : w < -0.5 ? 'fast_down' : w < -0.25 ? 'down' : w <= 0.25 ? 'stable' : w <= 0.5 ? 'up_small' : 'up');
const strengthSignal = (si) => (!si || si.pct == null ? null : si.pct >= 2 ? 'up' : si.pct <= -2 ? 'down' : 'flat');

export function recompReading(data, today) {
  const wt = weightTrend(data, addDays(today, -27), today);
  const w = wt && wt.n >= 4 && wt.span >= 10 ? wt.perWeek : null;
  const wSig = weightSignal(w);
  const wc = measureChange(data, 'waist', today);
  const waistFresh = wc && daysBetween(wc.last.date, today) <= 35;
  const waist = waistFresh && wc.delta != null ? wc.delta : null;
  const waSig = waist == null ? null : waist <= -0.5 ? 'down' : waist >= 0.5 ? 'up' : 'stable';
  const si = strengthIndex(data, today);
  const sSig = strengthSignal(si);
  const signals = {
    weight: { value: w, sig: wSig },
    waist: { value: waist, sig: waSig, prevDate: wc && wc.prev ? wc.prev.date : null },
    strength: { value: si ? si.pct : null, sig: sSig, n: si ? si.n : 0 },
  };
  const out = (level, title, text) => ({ level, title, text, signals });

  if ((wSig === 'stable' || wSig === 'down') && waSig === 'down' && (sSig === 'up' || sSig === 'flat')) {
    return out('ok', 'Recomposición en marcha', 'Baja la cintura y la fuerza se mantiene o sube, con el peso casi estable. Sigue así.');
  }
  if (wSig === 'up_small' && waSig === 'stable' && sSig === 'up') {
    return out('ok', 'Ganando músculo', 'El peso sube poco, la cintura no se mueve y la fuerza sube.');
  }
  if (wSig === 'fast_down' && waSig === 'down' && (sSig === 'down' || sSig === 'flat')) {
    return out('warn', 'Puedes estar perdiendo músculo', 'Bajas de peso rápido y la fuerza no sube: come un poco más y revisa la proteína.');
  }
  if ((wSig === 'up_small' || wSig === 'up') && waSig === 'up') {
    return out('warn', 'Estás ganando grasa', 'Suben el peso y la cintura: baja un poco las calorías.');
  }
  if (wSig === 'stable' && waSig === 'stable' && sSig === 'flat'
    && strengthSignal(strengthIndex(data, addDays(today, -7))) === 'flat'
    && strengthSignal(strengthIndex(data, addDays(today, -14))) === 'flat') {
    return out('stuck', 'Estancado', 'Peso, cintura y fuerza llevan semanas igual: revisa la progresión, la proteína y el sueño.');
  }
  const missing = [];
  if (wSig == null) missing.push('Pésate más días: hacen falta al menos 4 pesajes repartidos en 2 semanas.');
  if (waSig == null) {
    missing.push(!wc ? 'Mide tu cintura (Hoy → Medidas).'
      : !waistFresh ? 'Toca una medida nueva de cintura.'
        : 'Vuelve a medir la cintura dentro de unas semanas para comparar.');
  }
  if (sSig == null) missing.push('Entrena unas semanas más: hacen falta 3 ejercicios repetidos para comparar la fuerza.');
  if (missing.length) return { ...out('missing', 'Faltan datos', missing[0]), missing };
  return out('unclear', 'Sin cambios claros todavía', 'Con unas semanas más se verá la tendencia. Mira las tres señales.');
}

// ---------- desde el día 0 ----------
export function sinceStart(data, today) {
  const p = data.profile;
  const s0 = p && p.startDate;
  if (!s0) return null;
  const startW = data.bodyweight.filter((b) => b.date >= s0 && b.date <= addDays(s0, 6)).map((b) => b.kg);
  const nowW = recentWeight(data);
  const ms = [...data.measurements].sort((a, b) => a.date.localeCompare(b.date));
  const firstWaist = ms.find((m) => m.waist != null && m.date >= addDays(s0, -3));
  const lastWaist = [...ms].reverse().find((m) => m.waist != null);
  const fatOf = (m) => (m ? bodyFatPct(p.sex, p.heightCm, m) : null);
  const firstFat = ms.find((m) => m.date >= addDays(s0, -3) && fatOf(m) != null);
  const lastFat = [...ms].reverse().find((m) => fatOf(m) != null);
  const tests = strengthTests(data); // del más reciente al más antiguo
  let test = null;
  if (tests.length >= 2) {
    const first = testResults(data, tests[tests.length - 1]);
    const last = testResults(data, tests[0]);
    test = {
      from: tests[tests.length - 1].date,
      to: tests[0].date,
      items: STRENGTH_TEST.map(({ exerciseId }) => ({ exerciseId, before: first[exerciseId] ?? null, now: last[exerciseId] ?? null }))
        .filter((i) => i.before != null && i.now != null),
    };
  }
  const pair = (a, b) => (a != null && b != null ? { from: a, to: b, delta: round(b - a, 1) } : null);
  return {
    start: s0,
    days: daysBetween(s0, today),
    weight: pair(startW.length ? round(mean(startW), 1) : null, nowW ? nowW.kg : null),
    waist: firstWaist && lastWaist && lastWaist.date > firstWaist.date ? pair(firstWaist.waist, lastWaist.waist) : null,
    bf: firstFat && lastFat && lastFat.date > firstFat.date ? pair(round(fatOf(firstFat), 1), round(fatOf(lastFat), 1)) : null,
    strength: strengthIndex(data, today, true),
    test,
  };
}

// ---------- series por músculo (5.12) ----------
export function setsPerMuscle(data, today) {
  const ses = new Set(weekSessions(data, today).map((s) => s.id));
  const groupOf = new Map(data.exercises.map((e) => [e.id, e.group]));
  const count = {};
  data.sets.forEach((x) => {
    if (!x.done || !ses.has(x.sessionId)) return;
    const g = groupOf.get(x.exerciseId) || 'Cuerpo completo';
    count[g] = (count[g] || 0) + 1;
  });
  return GROUPS.filter((g) => g !== 'Cuerpo completo' || count[g]).map((group) => ({ group, sets: count[group] || 0 }));
}

// ---------- por ejercicio (5.2) ----------
// Ejercicios con series hechas, el último que hiciste primero.
export function exercisesWithHistory(data) {
  const last = new Map();
  const ses = new Map(data.sessions.filter((s) => s.endedAt != null).map((s) => [s.id, s]));
  data.sets.forEach((x) => {
    const s = x.done && ses.get(x.sessionId);
    if (s && (!last.has(x.exerciseId) || s.startedAt > last.get(x.exerciseId))) last.set(x.exerciseId, s.startedAt);
  });
  return [...last.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => exerciseById(data, id)).filter(Boolean);
}

// Por semana: mejor cifra principal, total de repeticiones (o segundos) y volumen.
export function exerciseWeekly(data, exerciseId, today, weeks = 8) {
  const ex = exerciseById(data, exerciseId);
  const kind = ex ? ex.kind : 'reps';
  const ses = new Map(data.sessions.filter((s) => s.endedAt != null).map((s) => [s.id, s]));
  const start = weekStart(today);
  const rows = Array.from({ length: weeks }, (_, i) => ({ week: addDays(start, -7 * (weeks - 1 - i)), value: null, reps: 0, sec: 0, volume: 0 }));
  const first = rows[0].week;
  data.sets.forEach((x) => {
    if (!x.done || x.exerciseId !== exerciseId) return;
    const s = ses.get(x.sessionId);
    if (!s || s.date < first) return;
    const i = Math.floor(daysBetween(first, s.date) / 7);
    if (i < 0 || i >= weeks) return;
    const r = rows[i];
    const m = mainMetric(kind, x);
    if (m > 0 && (r.value == null || m > r.value)) r.value = round(m, 1);
    r.reps += x.reps || 0;
    r.sec += x.sec || 0;
    if (kind === 'weight_reps') r.volume += (x.kg || 0) * (x.reps || 0);
  });
  rows.forEach((r) => { r.volume = Math.round(r.volume); });
  return rows;
}

// Récords recientes de un ejercicio: [{ set, date }], el más nuevo primero.
export function exerciseRecords(data, exerciseId, limit = 4) {
  const ids = recordIds(data);
  const ses = new Map(data.sessions.map((s) => [s.id, s]));
  return data.sets.filter((x) => x.exerciseId === exerciseId && ids.has(x.id))
    .map((set) => ({ set, date: ses.get(set.sessionId)?.date, at: ses.get(set.sessionId)?.startedAt || 0 }))
    .sort((a, b) => b.at - a.at).slice(0, limit);
}

// Ejercicios sin mejorar en sus 3 últimas sesiones (ni la mejor serie ni el total).
export function stuckExercises(data, today) {
  const kinds = kindMap(data);
  const bySes = doneSetsBySession(data);
  const hist = new Map();
  [...finishedSessions(data)].reverse().filter((s) => !s.test).forEach((s) => {
    const per = new Map();
    (bySes.get(s.id) || []).forEach((x) => {
      const kind = kinds.get(x.exerciseId) || 'reps';
      const r = per.get(x.exerciseId) || { best: 0, total: 0 };
      r.best = Math.max(r.best, mainMetric(kind, x));
      r.total += kind === 'weight_reps' ? (x.kg || 0) * (x.reps || 0) : kind === 'time' ? x.sec || 0 : x.reps || 0;
      per.set(x.exerciseId, r);
    });
    per.forEach((r, id) => {
      if (!hist.has(id)) hist.set(id, []);
      hist.get(id).push({ date: s.date, ...r });
    });
  });
  const out = [];
  hist.forEach((arr, id) => {
    if (arr.length < 4 || daysBetween(arr[arr.length - 1].date, today) > 21) return;
    const before = arr.slice(0, -3);
    const best = Math.max(...before.map((x) => x.best));
    const total = Math.max(...before.map((x) => x.total));
    const improved = arr.slice(-3).some((x) => x.best > best + 1e-9 || x.total > total + 1e-9);
    if (!improved) out.push(id);
  });
  return out.map((id) => exerciseById(data, id)).filter(Boolean);
}

// ---------- comida ----------
// Los 7 días anteriores a hoy (hoy aún no ha terminado).
export function foodWeek(data, food, today) {
  const from = addDays(today, -7);
  const days = dailyTotals(food).filter((d) => d.date >= from && d.date < today);
  const full = days.filter((d) => !d.incomplete && d.kcal >= MIN_DAY_KCAL);
  const tg = dayTargets(data, food);
  return {
    logged: days.length,
    full: full.length,
    kcal: full.length ? Math.round(mean(full.map((d) => d.kcal))) : null,
    protein: full.length ? Math.round(mean(full.map((d) => d.protein))) : null,
    proteinTarget: tg.protein,
    proteinMet: tg.protein ? days.filter((d) => d.protein >= tg.protein * 0.9).length : null,
    lowProtein: tg.protein ? days.filter((d) => d.protein < tg.protein * 0.8).length : null,
  };
}

// Mantenimiento real (5.8): 14 días completos y 8 pesajes en los últimos 21 días.
export const MAINT_DAYS = 14;
export const MAINT_WEIGHINS = 8;
export function realMaintenance(data, food, today) {
  const from = addDays(today, -21);
  const to = addDays(today, -1);
  const days = dailyTotals(food).filter((d) => d.date >= from && d.date <= to && !d.incomplete && d.kcal >= MIN_DAY_KCAL);
  const weighIns = data.bodyweight.filter((b) => b.date >= from && b.date <= to).length;
  const wt = weightTrend(data, from, to);
  if (days.length < MAINT_DAYS || weighIns < MAINT_WEIGHINS || !wt) return { ready: false, days: days.length, weighIns };
  const avg = mean(days.map((d) => d.kcal));
  return {
    ready: true,
    kcal: Math.round((avg - wt.perDay * 7700) / 10) * 10,
    avgKcal: Math.round(avg),
    perWeek: wt.perWeek,
    days: days.length,
    weighIns,
  };
}

// Propuesta de objetivo nuevo: solo si difiere más de 100 kcal, como mucho una vez por
// semana, y nunca se aplica sola.
export function targetProposal(data, food, today) {
  const rm = realMaintenance(data, food, today);
  if (!rm.ready) return null;
  const adj = data.profile && data.profile.kcalAdjust != null ? data.profile.kcalAdjust : -10;
  const proposed = Math.round((rm.kcal * (1 + adj / 100)) / 10) * 10;
  const current = dayTargets(data, food).kcal;
  if (current != null && Math.abs(proposed - current) <= 100) return null;
  const s = food.settings;
  if (s.lastTargetUpdate && daysBetween(s.lastTargetUpdate, today) < 7) return null;
  if (s.dismissedTarget && s.dismissedTarget.date && daysBetween(s.dismissedTarget.date, today) < 7) return null;
  return { proposed, current, maintenance: rm.kcal, adj, rm };
}

// ---------- pautas (5.11) ----------
export function backupDaysPending(data, today) {
  const hasData = data.sessions.some((s) => s.endedAt != null) || data.bodyweight.length || data.measurements.length;
  if (!hasData) return null;
  if (!data.settings.lastBackupDate) return Infinity;
  const days = daysBetween(data.settings.lastBackupDate, today);
  return days > 7 ? days : null;
}

const weeksText = (days) => {
  const w = Math.floor(days / 7);
  return w === 1 ? '1 semana' : `${w} semanas`;
};

// [{ id, level: 'warn' | 'info', text, action }] en el orden del plan. `action` dice qué
// botón ofrecer: workout, backup, measure, food, weigh, test.
export function guidelines(data, food, today) {
  const out = [];
  const add = (id, level, text, action = null) => out.push({ id, level, text, action });
  const dow = dayOfWeek(today);

  const act = activeSession(data);
  if (act && act.date < today) add('unfinished', 'warn', `Tienes un entreno sin terminar del ${fmtDateLong(act.date).toLowerCase()}: termínalo o bórralo.`, 'workout');

  const bk = backupDaysPending(data, today);
  if (bk) add('backup', 'warn', bk === Infinity ? 'Aún no has hecho ninguna copia de tus datos.' : `Hace ${bk} días que no haces copia de tus datos.`, 'backup');

  const lastMs = data.measurements.length ? data.measurements[data.measurements.length - 1].date : null;
  if (!lastMs) add('measure', 'info', 'Apunta tus medidas: la cintura y el cuello son tu punto de partida.', 'measure');
  else if (daysBetween(lastMs, today) > 28) add('measure', 'info', `Toca medir y hacer fotos: las últimas medidas son de hace ${weeksText(daysBetween(lastMs, today))}.`, 'measure');

  if (food) {
    const fw = foodWeek(data, food, today);
    if (fw.lowProtein != null && fw.lowProtein >= 3) {
      add('protein', 'warn', `Te está faltando proteína: ${fw.lowProtein} de los últimos 7 días comiste menos del 80 % (${fmtNum(fw.proteinTarget, 0)} g).`, 'food');
    }
  }

  const sug = weekSessions(data, today).length;
  const goal = (data.profile && data.profile.sessionsPerWeek) || 4;
  const left = 7 - dow;
  if (sug < goal && dow >= 2) {
    add('sessions', 'info', `Llevas ${sug} de ${goal} entrenos esta semana; ${left === 1 ? 'te queda hoy' : `te quedan ${left} días`}.`);
  }

  const weighIns = data.bodyweight.filter((b) => b.date > addDays(today, -7) && b.date <= today).length;
  if (weighIns < 4) add('weigh', 'info', `Pésate más días: con 4 o más a la semana la media es fiable (llevas ${weighIns} en 7 días).`, 'weigh');

  if (dow >= 3 && sug > 0) {
    const low = setsPerMuscle(data, today).filter((m) => BIG_GROUPS.includes(m.group) && m.sets < 10);
    if (low.length) add('muscles', 'info', `Pocas series esta semana: ${low.map((m) => `${m.group} ${m.sets}`).join(', ')}. Apunta a 10–20 por músculo.`);
  }

  const stuck = stuckExercises(data, today);
  if (stuck.length) {
    const names = stuck.slice(0, 2).map((e) => e.name);
    add('stuck', 'info', `${names.join(' y ')} ${stuck.length === 1 ? 'lleva' : 'llevan'} 3 sesiones sin mejorar: prueba +1 repetición o descansa más entre series.`);
  }

  const tests = strengthTests(data);
  if (!tests.length && data.profile && data.profile.startDate) add('test', 'info', 'Haz la prueba de fuerza: es tu punto de partida.', 'test');
  else if (tests.length && daysBetween(tests[0].date, today) > 56) add('test', 'info', `Repite la prueba de fuerza: la última fue hace ${weeksText(daysBetween(tests[0].date, today))}.`, 'test');

  const rr = recompReading(data, today);
  if (rr.level === 'warn' || rr.level === 'stuck') add('verdict', 'warn', `${rr.title}: ${rr.text.charAt(0).toLowerCase()}${rr.text.slice(1)}`);

  return out;
}
