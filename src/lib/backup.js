// Respaldo (JSON) y exportación a CSV. Mismo mecanismo que Mis Finanzas.

import { todayISO, normalizeData } from './data';
import { exerciseById, sessionTitle, isStack, platesOf, plateKg } from './workout';
import { normalizeFood, slotLabel, SLOTS } from './food';

export function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Versión 3: entrenos (`data`) y comida (`food`) en el mismo archivo.
export function exportFullBackup(data, food) {
  const backup = { version: 3, exportedAt: new Date().toISOString(), app: 'AppFitness', data, food: food || null };
  downloadFile(`fitness-backup-${todayISO()}.json`, JSON.stringify(backup, null, 2), 'application/json');
}

export function readFullBackupFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const backup = JSON.parse(e.target.result);
        if (backup.app !== 'AppFitness') throw new Error('Este archivo no es una copia de la app de Fitness.');
        if (!backup.data || !Array.isArray(backup.data.sessions)) throw new Error('El archivo no contiene datos válidos.');
        // Las copias de antes de la comida no la traen: food = null (se conserva la actual).
        resolve({ data: normalizeData(backup.data), food: backup.food ? normalizeFood(backup.food) : null });
      } catch (err) {
        reject(err instanceof SyntaxError ? new Error('El archivo está dañado o no es un JSON.') : err);
      }
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    reader.readAsText(file);
  });
}

// ---------- CSV ----------
const esc = (v) => {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCSV = (header, rows) => '﻿' + [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');

export function exportSetsCSV(data) {
  const sessions = new Map(data.sessions.filter((s) => s.endedAt != null).map((s) => [s.id, s]));
  const rows = data.sets
    .filter((x) => x.done && sessions.has(x.sessionId))
    .map((x) => {
      const s = sessions.get(x.sessionId);
      const ex = exerciseById(data, x.exerciseId);
      const plates = isStack(ex) ? platesOf(plateKg(data.settings), x) : null;
      return [s.date, sessionTitle(data, s), ex ? ex.name : x.exerciseId, ex ? ex.kind : '', x.n, x.kg, plates, x.reps, x.sec, x.rpe, s.startedAt];
    })
    .sort((a, b) => a[10] - b[10] || a[4] - b[4])
    .map((r) => r.slice(0, 10));
  downloadFile(`fitness-series-${todayISO()}.csv`,
    toCSV(['fecha', 'entreno', 'ejercicio', 'tipo', 'serie', 'kg', 'placas', 'reps', 'segundos', 'rpe'], rows), 'text/csv;charset=utf-8;');
  return rows.length;
}

export function exportBodyweightCSV(data) {
  const rows = [...data.bodyweight].sort((a, b) => a.date.localeCompare(b.date)).map((b) => [b.date, b.kg]);
  downloadFile(`fitness-peso-${todayISO()}.csv`, toCSV(['fecha', 'kg'], rows), 'text/csv;charset=utf-8;');
  return rows.length;
}

export function exportMeasurementsCSV(data) {
  const rows = [...data.measurements].sort((a, b) => a.date.localeCompare(b.date))
    .map((m) => [m.date, m.waist, m.chest, m.arm, m.thigh, m.neck, m.hip]);
  downloadFile(`fitness-medidas-${todayISO()}.csv`,
    toCSV(['fecha', 'cintura_cm', 'pecho_cm', 'brazo_cm', 'muslo_cm', 'cuello_cm', 'cadera_cm'], rows), 'text/csv;charset=utf-8;');
  return rows.length;
}

export function exportFoodCSV(food) {
  const order = Object.fromEntries(SLOTS.map((x, i) => [x.key, i]));
  const rows = [...food.log]
    .sort((a, b) => a.date.localeCompare(b.date) || order[a.slot] - order[b.slot])
    .map((e) => [e.date, slotLabel(e.slot), e.name, e.g, e.servings, e.kcal, e.protein, e.carbs, e.fat,
      food.incompleteDays.includes(e.date) ? 'sí' : '']);
  downloadFile(`fitness-comida-${todayISO()}.csv`,
    toCSV(['fecha', 'bloque', 'alimento', 'gramos_o_ml', 'porciones', 'kcal', 'proteina_g', 'carbohidratos_g', 'grasa_g', 'dia_incompleto'], rows),
    'text/csv;charset=utf-8;');
  return rows.length;
}
