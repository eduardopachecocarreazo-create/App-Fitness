// Prueba rápida (npm test): ejercita la lógica de datos y pinta cada pantalla con
// datos de ejemplo para detectar errores antes de abrir la app en el iPhone.

import React from 'react';
import { renderToString } from 'react-dom/server';
import { normalizeData, parseNum, fmtSec, fmtClock, todayISO } from '../src/lib/data';
import * as W from '../src/lib/workout';
import { ThemeContext, makeTheme, resolveMode } from '../src/ui/theme';
import { AppContext } from '../src/ui/kit';
import Hoy from '../src/screens/Hoy';
import Historial from '../src/screens/Historial';
import Ajustes from '../src/screens/Ajustes';
import Progreso from '../src/screens/Progreso';
import Workout from '../src/screens/Workout';
import { ExercisePickerSheet, RoutineEditorSheet, BodyweightSheet, MeasurementsSheet, ExercisesSheet } from '../src/screens/sheets';

let failures = 0;
const ok = (cond, msg) => { if (cond) console.log('  ok  ', msg); else { failures++; console.log('  FALLO', msg); } };

console.log('Utilidades');
ok(parseNum('72,4') === 72.4 && parseNum('72.4') === 72.4 && parseNum('') === null && parseNum('abc') === null, 'parseNum con coma, punto y vacío');
ok(fmtSec(75) === '1:15' && fmtClock(3723000) === '1:02:03', 'formatos de tiempo');

console.log('Datos por defecto');
let d = normalizeData({});
ok(d.exercises.length === 23, '23 ejercicios precargados');
ok(normalizeData({ exercises: d.exercises.slice(0, 5) }).exercises.length === 23, 'añade los precargados que falten');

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

console.log('Pantallas');
const renderWith = (data, el, label) => {
  try {
    const html = renderToString(
      <ThemeContext.Provider value={makeTheme(data.settings)}>
        <AppContext.Provider value={{ data, setData: () => {}, toast: () => {} }}>{el}</AppContext.Provider>
      </ThemeContext.Provider>,
    );
    ok(html.length > 200, `${label} (${html.length} caracteres)`);
  } catch (e) {
    failures++;
    console.log('  FALLO', label, '\n', e);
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

console.log(failures ? `\n${failures} FALLO(S)` : '\nTodo correcto');
if (failures) process.exitCode = 1;
