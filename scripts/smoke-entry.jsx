// Prueba rápida (npm test): ejercita la lógica de datos y pinta cada pantalla con
// datos de ejemplo para detectar errores antes de abrir la app en el iPhone.

import React from 'react';
import { renderToString } from 'react-dom/server';
import { normalizeData, parseNum, fmtSec, fmtClock, todayISO } from '../src/lib/data';
import * as W from '../src/lib/workout';
import { ThemeContext, makeTheme, resolveMode, fieldTheme, contrast, STYLES, accentOptions } from '../src/ui/theme';
import { AppContext } from '../src/ui/kit';
import Hoy, { LogPastSheet } from '../src/screens/Hoy';
import Historial from '../src/screens/Historial';
import Ajustes from '../src/screens/Ajustes';
import Progreso from '../src/screens/Progreso';
import Workout, { FinishSheet } from '../src/screens/Workout';
import { ExercisePickerSheet, RoutineEditorSheet, BodyweightSheet, MeasurementsSheet, ExercisesSheet, ExerciseEditorSheet } from '../src/screens/sheets';
import Onboarding from '../src/screens/Onboarding';
import { ProfileSheet, CycleSheet } from '../src/screens/perfil';
import * as B from '../src/lib/body';
import { ageOn, weekStart, addDays } from '../src/lib/data';
import * as F from '../src/lib/food';
import * as P from '../src/lib/progress';
import Comida, { TargetSheet } from '../src/screens/Comida';
import { AddFoodSheet, AmountSheet, FoodEditorSheet, RecipeEditorSheet, FoodsSheet } from '../src/screens/food-sheets';
import { readdirSync, readFileSync } from 'node:fs';
import { DEMOS, demoFor } from '../src/lib/demos';
import { PICTOS, pictoFrame } from '../src/lib/pictos';
import { ExerciseDemoSheet } from '../src/screens/demo';

let failures = 0;
const ok = (cond, msg) => { if (cond) console.log('  ok  ', msg); else { failures++; console.log('  FALLO', msg); } };

console.log('Utilidades');
ok(parseNum('72,4') === 72.4 && parseNum('72.4') === 72.4 && parseNum('') === null && parseNum('abc') === null, 'parseNum con coma, punto y vacío');
ok(fmtSec(75) === '1:15' && fmtClock(3723000) === '1:02:03', 'formatos de tiempo');

console.log('Datos por defecto');
let d = normalizeData({});
ok(d.exercises.length === 40, '40 ejercicios precargados (23 + 12 de máquina + 5 de mancuernas)');
ok(normalizeData({ exercises: d.exercises.slice(0, 5) }).exercises.length === 40, 'añade los precargados que falten');
ok(d.profile === null && d.settings.stack.plates === 10 && d.settings.stack.plateLb === 10, 'sin perfil y columna de 10 placas de 10 lb');

console.log('Migración desde la versión 1');
const v1 = {
  version: 1,
  exercises: [
    { id: 'ex_flexiones', name: 'Flexiones', kind: 'reps', group: 'Empuje', custom: false, archived: false },
    { id: 'ex_remo_mancuerna', name: 'Remo con mancuerna', kind: 'weight_reps', group: 'Tirón', custom: false, archived: false },
    { id: 'ex_mio', name: 'Fondos entre sillas', kind: 'reps', group: 'Empuje', custom: true, archived: false },
    { id: 'ex_mio2', name: 'Saltos al cajón', kind: 'reps', group: 'Piernas', custom: true, archived: false },
  ],
  sessions: [], sets: [], bodyweight: [{ date: '2026-12-01', kg: 80 }],
  measurements: [{ date: '2026-12-01', waist: 90, chest: 100, arm: 35, thigh: 58 }],
  settings: { style: 'A', accent: 'steel', logMode: 'single', restSec: 120, weightStepKg: 2.5, lastBackupDate: '2026-12-10', onboardingCompleted: false },
};
const m1 = normalizeData(v1);
const exG = (id) => m1.exercises.find((e) => e.id === id).group;
ok(exG('ex_flexiones') === 'Pecho' && exG('ex_remo_mancuerna') === 'Espalda', 'precargados: grupo nuevo por id');
ok(exG('ex_mio') === 'Pecho' && exG('ex_mio2') === 'Cuádriceps', 'creados por ti: Empuje → Pecho, Piernas → Cuádriceps');
ok(m1.exercises.length === 42, 'conserva los tuyos y añade los nuevos precargados');
ok(m1.measurements[0].neck === null && m1.measurements[0].hip === null && m1.measurements[0].waist === 90, 'medidas antiguas: cuello y cadera vacíos');
ok(m1.settings.accent === 'steel' && m1.settings.restSec === 120 && m1.settings.weightStepKg === 2.5 && m1.settings.cycle.length === 0, 'conserva tus ajustes');
ok(m1.exercises.find((e) => e.id === 'ex_remo_mancuerna').repMax === 12 && m1.exercises.find((e) => e.id === 'ex_mio').load === 'kg', 'rangos y carga por defecto');
ok(JSON.stringify(normalizeData(m1)) === JSON.stringify(m1), 'migrar dos veces no cambia nada');
ok(m1.exercises.find((e) => e.id === 'ex_jalon_pecho').load === 'stack', 'jalón al pecho va con placas');

console.log('Entreno libre');
const s1 = 'ses1';
d = W.startSession(d, { id: s1 });
ok(W.activeSession(d).id === s1, 'sesión activa creada');
d = W.addExerciseToSession(d, s1, 'ex_sentadilla_bulgara', 3);
d = W.addExerciseToSession(d, s1, 'ex_flexiones', 3);
d = W.addExerciseToSession(d, s1, 'ex_plancha', 2);
ok(W.sessionById(d, s1).exerciseIds.length === 3 && W.setsOf(d, s1).length === 8, '3 ejercicios y 8 series');
const bul = W.setsOf(d, s1, 'ex_sentadilla_bulgara');
d = W.updateSet(d, bul[0].id, { kg: 8, reps: 10, done: true });
d = W.updateSet(d, bul[1].id, { kg: 8, reps: 10, done: true });
d = W.updateSet(d, bul[2].id, { kg: 8, reps: 9, done: true });
const fl = W.setsOf(d, s1, 'ex_flexiones');
d = W.updateSet(d, fl[0].id, { reps: 15, done: true });
d = W.updateSet(d, fl[1].id, { reps: 14, done: true });
const pl = W.setsOf(d, s1, 'ex_plancha');
d = W.updateSet(d, pl[0].id, { sec: 45, done: true });
ok(W.missingFor('weight_reps', { kg: null, reps: 10 }) && !W.missingFor('time', { sec: 30 }), 'validación de datos de la serie');
ok(W.placeholderFor(d, W.sessionById(d, s1), fl[2]).reps === 14, 'sugerencia = serie anterior de hoy');
d = W.finishSession(d, s1, { feeling: 4, notes: 'bien', saveAsRoutine: true, routineName: 'Rutina A' });
const fin = W.sessionById(d, s1);
ok(fin.endedAt && fin.feeling === 4 && !W.activeSession(d), 'terminado con sensación');
ok(W.setsOf(d, s1).length === 6, 'las series sin marcar se descartan');
ok(d.routines.length === 1 && d.routines[0].items.length === 3 && fin.routineId === d.routines[0].id, 'guardado como rutina');
ok(d.routines[0].items[0].sets === 3 && d.routines[0].items[0].targetKg === 8 && d.routines[0].items[2].targetSec === 45, 'objetivos de la rutina');
ok(W.describeSets('weight_reps', W.setsOf(d, s1, 'ex_sentadilla_bulgara')) === '10, 10, 9 reps con 8 kg', 'resumen de series');

console.log('Entreno con rutina y "repetir el último"');
const s2 = 'ses2';
d = W.startSession(d, { id: s2, routineId: d.routines[0].id });
ok(W.setsOf(d, s2).length === 6, 'la rutina crea sus series');
const b2 = W.setsOf(d, s2, 'ex_sentadilla_bulgara');
const ph = W.placeholderFor(d, W.sessionById(d, s2), b2[2]);
ok(ph.kg === 8 && ph.reps === 10, 'sugerencia desde el objetivo de la rutina');
const last = W.lastPerformance(d, 'ex_sentadilla_bulgara', W.sessionById(d, s2));
ok(last && last.session.id === s1, '"última vez" encuentra el entreno anterior');
d = W.removeSet(d, b2[0].id);
ok(W.setsOf(d, s2, 'ex_sentadilla_bulgara').map((s) => s.n).join() === '1,2', 'al borrar una serie se renumeran');
d = W.moveExercise(d, s2, 0, 1);
ok(W.sessionById(d, s2).exerciseIds[0] === 'ex_flexiones', 'mover ejercicio');
d = W.deleteSession(d, s2);
ok(!W.sessionById(d, s2) && !d.sets.some((x) => x.sessionId === s2), 'descartar borra sesión y series');
const s3 = 'ses3';
d = W.startSession(d, { id: s3, fromSessionId: s1 });
ok(W.setsOf(d, s3).length === 6, '"repetir el último" copia ejercicios y número de series');

console.log('Entreno ya hecho, anotado después');
const AYER = addDays(todayISO(), -1);
// El entreno anterior (s1) fue hace dos días.
const DAY = 86400000;
let lg = W.deleteSession(d, s3);
lg = { ...lg, sessions: lg.sessions.map((x) => (x.id === s1 ? { ...x, date: addDays(todayISO(), -2), startedAt: x.startedAt - 2 * DAY, endedAt: x.endedAt - 2 * DAY } : x)) };
const lgBase = lg;
{
  lg = W.startLoggedSession(lg, { id: 'lg', date: AYER, fromSessionId: s1 });
  const ls = W.sessionById(lg, 'lg');
  ok(W.activeSession(lg).id === 'lg' && ls.logged && ls.date === AYER && W.setsOf(lg, 'lg').length === 6, 'empieza a anotar: copia los ejercicios del último, con el día elegido');
  ok(!W.finishedSessions(lg).some((x) => x.id === 'lg') && W.isLogging(ls), 'mientras lo anotas sigue abierto (no se pierde si cierras la app)');
  const lb = W.setsOf(lg, 'lg', 'ex_sentadilla_bulgara');
  ok(W.placeholderFor(lg, ls, lb[2]).reps === 9 && W.placeholderFor(lg, ls, lb[0]).kg === 8, 'lo gris es lo de la vez anterior, no "hoy prueba"');
  lg = W.updateSet(lg, lb[0].id, { kg: 10 });
  ok(W.setsOf(lg, 'lg', 'ex_sentadilla_bulgara')[0].done, 'al escribir, la serie se marca sola');
  ok(W.placeholderFor(lg, W.sessionById(lg, 'lg'), lb[1]).kg === 10, 'la serie de abajo sugiere lo que acabas de escribir');
  lg = W.updateSet(lg, lb[1].id, { kg: 10, reps: 8 });
  // Flexiones: la primera con ✓ (lo gris), la segunda se queda vacía.
  const lf = W.setsOf(lg, 'lg', 'ex_flexiones');
  lg = W.updateSet(lg, lf[0].id, { ...W.valuesFor(lf[0], W.placeholderFor(lg, W.sessionById(lg, 'lg'), lf[0])), done: true });
  // Plancha: se escribe y se borra.
  const lp = W.setsOf(lg, 'lg', 'ex_plancha');
  lg = W.updateSet(lg, lp[0].id, { sec: 50 });
  lg = W.updateSet(lg, lp[0].id, { sec: null });
  ok(!W.setsOf(lg, 'lg', 'ex_plancha')[0].done, 'al vaciarla, se desmarca');
  // Un ejercicio que nunca has hecho: sin kg no se puede adivinar.
  lg = W.addExerciseToSession(lg, 'lg', 'ex_remo_mancuerna', 3);
  const lr = W.setsOf(lg, 'lg', 'ex_remo_mancuerna');
  ok(lr.length === 3 && lr.every((x) => !x.done), 'ejercicio nuevo: 3 series vacías');
  lg = W.updateSet(lg, lr[0].id, { reps: 12 });
  ok(W.loggedProblems(lg, 'lg').length === 1 && W.loggedProblems(lg, 'lg')[0].includes('indica los kg'), 'avisa si falta un dato que no se puede adivinar');
  lg = W.updateSet(lg, lr[0].id, { kg: 12 });
  lg = W.addSet(lg, 'lg', 'ex_remo_mancuerna', { kg: 12, reps: 10 });
  ok(W.loggedProblems(lg, 'lg').length === 0 && W.setsOf(lg, 'lg', 'ex_remo_mancuerna')[3].done, '"copiar anterior" también cuenta como hecha');
  ok(JSON.stringify(normalizeData(JSON.parse(JSON.stringify(lg)))) === JSON.stringify(normalizeData(lg)) && normalizeData(lg).sessions.find((x) => x.id === 'lg').logged, 'se guarda y se recupera igual');
  const lgDone = W.finishSession(lg, 'lg', { minutes: 50, feeling: 4 });
  const lf2 = W.sessionById(lgDone, 'lg');
  const kept = W.setsOf(lgDone, 'lg');
  ok(!W.activeSession(lgDone) && lf2.endedAt - lf2.startedAt === 50 * 60000 && new Date(lf2.startedAt).getHours() === 18 && lf2.date === AYER,
    'guardado: el día elegido, 50 minutos');
  ok(kept.length === 5 && kept.every((x) => x.done) && lf2.exerciseIds.length === 3 && !lf2.exerciseIds.includes('ex_plancha'), 'solo las series anotadas; la plancha vacía se quita');
  ok(W.describeSets('weight_reps', W.setsOf(lgDone, 'lg', 'ex_sentadilla_bulgara')) === '10, 8 reps con 10 kg' && W.setsOf(lgDone, 'lg', 'ex_flexiones')[0].reps === 15,
    'lo que faltaba se rellena con lo gris (10 kg × 10, flexiones 15)');
  ok(W.finishedSessions(lgDone)[0].id === 'lg' && W.finishedSessions(lgDone)[1].id === s1, 'queda en su sitio por fecha (ayer va después de anteayer)');
  // Hoy: termina ahora y empezó hace lo que dijiste.
  const NOW = Date.now();
  let lt = W.startLoggedSession(lgBase, { id: 'lt', routineId: d.routines[0].id }, NOW);
  lt = W.updateSet(lt, W.setsOf(lt, 'lt', 'ex_flexiones')[0].id, { reps: 20 });
  lt = W.finishSession(lt, 'lt', { minutes: 45 }, NOW);
  const lts = W.sessionById(lt, 'lt');
  ok(lts.endedAt === NOW && lts.startedAt === NOW - 45 * 60000 && lts.date === todayISO() && lts.routineId === d.routines[0].id, 'hoy: con tu rutina, termina ahora y dura 45 min');
  ok(W.lastPerformance(lt, 'ex_flexiones', null).sets[0].reps === 20, 'cuenta como la última vez para el próximo entreno');
}

console.log('Peso y medidas');
d = W.setBodyweight(d, todayISO(), 72.4);
d = W.setBodyweight(d, todayISO(), 72.1);
ok(d.bodyweight.length === 1 && d.bodyweight[0].kg === 72.1, 'un peso por día (se sobrescribe)');
d = W.setMeasurement(d, { date: todayISO(), waist: 81, chest: 96.5, arm: null, thigh: 55.5 });
ok(d.measurements.length === 1, 'medidas guardadas');

console.log('Copia de seguridad');
const round = normalizeData(JSON.parse(JSON.stringify(d)));
ok(round.sessions.length === d.sessions.length && round.sets.length === d.sets.length, 'ida y vuelta por JSON sin pérdidas');

console.log('Modo claro y oscuro');
ok(makeTheme(normalizeData({}).settings).mode === 'dark', 'por defecto, oscuro (como hasta ahora)');
ok(makeTheme({ mode: 'light' }).bg === '#F7F5EF' && makeTheme({ mode: 'light' }).statusBar, 'claro: fondo claro y franja tras la barra de estado');
ok(resolveMode('system', 'light') === 'light' && resolveMode('system', 'dark') === 'dark', '"Sistema" sigue al iPhone');
ok(makeTheme({ mode: 'light', accent: 'rose' }).accent === '#A84466', 'acento en su tono para fondo claro');

console.log('Estilos B y C');
{
  const bl = makeTheme({ style: 'B', mode: 'light' });
  ok(bl.name === 'B' && bl.field === '#B8F5D0' && bl.accentInk === bl.text, 'B claro: bloque menta y acento en tinta');
  ok(makeTheme({ style: 'B', mode: 'dark', accentB: 'lemon' }).field === '#FFE27A', 'B oscuro: color del bloque elegido');
  const cl = makeTheme({ style: 'C', mode: 'light' });
  ok(cl.mark === '#FF4A1C' && cl.accentInk === cl.text, 'C claro: naranja en barras, tinta en textos (el naranja no llega a 4,5:1)');
  ok(makeTheme({ style: 'C', mode: 'light', accentC: 'yellow' }).mark === cl.text, 'C claro con amarillo: las barras pasan a tinta');
  ok(makeTheme({ style: 'Z' }).name === 'A', 'estilo desconocido → A');
  const dd = makeTheme({ style: 'D', mode: 'dark' });
  ok(dd.accent === '#C6FF3D' && dd.fieldBg.startsWith('linear-gradient') && dd.rings && dd.ringStops, 'D oscuro: lima, degradado y anillos');
  const dl = makeTheme({ style: 'D', mode: 'light' });
  ok(dl.accent === dl.text && dl.accentText === '#C6FF3D' && dl.accentInk === '#587F18' && !dl.ringStops, 'D claro: botones de tinta con neón y verde oscuro para textos');
  ok(normalizeData({}).settings.style === 'D', 'D es el estilo por defecto');
  ok(normalizeData({ settings: { style: 'A', mode: 'light' } }).settings.style === 'D', 'quien venía con A pasa a D una vez');
  ok(normalizeData({ settings: { style: 'B', styleVersion: 2 } }).settings.style === 'B', 'después se respeta el estilo elegido');
  ok(fieldTheme(makeTheme({})).field == null && fieldTheme(bl).text === bl.fieldText, 'fieldTheme: tinta dentro del bloque');
  const bad = [];
  ['A', 'B', 'C', 'D'].forEach((style) => ['dark', 'light'].forEach((mode) => accentOptions(style, mode).forEach((o) => {
    const th = makeTheme({ style, mode, [STYLES[style].accentKey]: o.key });
    const tag = `${style} ${mode} ${o.key}`;
    const need = (a, b, min, what) => { if (contrast(a, b) < min) bad.push(`${tag}: ${what} ${contrast(a, b).toFixed(2)}`); };
    need(th.text, th.surface, 7, 'texto'); need(th.muted, th.surface, 4.5, 'texto suave'); need(th.muted, th.bg, 4.5, 'texto suave en fondo');
    need(th.accentInk, th.surface, 4.5, 'acento como texto'); need(th.mark, th.surface, 3, 'barras');
    need(th.accentText, th.accent, 4.5, 'texto del botón');
    if (th.field) { need(th.fieldText, th.field, 4.5, 'texto del bloque'); need(th.fieldMuted, th.field, 4.5, 'texto suave del bloque'); }
    // Los tres tonos del degradado de D también tienen que leerse con la tinta.
    ((th.fieldBg || "").match(/#[0-9A-Fa-f]{6}/g) || []).forEach((g) => { need(th.fieldText, g, 4.5, `texto sobre ${g}`); need(th.fieldMuted, g, 4.5, `texto suave sobre ${g}`); });
    if (th.ringStops) th.ringStops.forEach((g) => need(g, th.surface, 3, `anillo ${g}`));
    if (th.navPill && th.navPill.length === 7) need(th.navPillInk, th.navPill, 4.5, 'icono en la píldora');
    if (th.navActive) need(th.navActive, th.navBg, 3, 'pestaña activa');
    need(th.navInk, th.navBg, 4.5, 'pestañas');
  })));
  ok(!bad.length, `contrastes de los 4 estilos × 2 modos × 4 colores${bad.length ? ` → ${bad.join(' · ')}` : ''}`);
}

// Entreno terminado con fecha y hora fijas: [ejercicio, [[carga, reps], ...]]. La carga
// son placas si el ejercicio va con placas, kg si no; en 'time' son los segundos.
let clock = Date.now() - 90 * 86400000;
function doSession(data, id, entries, extra = {}) {
  let x = W.startSession(data, { id, routineId: extra.routineId || null });
  clock += 86400000;
  x = W.updateSession(x, id, { startedAt: clock, date: extra.date || '2026-12-01', ...(extra.test ? { test: true } : {}) });
  entries.forEach(([exId, sets]) => {
    const ex = W.exerciseById(x, exId);
    if (!W.sessionById(x, id).exerciseIds.includes(exId)) x = W.addExerciseToSession(x, id, exId, sets.length);
    W.setsOf(x, id, exId).forEach((s, i) => {
      const [load, reps] = sets[i] || sets[sets.length - 1];
      const patch = ex.kind === 'time' ? { sec: load } : ex.kind === 'reps' ? { reps: load } : W.isStack(ex)
        ? { plates: load, kg: W.kgFromPlates(x.settings, load), reps } : { kg: load, reps };
      x = W.updateSet(x, s.id, { ...patch, done: true });
    });
  });
  return W.finishSession(x, id, {});
}

console.log('Máquina (placas)');
let m = normalizeData({});
ok(Math.abs(W.plateKg(m.settings) - 4.5359) < 0.001, 'una placa de 10 lb = 4,54 kg');
m = doSession(m, 'j1', [['ex_jalon_pecho', [[3, 10], [3, 10], [3, 9]]]]);
const j1 = W.setsOf(m, 'j1', 'ex_jalon_pecho');
ok(j1[0].plates === 3 && j1[0].kg === 13.61, '3 placas se guardan con sus kg (13,61)');
ok(W.describeSets('weight_reps', j1, W.unitFor(m, 'ex_jalon_pecho')) === '10, 10, 9 reps con 3 placas', 'resumen en placas');
ok(W.missingFor('weight_reps', { plates: null, kg: null, reps: 10 }, true) === 'Indica las placas', 'con placas pide placas');
const m15 = W.updateStack(m, { plateLb: 15 });
ok(W.setsOf(m15, 'j1', 'ex_jalon_pecho')[0].kg === 20.41, 'cambiar el peso de la placa recalcula los kg');

console.log('Progresión doble');
let pg = W.progressionFor(m, 'ex_jalon_pecho', null);
ok(pg.mode === 'reps' && pg.load === 3 && pg.repsFor(3) === 10 && pg.repsFor(1) === 11, 'sin llegar al máximo: mismo peso y +1 rep');
m = doSession(m, 'j2', [['ex_jalon_pecho', [[3, 12], [3, 12], [3, 12]]]]);
pg = W.progressionFor(m, 'ex_jalon_pecho', null);
ok(pg.mode === 'up' && pg.load === 4 && pg.repsFor(1) === 8, '12 en todas: sube una placa y vuelve a 8');
const s3ses = 'j3';
m = W.startSession(m, { id: s3ses });
m = W.addExerciseToSession(m, s3ses, 'ex_jalon_pecho', 3);
const ph3 = W.placeholderFor(m, W.sessionById(m, s3ses), W.setsOf(m, s3ses, 'ex_jalon_pecho')[0]);
ok(ph3.plates === 4 && ph3.reps === 8 && ph3.kg === 18.14, 'la sugerencia rellena las series (4 placas × 8)');
m = W.deleteSession(m, s3ses);
let top = doSession(normalizeData({}), 't1', [['ex_jalon_pecho', [[10, 12], [10, 12]]]]);
ok(W.progressionFor(top, 'ex_jalon_pecho', null).mode === 'ceiling', 'con las 10 placas: techo de la máquina');
let dn = doSession(normalizeData({}), 'd1', [['ex_remo_mancuerna', [[20, 6], [20, 5]]]]);
dn = doSession(dn, 'd2', [['ex_remo_mancuerna', [[20, 7], [20, 6]]]]);
pg = W.progressionFor(dn, 'ex_remo_mancuerna', null);
ok(pg.mode === 'down' && pg.load === 18, 'dos veces por debajo de 8: baja un paso (2 kg)');
let up = doSession(normalizeData({}), 'u1', [['ex_remo_mancuerna', [[20, 12], [20, 12]]]]);
ok(W.progressionFor(up, 'ex_remo_mancuerna', null).load === 22, 'mancuernas: sube 2 kg');
up = W.saveExercise(up, { id: 'ex_remo_mancuerna', stepKg: 2.5 });
ok(W.progressionFor(up, 'ex_remo_mancuerna', null).load === 22.5, 'subida propia del ejercicio (2,5 kg)');
let bw = doSession(normalizeData({}), 'b1', [['ex_flexiones', [[22], [18]]]]);
pg = W.progressionFor(bw, 'ex_flexiones', null);
ok(pg.mode === 'variant' && pg.repsFor(2) === 19, 'propio peso: +1 rep y, pasadas 20, variante más difícil');

console.log('Récords');
let rc = doSession(normalizeData({}), 'r1', [['ex_remo_mancuerna', [[20, 10]]]]);
ok(W.recordIds(rc).size === 0, 'la primera vez no es récord');
rc = doSession(rc, 'r2', [['ex_remo_mancuerna', [[20, 11], [20, 12]]]]);
const r2 = W.setsOf(rc, 'r2', 'ex_remo_mancuerna');
ok(W.recordIds(rc).has(r2[1].id) && !W.recordIds(rc).has(r2[0].id), 'récord: la mejor serie del día, si supera lo anterior');
ok(W.sessionRecords(rc, 'r2').length === 1, 'un récord en el resumen');
rc = W.updateSet(rc, r2[1].id, { reps: 9 });
rc = W.updateSet(rc, r2[0].id, { reps: 9 });
ok(W.recordIds(rc).size === 0, 'al corregir una serie, los récords se recalculan');

console.log('Plan Torso / Pierna y turno');
let plan = W.createDefaultPlan(normalizeData({}));
ok(plan.routines.length === 5 && plan.settings.cycle.length === 4 && plan.settings.extraRoutineId === plan.routines[4].id, '5 rutinas: 4 en el turno y 1 extra');
ok(plan.routines.every((r) => r.items.length >= 5), 'cada rutina tiene sus ejercicios');
const vol = {};
plan.routines.slice(0, 4).forEach((r) => r.items.forEach((it) => {
  const g = W.exerciseById(plan, it.exerciseId).group;
  vol[g] = (vol[g] || 0) + it.sets;
}));
ok(['Pecho', 'Espalda', 'Cuádriceps', 'Femoral y glúteo'].every((g) => vol[g] >= 10), `grupos grandes con 10+ series por semana (${JSON.stringify(vol)})`);
ok(W.nextInCycle(plan).name === 'Torso A', 'empieza por Torso A');
const today = todayISO();
plan = doSession(plan, 'c1', [], { routineId: plan.settings.cycle[0], date: today });
ok(W.nextInCycle(plan).name === 'Pierna A', 'después de Torso A toca Pierna A');
plan = doSession(plan, 'c2', [], { routineId: plan.settings.cycle[3], date: today });
ok(W.nextInCycle(plan).name === 'Torso A', 'después de Pierna B vuelve a Torso A');
ok(W.todaySuggestion(plan, today).done === 2 && !W.todaySuggestion(plan, today).extra, '2 de 4 esta semana: sin extra');
plan = doSession(plan, 'c3', [], { routineId: plan.settings.cycle[1], date: today });
plan = doSession(plan, 'c4', [], { routineId: plan.settings.cycle[2], date: today });
ok(W.todaySuggestion(plan, today).extra && W.todaySuggestion(plan, today).extra.id === plan.settings.extraRoutineId, 'semana cumplida: sugiere la extra');
ok(W.weekSessions(plan, addDays(weekStart(today), 7)).length === 0, 'la semana siguiente empieza en 0');
const pl2 = W.deleteRoutine(plan, plan.settings.cycle[0]);
ok(pl2.settings.cycle.length === 3, 'borrar una rutina la quita del turno');
ok(W.createDefaultPlan(plan).routines.some((r) => r.name === 'Torso A (2)'), 'crear el plan otra vez no repite nombres');

console.log('Prueba de fuerza');
let ft = W.startStrengthTest(normalizeData({}), 'ft1');
ok(W.sessionById(ft, 'ft1').test && W.sessionById(ft, 'ft1').exerciseIds.length === 3 && W.setsOf(ft, 'ft1').length === 3, '3 ejercicios, una serie cada uno');
ok(W.sessionTitle(ft, W.sessionById(ft, 'ft1')) === 'Prueba de fuerza', 'se llama "Prueba de fuerza"');
ft = W.deleteSession(ft, 'ft1');
ft = doSession(ft, 'ft2', [['ex_flexiones', [[30]]]], { test: true });
ft = doSession(ft, 'n1', [['ex_flexiones', [[12], [10]]]]);
ok(W.lastPerformance(ft, 'ex_flexiones', null).session.id === 'n1', 'los entrenos normales no se comparan con la prueba');
ok(W.lastPerformance(ft, 'ex_flexiones', { id: 'x', startedAt: Infinity, test: true }).session.id === 'ft2', 'la prueba se compara con la prueba anterior');
ok(W.strengthTests(ft).length === 1 && W.weekSessions(ft, '2026-12-01').every((s) => !s.test), 'la prueba no cuenta como entreno de la semana');

console.log('Cuerpo y objetivos');
ok(ageOn('1990-06-15', '2026-12-15') === 36 && ageOn('1990-12-16', '2026-12-15') === 35, 'edad cumplida');
const bf = B.bodyFatPct('m', 175, { waist: 85, neck: 38 });
ok(Math.abs(bf - 16.9) < 0.3, `% de grasa hombre ≈ 16,9 (${bf})`);
ok(B.bodyFatPct('f', 165, { waist: 75, neck: 32 }) === null && B.bodyFatPct('f', 165, { waist: 75, neck: 32, hip: 98 }) > 15, 'mujer: necesita cadera');
ok(B.activityFactor({ sessionsPerWeek: 4, daily: 'sit' }) === 1.55 && B.activityFactor({ sessionsPerWeek: 5, daily: 'stand' }) === 1.725, 'factor de actividad');
const prof = { sex: 'm', birthDate: '1994-01-01', heightCm: 175, goal: 'recomp', daily: 'sit', sessionsPerWeek: 4, kcalAdjust: -10, proteinPerKg: 2 };
const ft2 = B.foodTargets(prof, 80, 32);
ok(ft2.maintenance === 2700 && ft2.kcal === 2430 && ft2.protein === 160, `calorías y proteína (${ft2.maintenance} → ${ft2.kcal} kcal, ${ft2.protein} g)`);
ok(ft2.fat >= 64 && ft2.carbs > 0 && Math.abs(ft2.protein * 4 + ft2.fat * 9 + ft2.carbs * 4 - ft2.kcal) < 10, 'los macros suman las calorías');
let bd = { ...normalizeData({}), profile: prof };
bd = W.setBodyweight(bd, '2026-12-08', 80.4);
bd = W.setBodyweight(bd, '2026-12-10', 79.6);
bd = W.setBodyweight(bd, '2026-12-01', 82);
bd = W.setMeasurement(bd, { date: '2026-12-01', waist: 88, neck: 38 });
bd = W.setMeasurement(bd, { date: '2026-12-10', waist: 86, chest: 100 });
const st = B.bodyStats(bd, '2026-12-15');
ok(st.weight.kg === 80 && st.weight.n === 2, 'peso medio de los últimos 7 días con datos');
ok(st.measures.waist === 86 && st.measures.neck === 38, 'última medida de cada tipo');
ok(st.whtr === 0.49 && st.bf != null && st.fatKg != null && st.leanKg != null && st.kcal != null, 'cintura/estatura, % de grasa, grasa y magro');
ok(B.bodyStats(normalizeData({})).missing.length === 4, 'sin perfil: dice qué falta');

console.log('Comida: alimentos precargados');
let fd = F.normalizeFood({});
ok(fd.foods.length >= 100 && fd.recipes.length === 48, `${fd.foods.length} alimentos y ${fd.recipes.length} recetas precargados`);
ok(new Set(fd.foods.map((x) => x.id)).size === fd.foods.length && new Set(fd.recipes.map((x) => x.id)).size === fd.recipes.length, 'ids sin repetir');
const badMacros = fd.foods.filter((x) => {
  const est = x.protein * 4 + x.carbs * 4 + x.fat * 9;
  return Math.abs(est - x.kcal) > Math.max(30, x.kcal * 0.2);
});
ok(!badMacros.length, `las calorías cuadran con los macros${badMacros.length ? ': revisar ' + badMacros.map((x) => `${x.name} (${x.kcal} vs ${Math.round(x.protein * 4 + x.carbs * 4 + x.fat * 9)})`).join(', ') : ''}`);
ok(fd.foods.every((x) => x.portions.every((q) => q.label && q.g > 0)) && fd.foods.every((x) => x.unit === 'g' || x.unit === 'ml'), 'porciones y unidades válidas');
ok(fd.recipes.every((r) => r.items.length && r.items.every((it) => F.foodById(fd, it.foodId))), 'las recetas usan alimentos que existen');
ok(JSON.stringify(F.normalizeFood(JSON.parse(JSON.stringify(fd)))) === JSON.stringify(fd), 'normalizar dos veces no cambia nada');
const pech = F.foodById(fd, 'fd_pechuga_cruda');
ok(F.foodValues(pech, 150).kcal === 180 && F.foodValues(pech, 150).protein === 33.8, 'pechuga cruda 150 g: 180 kcal y 33,8 g de proteína');

console.log('Comida: sopas');
{
  const sopas = fd.recipes.filter((r) => F.matchesSearch(r, 'sopa'));
  const names = sopas.map((r) => r.name);
  ok(['Sancocho de pollo', 'Sancocho de res', 'Mondongo antioqueño', 'Ajiaco', 'Sopa de verduras', 'Crema de ahuyama', 'Changua'].every((n) => names.includes(n)),
    `"sopa" encuentra ${sopas.length} sopas, también sancocho, mondongo y ajiaco`);
  ok(fd.recipes.every((r) => r.items.every((it) => F.foodById(fd, it.foodId))), 'todas las recetas usan alimentos que existen');
  const kc = sopas.map((r) => [r.name, F.recipeValues(fd, r, 1).kcal]);
  console.log('       ' + kc.map(([n, k]) => `${n} ${k}`).join(' · '));
  // El sancocho es el almuerzo completo (presa, papa, yuca, plátano y mazorca): hasta ~800.
  ok(kc.every(([, k]) => k >= 100 && k <= 800), 'cada plato de sopa entre 100 y 800 kcal');
  ok(F.matchesSearch({ name: 'Fríjol cargamanto' }, 'frijol') && !F.matchesSearch({ name: 'Arroz' }, 'sopa'), 'buscar sin tildes y sin falsos positivos');
}

console.log('Comida: ensaladas y bebidas');
{
  const ens = fd.recipes.filter((r) => F.matchesSearch(r, 'ensalada'));
  const ek = ens.map((r) => [r.name, F.recipeValues(fd, r, 1).kcal]);
  console.log('       ' + ek.map(([n, k]) => `${n} ${k}`).join(' · '));
  ok(ens.length === 9 && ek.every(([, k]) => k >= 20 && k <= 500), `"ensalada" encuentra ${ens.length} ensaladas, cada una entre 20 y 500 kcal`);
  const beb = [...fd.recipes, ...fd.foods].filter((x) => F.matchesSearch(x, 'bebida'));
  const bn = beb.map((x) => x.name);
  ok(['Guarapo (jugo de caña)', 'Jugo de mora en agua', 'Jugo de guanábana en leche', 'Limonada natural', 'Avena colombiana (bebida en leche)', 'Aguapanela', 'Gaseosa (cola)', 'Chocolate en leche'].every((n) => bn.includes(n)),
    `"bebida" encuentra ${beb.length}: guarapo, jugos, limonada, avena, aguapanela, gaseosa…`);
  const bk = fd.recipes.filter((r) => F.matchesSearch(r, 'bebida')).map((r) => [r.name, F.recipeValues(fd, r, 1).kcal]);
  console.log('       ' + bk.map(([n, k]) => `${n} ${k}`).join(' · '));
  ok(bk.every(([, k]) => k >= 80 && k <= 400), 'cada vaso entre 80 y 400 kcal');
  const jugos = fd.recipes.filter((r) => F.matchesSearch(r, 'jugo'));
  ok(jugos.length === 13 && F.matchesSearch(F.foodById(fd, 'fd_guarapo'), 'jugo'), `"jugo" encuentra los ${jugos.length} jugos y el guarapo`);
  const gu = F.foodById(fd, 'fd_guarapo');
  ok(gu.unit === 'ml' && F.foodValues(gu, 250).kcal === 180, 'guarapo: 1 vaso (250 ml) ≈ 180 kcal');
  // Quien ya tenía la gaseosa sin editar recibe la etiqueta nueva al abrir la app.
  const old = { ...fd, foods: fd.foods.map((x) => (x.id === 'fd_gaseosa' ? { ...x, tags: undefined } : x)) };
  ok(F.matchesSearch(F.foodById(F.normalizeFood(old), 'fd_gaseosa'), 'bebida'), 'la etiqueta llega a los alimentos que ya tenías');
}

console.log('Comida: porciones por unidad');
{
  const fr = F.foodById(fd, 'fd_fresas');
  ok(fr.portions[0].label === '1 fresa' && fr.portions[0].g === 12, 'fresas: se pueden contar (1 fresa ≈ 12 g)');
  ok(F.foodById(fd, 'fd_uvas').portions.some((x) => x.label === '1 uva'), 'uvas: también por unidad');
  const pp = (g) => F.pickPortion(fr.portions, g);
  ok(pp(120).unit === 0 && pp(120).qty === 10, '120 g de fresas → 10 fresas');
  ok(pp(150).unit === 1 && pp(150).qty === 1, '150 g de fresas → 1 taza (no 12,5 fresas)');
  ok(pp(75).unit === 1 && pp(75).qty === 0.5, '75 g → ½ taza');
  ok(pp(100).unit === -1 && pp(100).qty === 100, '100 g no encaja → en gramos');
  // Quien ya tenía las fresas sin editar recibe la porción nueva al abrir la app.
  const old = { ...fd, foods: fd.foods.map((x) => (x.id === 'fd_fresas' ? { ...x, portions: [{ label: '1 taza', g: 150 }] } : x)) };
  ok(F.foodById(F.normalizeFood(old), 'fd_fresas').portions.length === 2, 'la porción nueva llega a los datos que ya tenías');
}

console.log('Comida: correcciones de los precargados');
const stale = { ...fd, foods: fd.foods.map((x) => (x.id === 'fd_huevo' ? { ...x, kcal: 999, archived: true } : x)) };
const fresh = F.normalizeFood(stale);
ok(F.foodById(fresh, 'fd_huevo').kcal === F.foodById(fd, 'fd_huevo').kcal && F.foodById(fresh, 'fd_huevo').archived, 'sin editar: toma los valores nuevos y conserva "archivado"');
const mine = F.saveFood(fd, { id: 'fd_huevo', kcal: 150 });
ok(F.foodById(mine, 'fd_huevo').edited && F.foodById(F.normalizeFood(mine), 'fd_huevo').kcal === 150, 'editado por ti: se respetan tus valores');
ok(!F.foodById(F.saveFood(fd, { id: 'fd_huevo', archived: true }), 'fd_huevo').edited, 'archivar no cuenta como editar');
const nf = F.saveFood(fd, { id: 'fd_mio', name: 'Proteína en polvo', kcal: 380, protein: 75, carbs: 8, fat: 5, portions: [{ label: '1 scoop', g: 32 }] });
ok(F.foodById(nf, 'fd_mio').custom && F.foodById(F.normalizeFood(nf), 'fd_mio'), 'alimento creado por ti se guarda');

console.log('Comida: registro del día');
const D1 = '2026-12-14';
const D2 = '2026-12-15';
fd = F.addItems(fd, D1, 'desayuno', [{ foodId: 'fd_huevo', g: 100 }, { foodId: 'fd_arepa_blanca', g: 80 }]);
fd = F.addItems(fd, D1, 'almuerzo', [{ foodId: 'fd_pechuga_cruda', g: 150 }, { recipeId: 'rc_arroz_pollo', servings: 1 }]);
fd = F.addItems(fd, D1, 'snack', [{ name: 'Empanada de la esquina', kcal: 250, protein: 6 }]);
const t1 = F.dayTotals(fd, D1);
ok(F.dayEntries(fd, D1).length === 5 && t1.kcal > 900, `5 anotaciones, ${t1.kcal} kcal`);
ok(Math.abs(F.dayTotals(fd, D1, 'desayuno').kcal + F.dayTotals(fd, D1, 'almuerzo').kcal + 250 - t1.kcal) <= 1, 'los bloques suman el día');
const eggEntry = F.dayEntries(fd, D1, 'desayuno')[0];
fd = F.updateEntry(fd, eggEntry.id, { g: 150 });
ok(F.dayEntries(fd, D1, 'desayuno')[0].kcal === Math.round(F.foodById(fd, 'fd_huevo').kcal * 1.5), 'cambiar la cantidad recalcula');
ok(F.amountText(fd, F.dayEntries(fd, D1, 'desayuno')[0]) === '150 g' && F.amountText(fd, F.dayEntries(fd, D1, 'almuerzo')[1]) === '1 porción', 'texto de la cantidad');
const quickE = F.dayEntries(fd, D1, 'snack')[0];
ok(quickE.kcal === 250 && quickE.protein === 6 && quickE.carbs === 0 && F.amountText(fd, quickE) === '', 'añadido rápido');
fd = F.copyDay(fd, D1, D2);
ok(F.dayEntries(fd, D2).length === 5 && F.dayTotals(fd, D2).kcal === F.dayTotals(fd, D1).kcal, 'copiar el día anterior');
ok(F.dayEntries(fd, D2, 'snack').length === 1 && F.dayEntries(fd, D2, 'snack')[0].id !== quickE.id, 'copia con ids nuevos y en su bloque');
fd = F.removeEntry(fd, F.dayEntries(fd, D2, 'snack')[0].id);
ok(F.dayEntries(fd, D2).length === 4, 'borrar una anotación');
fd = F.toggleIncomplete(fd, D2);
ok(F.isIncomplete(fd, D2) && !F.isIncomplete(F.toggleIncomplete(fd, D2), D2), 'marcar y desmarcar día incompleto');
const dt = F.dailyTotals(fd);
ok(dt.length === 2 && dt[0].date === D2 && dt[0].incomplete && dt[1].kcal === F.dayTotals(fd, D1).kcal, 'totales por día');

console.log('Comida: comidas guardadas y días tipo');
fd = F.saveMealFromSlot(fd, D1, 'desayuno', 'Desayuno de siempre');
const meal = fd.meals[0];
ok(meal.name === 'Desayuno de siempre' && meal.items.length === 2 && F.mealValues(fd, meal).kcal === F.dayTotals(fd, D1, 'desayuno').kcal, 'guardar un bloque como comida');
const D3 = '2026-12-16';
fd = F.applyMeal(fd, meal, D3, 'desayuno');
ok(F.dayTotals(fd, D3, 'desayuno').kcal === F.mealValues(fd, meal).kcal, 'aplicar la comida guardada');
fd = F.saveDayTemplate(fd, D1, 'Día normal');
const tpl = fd.dayTemplates[0];
fd = F.applyTemplate(fd, tpl, '2026-12-17');
ok(F.dayEntries(fd, '2026-12-17', 'almuerzo').length === 2 && F.dayEntries(fd, '2026-12-17', 'snack').length === 1 && F.dayTotals(fd, '2026-12-17').kcal === F.templateValues(fd, tpl).kcal, 'día tipo: cada cosa a su bloque');
ok(F.deleteMeal(fd, meal.id).meals.length === 0 && F.deleteTemplate(fd, tpl.id).dayTemplates.length === 0, 'borrar comida y día tipo');
ok(F.recentItems(fd)[0].foodId != null || F.recentItems(fd)[0].recipeId != null, 'recientes');
ok(F.frequentItems(fd).includes('f:fd_huevo') && F.lastAmount(fd, 'fd_huevo') === 150, 'frecuentes y última cantidad');
const gone = { ...fd, foods: fd.foods.filter((x) => x.id !== 'fd_arepa_blanca') };
ok(F.itemValues(gone, { foodId: 'fd_arepa_blanca', g: 80, name: 'Arepa', kcal: 170, protein: 4 }).kcal === 170, 'si borras el alimento, se usa lo anotado');

console.log('Comida: objetivos');
const fdTg = F.dayTargets(bd, fd);
ok(fdTg.kcal === st.kcal && fdTg.protein === st.protein && !fdTg.manual, `objetivo del perfil: ${fdTg.kcal} kcal, ${fdTg.protein} g de proteína`);
const fdManual = F.setKcalTarget(fd, 2200);
const tgM = F.dayTargets(bd, fdManual);
ok(tgM.kcal === 2200 && tgM.manual && Math.abs(tgM.protein * 4 + tgM.fat * 9 + tgM.carbs * 4 - 2200) < 10, 'objetivo a mano: los macros suman');
ok(F.dayTargets(bd, F.setKcalTarget(fdManual, null)).kcal === st.kcal, 'volver al del perfil');
ok(F.dayTargets(normalizeData({}), fd).kcal == null, 'sin perfil ni peso: sin objetivo');

console.log('Progreso: periodos y peso');
const TD = '2026-12-15'; // martes
let r0 = P.periodRange('week', TD);
ok(r0.from === '2026-12-14' && r0.to === '2026-12-20' && r0.prevFrom === '2026-12-07' && r0.prevTo === '2026-12-13', 'semana de lunes a domingo y la anterior');
r0 = P.periodRange('month', TD);
ok(r0.from === '2026-12-01' && r0.to === '2026-12-31' && r0.prevFrom === '2026-11-01' && r0.prevTo === '2026-11-30', 'mes y mes anterior');
r0 = P.periodRange('3m', TD);
ok(r0.from === '2026-10-01' && r0.to === '2026-12-31' && r0.prevFrom === '2026-07-01' && r0.prevTo === '2026-09-30', '3 meses y los 3 anteriores');
let pgd = { ...normalizeData({}), profile: { ...prof, startDate: '2026-11-10' } };
for (let i = 0; i <= 35; i++) pgd = W.setBodyweight(pgd, addDays('2026-11-10', i), Math.round((82 - 0.04 * i) * 100) / 100);
const tr = P.weightTrend(pgd, addDays(TD, -27), TD);
ok(Math.abs(tr.perWeek + 0.28) < 0.01 && tr.n === 28, `tendencia del peso: ${tr.perWeek} kg por semana`);
let gap = W.deleteBodyweight(pgd, '2026-11-30');
for (let i = 1; i <= 6; i++) gap = W.deleteBodyweight(gap, addDays('2026-11-30', i));
const ww = P.weeklyWeights(gap, TD, 8);
ok(ww.length === 8 && ww[7].week === '2026-12-14' && ww[5].value === null && ww[6].value != null, 'semana sin pesajes: hueco en el gráfico');
const wsum = P.weightSummary(pgd, TD);
ok(wsum.delta === -1, `diferencia en 4 semanas: ${wsum.delta} kg`);

console.log('Progreso: medidas, fuerza y lectura');
pgd = W.setMeasurement(pgd, { date: '2026-11-10', waist: 90, neck: 38 });
pgd = W.setMeasurement(pgd, { date: '2026-11-17', waist: 89.5, neck: 38 });
pgd = W.setMeasurement(pgd, { date: '2026-12-14', waist: 88, neck: 38 });
const mc = P.measureChange(pgd, 'waist', TD);
ok(mc.prev.date === '2026-11-17' && mc.delta === -1.5, 'cintura contra la de hace unas 4 semanas');
const baseS = [['ex_flexiones', [[20]]], ['ex_remo_mancuerna', [[20, 10], [20, 10]]], ['ex_sentadilla_goblet', [[16, 10]]], ['ex_plancha', [[60]]]];
const newS = [['ex_flexiones', [[22]]], ['ex_remo_mancuerna', [[22, 10], [22, 9]]], ['ex_sentadilla_goblet', [[16, 12]]], ['ex_plancha', [[60]]]];
pgd = doSession(pgd, 'pg1', baseS, { date: '2026-11-11' });
pgd = doSession(pgd, 'pg2', baseS, { date: '2026-11-14' });
['2026-11-24', '2026-11-28', '2026-12-02', '2026-12-06'].forEach((date, i) => { pgd = doSession(pgd, `ph${i}`, [['ex_press_hombros', [[10, 10], [10, 10], [10, 9]]]], { date }); });
pgd = doSession(pgd, 'pg3', newS, { date: '2026-12-08' });
pgd = doSession(pgd, 'pg4', newS, { date: '2026-12-12' });
const si = P.strengthIndex(pgd, TD);
ok(si.n === 4 && Math.abs(si.pct - 6.3) < 0.2, `índice de fuerza: ${si.pct} % con ${si.n} ejercicios`);
ok(P.strengthIndex(pgd, TD, true).n === 4, 'índice desde el día 0');
const rr = P.recompReading(pgd, TD);
ok(rr.level === 'ok' && rr.title === 'Recomposición en marcha', `veredicto: ${rr.title}`);
ok(rr.signals.weight.sig === 'down' && rr.signals.waist.sig === 'down' && rr.signals.strength.sig === 'up', 'las tres señales');
let fat = pgd;
for (let i = 0; i <= 35; i++) fat = W.setBodyweight(fat, addDays('2026-11-10', i), Math.round((80 + 0.1 * i) * 100) / 100);
fat = W.setMeasurement(fat, { date: '2026-12-14', waist: 91, neck: 38 });
ok(P.recompReading(fat, TD).title === 'Estás ganando grasa', 'sube el peso y la cintura: ganando grasa');
const emptyR = P.recompReading(normalizeData({}), TD);
ok(emptyR.level === 'missing' && emptyR.missing.length === 3, 'sin datos: dice qué falta');
const s0 = P.sinceStart(pgd, TD);
ok(s0.days === 35 && s0.weight.from > s0.weight.to && s0.waist.delta === -2 && s0.bf && s0.bf.delta < 0, 'desde el día 0: peso, cintura y % de grasa');
const ba = P.bodyAt(pgd, '2026-12-14');
ok(ba.bf != null && ba.fatKg != null && Math.abs(ba.fatKg + ba.leanKg - 80.6) < 0.6, 'cuerpo en una fecha');

console.log('Progreso: músculos, ejercicios y pautas');
const per = P.periodStats(pgd, '2026-12-01', '2026-12-31');
ok(per.sessions === 4 && per.sets === 16 && per.reps > 0 && per.volume > 0, `periodo: ${per.sessions} entrenos y ${per.sets} series`);
const spm = P.setsPerMuscle(doSession(pgd, 'pgw', newS, { date: '2026-12-14' }), TD);
ok(spm.find((x) => x.group === 'Espalda').sets === 2 && spm.find((x) => x.group === 'Pecho').sets === 1, 'series por músculo de la semana');
const exw = P.exerciseWeekly(pgd, 'ex_remo_mancuerna', TD);
ok(exw.length === 8 && exw[6].value === Math.round(22 * (1 + 10 / 30) * 10) / 10 && exw[6].volume === 2 * (22 * 10 + 22 * 9), 'por ejercicio: mejor 1RM y volumen de la semana');
ok(P.exercisesWithHistory(pgd)[0].id !== undefined && P.exerciseRecords(pgd, 'ex_flexiones').length === 1, 'ejercicios con historial y récords');
ok(P.stuckExercises(pgd, TD).map((e) => e.id).sort().join() === 'ex_plancha,ex_press_hombros', 'estancados 3 sesiones: press de hombros y plancha (el resto mejora)');
let pf = F.normalizeFood({});
for (let i = 0; i < 21; i++) {
  const date = addDays('2026-11-24', i);
  if (i % 7 !== 3) pf = F.addItems(pf, date, 'almuerzo', [{ name: 'Día normal', kcal: 2700, protein: 100 }]);
}
const fwk = P.foodWeek(pgd, pf, TD);
ok(fwk.logged === 6 && fwk.kcal === 2700 && fwk.lowProtein === 6, 'comida de la semana y días con poca proteína');
const rm = P.realMaintenance(pgd, pf, TD);
ok(rm.ready && rm.days === 18 && rm.kcal === 3010, `mantenimiento real: ${rm.kcal} kcal`);
ok(!P.realMaintenance(pgd, F.normalizeFood({}), TD).ready, 'sin comida no hay mantenimiento real');
const prop = P.targetProposal(pgd, pf, TD);
ok(prop && prop.proposed === 2710, `propuesta de objetivo: ${prop && prop.proposed} kcal`);
ok(!P.targetProposal(pgd, F.dismissTarget(pf, 2710, TD), TD) && !P.targetProposal(pgd, F.setKcalTarget(pf, 2710, TD), TD), '"ahora no" y aceptar: no se vuelve a proponer');
ok(!P.targetProposal(pgd, F.setKcalTarget(pf, 2650, '2026-12-01'), TD), 'no propone si la diferencia es de 100 kcal o menos');
const gl = P.guidelines(pgd, pf, TD).map((g) => g.id);
ok(gl.includes('protein') && gl.includes('stuck') && gl.includes('test') && gl.includes('backup') && !gl.includes('weigh') && !gl.includes('measure'), `pautas: ${gl.join(', ')}`);
const glThu = P.guidelines(doSession(pgd, 'pgw2', [['ex_flexiones', [[22]]]], { date: '2026-12-14' }), pf, '2026-12-17').map((g) => g.id);
ok(glThu.includes('muscles') && glThu.includes('sessions'), 'jueves: pocas series y entrenos de la semana');
const glNew = P.guidelines(normalizeData({}), F.normalizeFood({}), TD).map((g) => g.id);
ok(glNew.includes('measure') && glNew.includes('weigh') && !glNew.includes('backup'), 'app nueva: medir y pesarse');
const unfinished = W.startSession(pgd, { id: 'old' });
ok(P.guidelines({ ...unfinished, sessions: unfinished.sessions.map((x) => (x.id === 'old' ? { ...x, date: '2026-12-10' } : x)) }, pf, TD)[0].id === 'unfinished', 'entreno sin terminar de otro día: la primera pauta');

console.log('Pantallas');
const FOOD0 = F.normalizeFood({});
const renderWith = (data, el, label, food = FOOD0) => {
  try {
    const html = renderToString(
      <ThemeContext.Provider value={makeTheme(data.settings)}>
        <AppContext.Provider value={{ data, setData: () => {}, food, setFood: () => {}, toast: () => {} }}>{el}</AppContext.Provider>
      </ThemeContext.Provider>,
    );
    ok(html.length > 200, `${label} (${html.length} caracteres)`);
    return html;
  } catch (e) {
    failures++;
    console.log('  FALLO', label, '\n', e);
    return '';
  }
};
const noop = () => {};
renderWith(d, <Hoy openWorkout={noop} now={Date.now()} />, 'Hoy con entreno en curso');
renderWith(W.finishSession(d, s3, {}), <Hoy openWorkout={noop} now={Date.now()} />, 'Hoy sin entreno en curso');
renderWith(normalizeData({}), <Hoy openWorkout={noop} now={Date.now()} />, 'Hoy con la app vacía');
renderWith(d, <Historial openWorkout={noop} />, 'Historial');
renderWith(d, <Ajustes />, 'Ajustes');
renderWith(d, <Progreso />, 'Progreso');
renderWith(d, <Workout sessionId={s3} onClose={noop} onFinished={noop} />, 'Entreno · lista de series');
const single = { ...d, settings: { ...d.settings, logMode: 'single' } };
renderWith(single, <Workout sessionId={s3} onClose={noop} onFinished={noop} />, 'Entreno · una serie cada vez');
let allDone = d;
W.setsOf(d, s3, W.sessionById(d, s3).exerciseIds[0]).forEach((x) => { allDone = W.updateSet(allDone, x.id, { reps: 10, kg: 8, sec: 30, done: true }); });
renderWith({ ...allDone, settings: single.settings }, <Workout sessionId={s3} onClose={noop} onFinished={noop} />, 'Entreno · ejercicio completo (una serie cada vez)');
renderWith(d, <Workout sessionId={s1} onClose={noop} onFinished={noop} />, 'Editar entreno pasado');
{
  const wl = renderWith(lg, <Workout sessionId="lg" onClose={noop} onFinished={noop} />, 'Anotar después · entreno');
  ok(wl.includes('Anotando') && wl.includes('Guardar') && !wl.includes('Hoy prueba') && !wl.includes('Terminar'), 'anotando: sin reloj, sin "hoy prueba", botón Guardar');
  const single1 = { ...lg, settings: { ...lg.settings, logMode: 'single' } };
  ok(renderWith(single1, <Workout sessionId="lg" onClose={noop} onFinished={noop} />, 'Anotar después con "una serie cada vez"').includes('Anterior'), 'anotando: siempre en lista de series');
  const fl1 = renderWith(lg, <FinishSheet open session={W.sessionById(lg, 'lg')} now={Date.now()} onClose={noop} onDone={noop} onDiscard={noop} />, 'Anotar después · guardar');
  ok(fl1.includes('Cuánto duró') && fl1.includes('1 h 30') && fl1.includes('series vacías'), 'guardar: pregunta la duración');
  const bad = W.updateSet(lg, W.setsOf(lg, 'lg', 'ex_remo_mancuerna')[0].id, { kg: null });
  ok(renderWith(bad, <FinishSheet open session={W.sessionById(bad, 'lg')} now={Date.now()} onClose={noop} onDone={noop} onDiscard={noop} />, 'Anotar después · falta un dato')
    .includes('Te falta un dato'), 'guardar: avisa qué dato falta');
  const empty1 = W.startLoggedSession(normalizeData({}), { id: 'le' });
  ok(renderWith(empty1, <FinishSheet open session={W.sessionById(empty1, 'le')} now={Date.now()} onClose={noop} onDone={noop} onDiscard={noop} />, 'Anotar después · vacío')
    .includes('Aún no has anotado'), 'guardar sin nada: lo dice');
  const hl = renderWith(lg, <Hoy openWorkout={noop} now={Date.now()} />, 'Hoy mientras anotas');
  ok(hl.includes('Seguir anotando') && hl.includes('Anotando un entreno'), 'Hoy: "Seguir anotando"');
  ok(renderWith(W.deleteSession(d, s3), <Hoy openWorkout={noop} now={Date.now()} />, 'Hoy sin entreno').includes('Ya entrené: anotarlo'), 'Hoy: botón "Ya entrené: anotarlo"');
  const lps = renderWith(d, <LogPastSheet open onClose={noop} onStart={noop} />, 'Anotar un entreno ya hecho');
  ok(lps.includes('Qué día') && lps.includes('Igual que el último') && lps.includes(d.routines[0].name), 'elige el día y qué hiciste (libre, el último o una rutina)');
}
const empty = W.startSession(normalizeData({}), { id: 'e' });
renderWith(empty, <Workout sessionId="e" onClose={noop} onFinished={noop} />, 'Entreno vacío');
renderWith(d, <ExercisePickerSheet open onClose={noop} onPick={noop} />, 'Elegir ejercicio');
renderWith(d, <ExercisesSheet open onClose={noop} />, 'Lista de ejercicios');
renderWith(d, <RoutineEditorSheet open routine={d.routines[0]} onClose={noop} />, 'Editar rutina');
renderWith(d, <BodyweightSheet open onClose={noop} />, 'Peso corporal');
renderWith(d, <MeasurementsSheet open onClose={noop} />, 'Medidas');
const light = { ...d, settings: { ...d.settings, mode: 'light' } };
renderWith(light, <Hoy openWorkout={noop} now={Date.now()} />, 'Hoy en modo claro');
renderWith(light, <Ajustes />, 'Ajustes en modo claro');
renderWith({ ...light, settings: { ...light.settings, logMode: 'single' } }, <Workout sessionId={s3} onClose={noop} onFinished={noop} />, 'Entreno en modo claro');

// v1.1
renderWith(normalizeData({}), <Onboarding onDone={noop} />, 'Bienvenida');
renderWith(bd, <Onboarding onDone={noop} />, 'Bienvenida con perfil');
renderWith(bd, <ProfileSheet open onClose={noop} />, 'Perfil');
renderWith(plan, <CycleSheet open onClose={noop} />, 'Turno de rutinas');
renderWith(normalizeData({}), <CycleSheet open onClose={noop} />, 'Turno sin rutinas (ofrece el plan)');
renderWith(plan, <Hoy openWorkout={noop} now={Date.now()} />, 'Hoy con turno (sugiere la extra)');
renderWith(W.createDefaultPlan(normalizeData({})), <Hoy openWorkout={noop} now={Date.now()} />, 'Hoy con turno');
renderWith({ ...bd, settings: { ...bd.settings, onboardingCompleted: true } }, <Ajustes onStartTest={noop} onRepeatOnboarding={noop} />, 'Ajustes con perfil');
renderWith(m, <ExerciseEditorSheet open exercise={W.exerciseById(m, 'ex_jalon_pecho')} onClose={noop} />, 'Editar ejercicio de máquina');
let mw = W.startSession(m, { id: 'mw' });
mw = W.addExerciseToSession(mw, 'mw', 'ex_jalon_pecho', 3);
const mwHtml = renderToString(
  <ThemeContext.Provider value={makeTheme(mw.settings)}>
    <AppContext.Provider value={{ data: mw, setData: () => {}, toast: () => {} }}><Workout sessionId="mw" onClose={noop} onFinished={noop} /></AppContext.Provider>
  </ThemeContext.Provider>,
);
ok(mwHtml.includes('Placas') && mwHtml.includes('Hoy prueba 4 placas'), 'entreno con máquina: columna de placas y "hoy prueba"');
renderWith({ ...mw, settings: { ...mw.settings, logMode: 'single' } }, <Workout sessionId="mw" onClose={noop} onFinished={noop} />, 'Máquina · una serie cada vez');
renderWith(W.startStrengthTest(normalizeData({}), 'pt'), <Workout sessionId="pt" onClose={noop} onFinished={noop} />, 'Prueba de fuerza');
renderWith(rc, <Historial openWorkout={noop} />, 'Historial con récords');
renderWith(normalizeData({}), <Comida date={null} setDate={noop} />, 'Comida vacía y sin perfil');
const cHtml = renderWith(bd, <Comida date={D1} setDate={noop} />, 'Comida con anotaciones y objetivo', fd);
ok(cHtml.includes('Te quedan') || cHtml.includes('Te pasaste'), 'Comida: calorías que quedan');
renderWith(bd, <Comida date={D2} setDate={noop} />, 'Comida: día incompleto', fd);
renderWith(bd, <TargetSheet open onClose={noop} />, 'Objetivo de calorías', fd);
renderWith(bd, <AddFoodSheet open date={D1} slot="almuerzo" onClose={noop} />, 'Añadir a un bloque (con recientes y comidas)', fd);
renderWith(bd, <AddFoodSheet open date={D1} slot="almuerzo" onClose={noop} />, 'Añadir a un bloque (sin nada aún)');
renderWith(bd, <AmountSheet open item={{ foodId: 'fd_huevo', g: null }} slot="desayuno" onDone={{ date: D1 }} onClose={noop} />, 'Cantidad: alimento con porciones', fd);
const frH = renderWith(bd, <AmountSheet open item={{ foodId: 'fd_fresas', g: null }} slot="snack" onDone={{ date: D1 }} onClose={noop} />, 'Cantidad: fresas por unidad', fd);
ok(frH.includes('1 fresa (12 g)'), 'Cantidad: las fresas tienen la medida "1 fresa"');
renderWith(bd, <AmountSheet open item={{ foodId: 'fd_pechuga_cruda', g: 150 }} slot="almuerzo" onDone={{ date: D1 }} onClose={noop} />, 'Cantidad: alimento en gramos', fd);
renderWith(bd, <AmountSheet open item={{ recipeId: 'rc_bandeja_paisa', servings: 1 }} slot="almuerzo" onDone={{ date: D1 }} onClose={noop} />, 'Cantidad: receta', fd);
renderWith(bd, <AmountSheet open entry={quickE} slot="snack" onDone={{ date: D1 }} onClose={noop} />, 'Editar añadido rápido', fd);
renderWith(bd, <AmountSheet open entry={F.dayEntries(fd, D1, 'almuerzo')[0]} slot="almuerzo" onDone={{ date: D1 }} onClose={noop} />, 'Editar anotación', fd);
renderWith(bd, <FoodEditorSheet open foodItem={null} onClose={noop} />, 'Nuevo alimento', fd);
renderWith(bd, <FoodEditorSheet open foodItem={F.foodById(fd, 'fd_huevo')} onClose={noop} />, 'Editar alimento', fd);
renderWith(bd, <RecipeEditorSheet open recipe={F.recipeById(fd, 'rc_bandeja_paisa')} onClose={noop} />, 'Editar receta', fd);
renderWith(bd, <FoodsSheet open onClose={noop} />, 'Lista de alimentos', fd);
const hoyFood = renderWith({ ...bd, settings: { ...bd.settings, onboardingCompleted: true } }, <Hoy openWorkout={noop} openFood={noop} now={Date.now()} />, 'Hoy con comida', fd);
ok(hoyFood.includes('Comida de hoy'), 'Hoy: tarjeta de comida');
renderWith({ ...bd, settings: { ...bd.settings, mode: 'light' } }, <Comida date={D1} setDate={noop} />, 'Comida en modo claro', fd);
renderWith(bd, <Ajustes onStartTest={noop} onRepeatOnboarding={noop} />, 'Ajustes con comida', fd);
const prHtml = renderWith(pgd, <Progreso openWorkout={noop} openFood={noop} onStartTest={noop} />, 'Progreso con datos', pf);
ok(prHtml.includes('Tu recomposición') && prHtml.includes('<svg') && prHtml.includes('Series por músculo'), 'Progreso: lectura y gráficos');
renderWith(normalizeData({}), <Progreso />, 'Progreso con la app vacía');
renderWith({ ...pgd, settings: { ...pgd.settings, mode: 'light' } }, <Progreso openWorkout={noop} openFood={noop} onStartTest={noop} />, 'Progreso en modo claro', pf);
const cProp = renderWith(pgd, <Comida date={null} setDate={noop} />, 'Comida con propuesta de calorías', pf);
ok(cProp.includes('Ajusta tus calorías'), 'Comida: propuesta del mantenimiento real');
const hoyP = renderWith(pgd, <Hoy openWorkout={noop} openFood={noop} onStartTest={noop} now={Date.now()} />, 'Hoy con pauta', pf);
ok(hoyP.includes('Pauta de hoy'), 'Hoy: la pauta del día');

console.log('Pantallas en los estilos B, C y D');
['B', 'C', 'D'].forEach((style) => ['dark', 'light'].forEach((mode) => {
  const sd = { ...pgd, settings: { ...pgd.settings, style, mode, onboardingCompleted: true } };
  const tag = `${style} ${mode === 'dark' ? 'oscuro' : 'claro'}`;
  renderWith(sd, <Hoy openWorkout={noop} openFood={noop} onStartTest={noop} now={Date.now()} />, `Hoy · ${tag}`, pf);
  renderWith(sd, <Comida date={null} setDate={noop} />, `Comida · ${tag}`, pf);
  renderWith(sd, <Progreso openWorkout={noop} openFood={noop} onStartTest={noop} />, `Progreso · ${tag}`, pf);
  renderWith(sd, <Historial openWorkout={noop} />, `Historial · ${tag}`, pf);
  renderWith(sd, <Ajustes onStartTest={noop} onRepeatOnboarding={noop} />, `Ajustes · ${tag}`, pf);
}));
{
  const sd = { ...d, settings: { ...d.settings, style: 'C', mode: 'light', logMode: 'single' } };
  renderWith(sd, <Workout sessionId={s3} onClose={noop} onFinished={noop} />, 'Entreno · C claro (una serie cada vez)');
  renderWith({ ...d, settings: { ...d.settings, style: 'B', mode: 'dark' } }, <Workout sessionId={s3} onClose={noop} onFinished={noop} />, 'Entreno · B oscuro');
  const dh = renderWith({ ...pgd, settings: { ...pgd.settings, style: 'D', onboardingCompleted: true } }, <Hoy openWorkout={noop} openFood={noop} onStartTest={noop} now={Date.now()} />, 'Hoy · D con anillos', pf);
  ok(dh.includes('<circle') && dh.includes('linearGradient'), 'Hoy en D: anillos con degradado');
  renderWith({ ...d, settings: { ...d.settings, style: 'D', mode: 'light' } }, <Workout sessionId={s3} onClose={noop} onFinished={noop} />, 'Entreno · D claro');
  const aj = renderWith({ ...pgd, settings: { ...pgd.settings, style: 'B' } }, <Ajustes initialPage="apariencia" />, 'Ajustes: selector de estilo', pf);
  ok(aj.includes('Blanco y menta') && aj.includes('Color del bloque'), 'Ajustes: selector de estilo y color del bloque en B');
}

console.log('Ajustes: menú por grupos');
{
  const menu = renderWith(pgd, <Ajustes onStartTest={noop} onRepeatOnboarding={noop} />, 'Ajustes: menú', pf);
  ok(['Tú', 'Entreno', 'Comida', 'App'].every((g) => menu.includes(`>${g}<`)), 'cuatro grupos: Tú, Entreno, Comida y App');
  ok(menu.includes('Rutinas y turno') && menu.includes('Buscar actualización') && menu.includes('Deportivo · Lima'), 'cada fila con su valor actual');
  ok(!menu.includes('Exportar copia (JSON)') && !menu.includes('Lista de series</button>'), 'lo de cada apartado no se ve en el menú');
  [['perfil', 'Tu perfil'], ['registro', 'Descanso entre series'], ['equipo', 'Número de placas'], ['rutinas', 'Turno de rutinas'],
    ['apariencia', 'Color de acento'], ['datos', 'Exportar copia (JSON)']].forEach(([pg, txt]) => {
    const html = renderWith(pgd, <Ajustes initialPage={pg} onStartTest={noop} />, `Ajustes › ${pg}`, pf);
    ok(html.includes(txt) && html.includes('Ajustes</button>'), `Ajustes › ${pg}: su contenido y el botón para volver`);
  });
}

console.log('Demostraciones de los ejercicios');
{
  const all = normalizeData({}).exercises;
  const demos = all.map((e) => demoFor(e));
  ok(demos.every(Boolean), 'los 40 precargados tienen demostración');
  ok(demoFor({ id: 'ex_mio', custom: true, name: 'Mío' }) === null, 'los creados por ti no tienen');
  ok(Object.keys(DEMOS).length === 40 && Object.keys(DEMOS).every((k) => all.some((e) => e.id === `ex_${k}`)), 'cada demostración es de un ejercicio que existe');
  const files = readdirSync('demos').filter((f) => f.endsWith('.json'));
  const ek = demos.filter((x) => x.ek);
  const pic = demos.filter((x) => x.picto);
  ok(ek.length === 32 && pic.length === 8 && files.length === 32, '32 con dibujo de ilustrador (32 archivos) y 8 con muñeco');
  let bad = [];
  for (const x of ek) {
    try {
      const j = JSON.parse(readFileSync(`demos/${x.key}.json`, 'utf8'));
      const hold = x.phases.length === 1;
      const poses = hold ? [j.A] : [j.A, j.B];
      if (!(j.w > 0 && j.h > 0) || poses.some((p) => !p || !p.sil || !p.lines.length || !p.blobs.length)) bad.push(x.key);
      if (x.phases.some((p) => p[2] > 1 || p[3] > 1 || (!hold && !j.B))) bad.push(x.key);
      if (/NaN|undefined/.test(JSON.stringify(j))) bad.push(x.key);
    } catch (e) { bad.push(`${x.key} (${e.message})`); }
  }
  ok(!bad.length, `dibujos: archivo, dos posturas y zonas de músculo${bad.length ? ' · ' + bad.join(', ') : ''}`);
  bad = [];
  for (const x of pic) {
    const n = PICTOS[x.key] ? PICTOS[x.key].poses.length : 0;
    if (!n || x.phases.some((p) => p[2] >= n || p[3] >= n)) { bad.push(x.key); continue; }
    for (const [, , a, b] of x.phases) for (const k of [0, 0.5, 1]) {
      const f = pictoFrame(x.key, a, b, k);
      if (/NaN|undefined/.test(JSON.stringify(f)) || !f.groups.length || !f.groups.some((g) => g.glows.length)) bad.push(`${x.key} ${a}→${b}`);
    }
  }
  ok(!bad.length, `muñecos: cada fase sale sin errores y con el músculo marcado${bad.length ? ' · ' + bad.join(', ') : ''}`);
  const ex = (id) => all.find((e) => e.id === id);
  ['anat', 'line'].forEach((look) => {
    const sd = { ...d, settings: { ...d.settings, demoLook: look } };
    const p = renderWith(sd, <ExerciseDemoSheet open exercise={ex('ex_burpees')} onClose={noop} />, `Demostración con muñeco · ${look}`);
    ok(p.includes('<svg') && p.includes('clipPath') && p.includes('Este ejercicio no tiene dibujo de ilustrador'), `muñeco pintado (${look})`);
    const e = renderWith(sd, <ExerciseDemoSheet open exercise={ex('ex_press_hombros')} onClose={noop} />, `Demostración con dibujo · ${look}`);
    ok(e.includes('Cargando dibujo') && e.includes('Everkinetic') && e.includes('Parecido: aquí con un brazo'), `dibujo: se carga aparte y lleva el crédito (${look})`);
  });
  const wk = renderWith(d, <Workout sessionId={s3} onClose={noop} onFinished={noop} />, 'Entreno con botón de demostración');
  ok(wk.includes('Cómo se hace'), 'el entreno muestra «Cómo se hace»');
}

console.log(failures ? `\n${failures} FALLO(S)` : '\nTodo correcto');
if (failures) process.exitCode = 1;
