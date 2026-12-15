// Cuerpo y objetivos de comida (plan 5.6 y 5.7): edad, peso medio, cintura / estatura,
// % de grasa estimado, kg de grasa y magros, mantenimiento, calorías y macros.

import { ageOn, todayISO, addDays, round } from './data';
import { MEASURES } from './workout';

export const SEXES = [{ value: 'm', label: 'Hombre' }, { value: 'f', label: 'Mujer' }];
export const GOALS = { recomp: 'Recomposición', cut: 'Perder grasa', bulk: 'Ganar músculo', maintain: 'Mantener' };
// Ajuste de calorías que se propone al elegir objetivo (se puede cambiar en el perfil).
export const GOAL_ADJUST = { recomp: -10, cut: -20, bulk: 10, maintain: 0 };
export const DAILY = { sit: 'Sentado casi todo el día', stand: 'De pie o caminando bastante', physical: 'Trabajo físico' };

// Factor de actividad total (con el entreno incluido): 1,55 con 4–5 entrenos y trabajo sentado.
export function activityFactor(profile) {
  const d = (profile && profile.sessionsPerWeek) || 4;
  const base = d <= 2 ? 0 : d <= 5 ? 1 : 2;
  const bump = { sit: 0, stand: 1, physical: 2 }[profile && profile.daily] || 0;
  return [1.375, 1.55, 1.725, 1.9][Math.min(3, base + bump)];
}

// Peso medio de la última semana con datos (7 días hasta el último pesaje).
export function recentWeight(data) {
  const bw = [...data.bodyweight].sort((a, b) => a.date.localeCompare(b.date));
  if (!bw.length) return null;
  const lastDate = bw[bw.length - 1].date;
  const from = addDays(lastDate, -6);
  const xs = bw.filter((b) => b.date >= from && b.date <= lastDate);
  return { kg: round(xs.reduce((a, b) => a + b.kg, 0) / xs.length, 1), n: xs.length, date: lastDate };
}

// Última medida de cada tipo (los registros pueden estar incompletos).
export function latestMeasures(data) {
  const out = {};
  [...data.measurements].sort((a, b) => a.date.localeCompare(b.date)).forEach((m) => {
    MEASURES.forEach(({ key }) => { if (m[key] != null) out[key] = m[key]; });
  });
  return out;
}

// % de grasa con el método de la Marina de EE. UU. (medidas en cm). null si faltan datos.
export function bodyFatPct(sex, heightCm, m) {
  const { waist, neck, hip } = m || {};
  if (!heightCm || !waist || !neck) return null;
  let v;
  if (sex === 'm') {
    if (waist - neck <= 0) return null;
    v = 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(heightCm)) - 450;
  } else if (sex === 'f') {
    if (!hip || waist + hip - neck <= 0) return null;
    v = 495 / (1.29579 - 0.35004 * Math.log10(waist + hip - neck) + 0.221 * Math.log10(heightCm)) - 450;
  } else return null;
  return v > 2 && v < 65 ? round(v, 1) : null;
}

// Calorías y macros del día (plan 5.7). Con lo que falte, devuelve null en lo que no se
// puede calcular (la proteína solo necesita el peso).
export function foodTargets(profile, kg, age) {
  const p = profile || {};
  const protein = kg ? Math.round((p.proteinPerKg || 2) * kg) : null;
  if (!kg || !p.heightCm || age == null || !p.sex) return { bmr: null, maintenance: null, kcal: null, protein, fat: null, carbs: null };
  const bmr = 10 * kg + 6.25 * p.heightCm - 5 * age + (p.sex === 'm' ? 5 : -161);
  const maintenance = Math.round((bmr * activityFactor(p)) / 10) * 10;
  const kcal = Math.round((maintenance * (1 + (p.kcalAdjust ?? -10) / 100)) / 10) * 10;
  const fat = Math.round(Math.max(0.8 * kg, (kcal * 0.25) / 9));
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { bmr: Math.round(bmr), maintenance, kcal, protein, fat, carbs };
}

// Todo lo del cuerpo de una vez, para la bienvenida, Ajustes y Progreso.
export function bodyStats(data, today = todayISO(), profileOverride = null) {
  const p = profileOverride || data.profile || {};
  const age = ageOn(p.birthDate, today);
  const weight = recentWeight(data);
  const measures = latestMeasures(data);
  const height = p.heightCm || null;
  const whtr = measures.waist && height ? round(measures.waist / height, 2) : null;
  const bf = bodyFatPct(p.sex, height, measures);
  const fatKg = bf != null && weight ? round((weight.kg * bf) / 100, 1) : null;
  const leanKg = fatKg != null ? round(weight.kg - fatKg, 1) : null;
  const missing = [];
  if (!p.sex) missing.push('sexo');
  if (!p.birthDate) missing.push('fecha de nacimiento');
  if (!height) missing.push('estatura');
  if (!weight) missing.push('peso');
  const missingForFat = [];
  if (!measures.waist) missingForFat.push('cintura');
  if (!measures.neck) missingForFat.push('cuello');
  if (p.sex === 'f' && !measures.hip) missingForFat.push('cadera');
  return { profile: p, age, weight, measures, height, whtr, bf, fatKg, leanKg, missing, missingForFat, ...foodTargets(p, weight && weight.kg, age) };
}

// "sexo, estatura y peso"
export const listText = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`);
