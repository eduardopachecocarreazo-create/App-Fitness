// Comida (plan 3.2, 4.6 y 5.7): datos aparte de los entrenos, alimentos, recetas,
// comidas guardadas, días tipo, registro diario y objetivos. Funciones puras: reciben
// `food` y devuelven un `food` nuevo, para usarlas con setFood(f => fn(f, ...)).

import { uid, round, todayISO } from './data';
import { SEED_FOODS, SEED_RECIPES } from './foods-co';
import { bodyStats } from './body';

export const FOOD_KEY = 'fitness_food_v1';
export const SLOTS = [
  { key: 'desayuno', label: 'Desayuno' },
  { key: 'almuerzo', label: 'Almuerzo' },
  { key: 'cena', label: 'Cena' },
  { key: 'snack', label: 'Snacks' },
];
export const slotLabel = (key) => (SLOTS.find((s) => s.key === key) || SLOTS[3]).label;
export const MACROS = ['kcal', 'protein', 'carbs', 'fat'];
// Un día con menos de esto anotado no cuenta para el mantenimiento real (plan 5.8).
export const MIN_DAY_KCAL = 1000;

export const DEFAULT_FOOD = {
  version: 1,
  foods: SEED_FOODS,
  recipes: SEED_RECIPES,
  meals: [],
  dayTemplates: [],
  log: [],
  incompleteDays: [],
  settings: { kcalTarget: null, lastTargetUpdate: null, dismissedTarget: null },
};

const arr = (v) => (Array.isArray(v) ? v : []);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);

// Une lo guardado con lo de por defecto y añade los precargados que falten (por id).
// Un precargado que no has editado toma siempre los valores de la versión actual de la
// app (así las correcciones llegan); si lo editaste (`edited`), se respetan los tuyos.
export function normalizeFood(parsed) {
  const p = obj(parsed) || {};
  const withSeeds = (saved, seeds) => {
    const byId = new Map(seeds.map((x) => [x.id, x]));
    const list = arr(saved).filter((x) => x && x.id).map((x) => {
      const seed = byId.get(x.id);
      return seed && !x.custom && !x.edited ? { ...seed, archived: !!x.archived } : x;
    });
    const have = new Set(list.map((x) => x.id));
    return [...list, ...seeds.filter((x) => !have.has(x.id))];
  };
  return {
    version: 1,
    foods: withSeeds(p.foods, SEED_FOODS),
    recipes: withSeeds(p.recipes, SEED_RECIPES),
    meals: arr(p.meals),
    dayTemplates: arr(p.dayTemplates),
    log: arr(p.log),
    incompleteDays: arr(p.incompleteDays),
    settings: { ...DEFAULT_FOOD.settings, ...(obj(p.settings) || {}) },
  };
}

// Búsqueda sin tildes ni mayúsculas: "frijol" encuentra "Fríjol".
export const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// ¿Encaja un alimento o receta con la búsqueda? Todas las palabras deben estar en el
// nombre, la marca o las etiquetas ("sopa" encuentra el sancocho).
export function matchesSearch(x, q) {
  const words = norm(String(q || '').trim()).split(/\s+/).filter(Boolean);
  const hay = norm(`${x.name} ${x.brand || ''} ${x.tags || ''}`);
  return words.every((w) => hay.includes(w));
}

export const foodById = (food, id) => food.foods.find((f) => f.id === id);
export const recipeById = (food, id) => food.recipes.find((r) => r.id === id);

// ---------- valores ----------
const scale = (v, f) => Object.fromEntries(MACROS.map((k) => [k, (v[k] || 0) * f]));
const sum = (xs) => xs.reduce((a, v) => Object.fromEntries(MACROS.map((k) => [k, a[k] + (v[k] || 0)])), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
export const roundMacros = (v) => ({ kcal: Math.round(v.kcal), protein: round(v.protein, 1), carbs: round(v.carbs, 1), fat: round(v.fat, 1) });

// Un alimento en `g` gramos (o ml).
export const foodValues = (f, g) => roundMacros(scale(f, (g || 0) / 100));
// Una receta entera y una porción.
export function recipeTotals(food, recipe) {
  return sum(recipe.items.map((it) => {
    const f = foodById(food, it.foodId);
    return f ? scale(f, (it.g || 0) / 100) : {};
  }));
}
export const recipeGrams = (recipe) => recipe.items.reduce((a, it) => a + (it.g || 0), 0);
export const recipeValues = (food, recipe, servings = 1) =>
  roundMacros(scale(recipeTotals(food, recipe), (servings || 0) / Math.max(1, recipe.servings || 1)));

// Un elemento a anotar: { foodId, g } | { recipeId, servings } | añadido rápido con sus valores.
// Si el alimento o la receta ya no existen, se usan los valores guardados en el elemento.
export function itemValues(food, it) {
  if (it.recipeId) {
    const r = recipeById(food, it.recipeId);
    if (r) return { name: r.name, ...recipeValues(food, r, it.servings) };
  } else if (it.foodId) {
    const f = foodById(food, it.foodId);
    if (f) return { name: f.name, ...foodValues(f, it.g) };
  }
  return { name: it.name || 'Añadido rápido', ...roundMacros({ kcal: it.kcal || 0, protein: it.protein || 0, carbs: it.carbs || 0, fat: it.fat || 0 }) };
}

export function makeEntry(food, date, slot, it) {
  return {
    id: uid(), date, slot,
    foodId: it.recipeId ? null : it.foodId || null,
    recipeId: it.recipeId || null,
    g: it.recipeId ? null : it.g ?? null,
    servings: it.recipeId ? it.servings ?? 1 : null,
    ...itemValues(food, it),
  };
}

// "150 g", "250 ml", "1 porción", "1,5 porciones" o "" en un añadido rápido.
export function amountText(food, e) {
  if (e.recipeId) {
    const n = e.servings ?? 1;
    return `${String(n).replace('.', ',')} ${n === 1 ? 'porción' : 'porciones'}`;
  }
  if (e.g == null) return '';
  const f = e.foodId ? foodById(food, e.foodId) : null;
  return `${String(round(e.g, 1)).replace('.', ',')} ${f && f.unit === 'ml' ? 'ml' : 'g'}`;
}

// ---------- registro diario ----------
export const dayEntries = (food, date, slot = null) => food.log.filter((e) => e.date === date && (!slot || e.slot === slot));
export const dayTotals = (food, date, slot = null) => roundMacros(sum(dayEntries(food, date, slot)));
export const isIncomplete = (food, date) => food.incompleteDays.includes(date);
// Totales de cada día anotado, en una pasada: [{ date, kcal, protein, carbs, fat, incomplete }], del más reciente al más antiguo.
export function dailyTotals(food) {
  const byDate = new Map();
  food.log.forEach((e) => {
    const v = byDate.get(e.date) || { kcal: 0, protein: 0, carbs: 0, fat: 0 };
    MACROS.forEach((k) => { v[k] += e[k] || 0; });
    byDate.set(e.date, v);
  });
  return [...byDate.entries()].sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, v]) => ({ date, ...roundMacros(v), incomplete: food.incompleteDays.includes(date) }));
}

export const addItems = (food, date, slot, items) => ({
  ...food, log: [...food.log, ...items.map((it) => makeEntry(food, date, slot, it))],
});

// Cambiar la cantidad de una anotación recalcula sus valores (con el alimento de hoy).
export function updateEntry(food, id, patch) {
  return {
    ...food,
    log: food.log.map((e) => {
      if (e.id !== id) return e;
      const next = { ...e, ...patch };
      if (('g' in patch || 'servings' in patch) && (e.foodId || e.recipeId)) return { ...next, ...itemValues(food, next) };
      return next;
    }),
  };
}
export const removeEntry = (food, id) => ({ ...food, log: food.log.filter((e) => e.id !== id) });

// De una anotación a un elemento reutilizable (para comidas guardadas y días tipo).
const toItem = (e) => ({
  foodId: e.foodId || null, recipeId: e.recipeId || null, g: e.g ?? null, servings: e.servings ?? null,
  name: e.name, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, slot: e.slot,
});

// Copia lo de un día (o de un bloque) a otro día.
export function copyDay(food, fromDate, toDate, slot = null) {
  const src = dayEntries(food, fromDate, slot);
  return { ...food, log: [...food.log, ...src.map((e) => makeEntry(food, toDate, e.slot, toItem(e)))] };
}

export function toggleIncomplete(food, date) {
  const has = food.incompleteDays.includes(date);
  return { ...food, incompleteDays: has ? food.incompleteDays.filter((d) => d !== date) : [...food.incompleteDays, date] };
}

// ---------- comidas guardadas y días tipo ----------
export function saveMealFromSlot(food, date, slot, name) {
  const items = dayEntries(food, date, slot).map(toItem);
  const meal = { id: uid(), name: name.trim() || `Mi ${slotLabel(slot).toLowerCase()}`, slot, items };
  return { ...food, meals: [...food.meals, meal] };
}
export const applyMeal = (food, meal, date, slot) => addItems(food, date, slot || meal.slot, meal.items);
export const mealValues = (food, meal) => roundMacros(sum(meal.items.map((it) => itemValues(food, it))));
export const deleteMeal = (food, id) => ({ ...food, meals: food.meals.filter((m) => m.id !== id) });
export const renameMeal = (food, id, name) => ({ ...food, meals: food.meals.map((m) => (m.id === id ? { ...m, name } : m)) });

export function saveDayTemplate(food, date, name) {
  const t = { id: uid(), name: name.trim() || 'Mi día tipo', items: dayEntries(food, date).map(toItem) };
  return { ...food, dayTemplates: [...food.dayTemplates, t] };
}
export function applyTemplate(food, template, date) {
  return { ...food, log: [...food.log, ...template.items.map((it) => makeEntry(food, date, it.slot || 'snack', it))] };
}
export const templateValues = (food, t) => roundMacros(sum(t.items.map((it) => itemValues(food, it))));
export const deleteTemplate = (food, id) => ({ ...food, dayTemplates: food.dayTemplates.filter((t) => t.id !== id) });

// ---------- alimentos y recetas ----------
// `edited` marca que cambiaste algo más que archivarlo (ver normalizeFood).
const changedBesidesArchive = (old, next) =>
  Object.keys(next).some((k) => k !== 'archived' && k !== 'id' && JSON.stringify(next[k]) !== JSON.stringify(old[k]));
export function saveFood(food, f) {
  const exists = food.foods.some((x) => x.id === f.id);
  if (exists) {
    return { ...food, foods: food.foods.map((x) => (x.id === f.id ? { ...x, ...f, edited: x.edited || changedBesidesArchive(x, f) } : x)) };
  }
  return { ...food, foods: [...food.foods, { id: 'fd_' + uid(), brand: '', unit: 'g', portions: [], custom: true, archived: false, ...f }] };
}
export function saveRecipe(food, r) {
  const exists = food.recipes.some((x) => x.id === r.id);
  if (exists) {
    return { ...food, recipes: food.recipes.map((x) => (x.id === r.id ? { ...x, ...r, edited: x.edited || changedBesidesArchive(x, r) } : x)) };
  }
  return { ...food, recipes: [...food.recipes, { id: 'rc_' + uid(), servings: 1, items: [], custom: true, archived: false, ...r }] };
}

// Calorías: null = usar las del perfil.
export const setKcalTarget = (food, kcal, today = todayISO()) => ({
  ...food, settings: { ...food.settings, kcalTarget: kcal == null ? null : Math.round(kcal), lastTargetUpdate: kcal == null ? null : today },
});
// "Ahora no" a la propuesta de Progreso: no se vuelve a proponer en una semana.
export const dismissTarget = (food, kcal, today = todayISO()) => ({
  ...food, settings: { ...food.settings, dismissedTarget: { kcal, date: today } },
});

// ---------- recientes y frecuentes ----------
const keyOf = (e) => (e.recipeId ? `r:${e.recipeId}` : e.foodId ? `f:${e.foodId}` : null);
const alive = (food, k) => (k.startsWith('r:') ? recipeById(food, k.slice(2)) : foodById(food, k.slice(2)));
// Lo último que anotaste, sin repetir: [{ key, foodId|recipeId, g|servings }]
export function recentItems(food, limit = 8) {
  const out = [];
  const seen = new Set();
  for (let i = food.log.length - 1; i >= 0 && out.length < limit; i--) {
    const e = food.log[i];
    const k = keyOf(e);
    if (!k || seen.has(k) || !alive(food, k)) continue;
    seen.add(k);
    out.push({ key: k, foodId: e.foodId, recipeId: e.recipeId, g: e.g, servings: e.servings });
  }
  return out;
}
export function frequentItems(food, limit = 8) {
  const count = new Map();
  food.log.forEach((e) => { const k = keyOf(e); if (k) count.set(k, (count.get(k) || 0) + 1); });
  return [...count.entries()].filter(([k, n]) => n >= 2 && alive(food, k)).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([k]) => k);
}
// La última cantidad que usaste de un alimento (para proponerla).
export function lastAmount(food, foodId) {
  for (let i = food.log.length - 1; i >= 0; i--) if (food.log[i].foodId === foodId && food.log[i].g) return food.log[i].g;
  return null;
}

// Con qué medida mostrar una cantidad guardada en gramos: una porción que dé un número
// entero o medio, mejor entero y, entre esas, la de menos unidades (150 g de fresas =
// 1 taza, no 12,5 fresas; 120 g = 10 fresas). Si ninguna encaja, en gramos (unit -1).
export function pickPortion(portions, g) {
  const near = (x) => Math.abs(x - Math.round(x)) < 1e-6;
  const opts = (portions || [])
    .map((p, i) => ({ unit: i, qty: p.g > 0 ? g / p.g : NaN }))
    .filter((o) => o.qty > 0 && near(o.qty * 2));
  if (!opts.length) return { unit: -1, qty: g };
  opts.sort((x, y) => (near(y.qty) - near(x.qty)) || (x.qty - y.qty));
  return { unit: opts[0].unit, qty: Math.round(opts[0].qty * 100) / 100 };
}

// ---------- objetivos del día (plan 5.7) ----------
// Calorías: las que aceptaste o pusiste a mano; si no, las del perfil. Proteína según tu
// peso; grasa al menos 0,8 g/kg (o el 25 % de las calorías); carbohidratos, el resto.
export function dayTargets(data, food) {
  const s = bodyStats(data);
  const manual = food.settings.kcalTarget;
  const kcal = manual != null ? manual : s.kcal;
  const kg = s.weight ? s.weight.kg : null;
  const protein = s.protein;
  let fat = null;
  let carbs = null;
  if (kcal && kg) {
    fat = Math.round(Math.max(0.8 * kg, (kcal * 0.25) / 9));
    carbs = Math.max(0, Math.round((kcal - (protein || 0) * 4 - fat * 9) / 4));
  }
  return { kcal, protein, fat, carbs, manual: manual != null, stats: s };
}
