// Hojas de la comida (plan 4.6): añadir a un bloque, cantidad, añadido rápido, crear o
// editar alimentos y recetas, ponerle nombre a algo y la lista de alimentos de Ajustes.

import React, { useEffect, useMemo, useState } from 'react';
import { Search, Plus, Trash2, ChevronRight, Zap } from 'lucide-react';
import { useTheme } from '../ui/theme';
import {
  useApp, Sheet, Btn, IconBtn, TextInput, NumInput, Segmented, Chips, Label, Muted, Row, Stepper, ConfirmSheet,
} from '../ui/kit';
import { fmtNum, round } from '../lib/data';
import {
  SLOTS, slotLabel, norm, foodById, recipeById, foodValues, recipeValues, recipeTotals, recentItems, frequentItems,
  lastAmount, addItems, updateEntry, removeEntry, applyMeal, mealValues, templateValues, saveFood, saveRecipe,
  deleteMeal, deleteTemplate, itemValues,
} from '../lib/food';

const kcalText = (v) => `${fmtNum(v, 0)} kcal`;
const gText = (v) => `${fmtNum(v, 1)} g`;
export const macroLine = (v) => `${kcalText(v.kcal)} · P ${gText(v.protein)} · C ${gText(v.carbs)} · G ${gText(v.fat)}`;

// Fila de una lista: nombre, nota y una cifra a la derecha.
export function ListRow({ title, note, right, onClick, muted }) {
  const t = useTheme();
  return (
    <button type="button" onClick={onClick}
      style={{ width: '100%', minHeight: 52, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
        padding: '8px 4px', background: 'transparent', border: 'none', borderTop: `1px solid ${t.surfaceAlt}`,
        color: muted ? t.muted : t.text, textAlign: 'left' }}>
      <span style={{ minWidth: 0, flex: 1 }}>
        <span style={{ display: 'block', fontSize: 15 }}>{title}</span>
        {note ? <span style={{ display: 'block', fontSize: 12, color: t.muted, marginTop: 2 }}>{note}</span> : null}
      </span>
      {right != null ? <span style={{ fontSize: 14, fontWeight: 600, flex: 'none' }}>{right}</span> : null}
    </button>
  );
}

// ---------- ponerle nombre a algo ----------
export function NameSheet({ open, title, label, initial = '', confirmLabel = 'Guardar', onSave, onClose, z = 70 }) {
  const [name, setName] = useState(initial);
  useEffect(() => { if (open) setName(initial); }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title={title} z={z}
      footer={<Btn full variant="primary" onClick={() => { onSave(name); onClose(); }}>{confirmLabel}</Btn>}>
      <div>
        <Label htmlFor="name-sheet">{label}</Label>
        <TextInput id="name-sheet" value={name} onChange={setName} />
      </div>
    </Sheet>
  );
}

// ---------- cantidad de un alimento o receta ----------
// item: { foodId, g } | { recipeId, servings }. Con `entry`, edita una anotación.
export function AmountSheet({ open, item, entry, slot, onDone, onClose, z = 70 }) {
  const t = useTheme();
  const { food, setFood, toast } = useApp();
  const src = entry || item;
  const f = src && src.foodId ? foodById(food, src.foodId) : null;
  const r = src && src.recipeId ? recipeById(food, src.recipeId) : null;
  const quick = !!entry && !f && !r;
  const [unit, setUnit] = useState(-1); // -1 = gramos; si no, índice de la porción
  const [qty, setQty] = useState(100);
  const [q, setQ] = useState({});        // añadido rápido: valores
  useEffect(() => {
    if (!open || !src) return;
    if (quick) { setQ({ name: entry.name, kcal: entry.kcal, protein: entry.protein, carbs: entry.carbs, fat: entry.fat }); return; }
    if (r) { setQty(src.servings ?? 1); return; }
    if (!f) return;
    const g = src.g ?? lastAmount(food, f.id);
    const portions = f.portions || [];
    if (g == null) {
      if (portions.length) { setUnit(0); setQty(1); } else { setUnit(-1); setQty(100); }
      return;
    }
    const i = portions.findIndex((p) => p.g && Math.abs((g / p.g) * 2 - Math.round((g / p.g) * 2)) < 1e-6);
    if (i >= 0) { setUnit(i); setQty(round(g / portions[i].g, 2)); } else { setUnit(-1); setQty(g); }
  }, [open, src && (src.id || src.foodId || src.recipeId)]);
  if (!open || !src || (!f && !r && !quick)) return null;

  const grams = f ? (unit >= 0 ? (qty || 0) * f.portions[unit].g : qty || 0) : null;
  const values = quick ? itemValues(food, q) : f ? foodValues(f, grams) : recipeValues(food, r, qty);
  const save = () => {
    if (quick) {
      if (q.kcal == null) { toast('Escribe las calorías'); return; }
      setFood((fd) => updateEntry(fd, entry.id, { name: (q.name || '').trim() || 'Añadido rápido', kcal: q.kcal, protein: q.protein || 0, carbs: q.carbs || 0, fat: q.fat || 0 }));
    } else {
      if (!qty || qty <= 0) { toast('Indica la cantidad'); return; }
      const patch = f ? { g: round(grams, 1) } : { servings: qty };
      if (entry) setFood((fd) => updateEntry(fd, entry.id, patch));
      else {
        setFood((fd) => addItems(fd, onDone.date, slot, [{ ...(f ? { foodId: f.id } : { recipeId: r.id }), ...patch }]));
        toast(`${(f || r).name}: añadido`);
      }
    }
    onClose();
    if (onDone && onDone.after) onDone.after();
  };
  const title = quick ? 'Añadido rápido' : f ? f.name : r.name;
  return (
    <Sheet open onClose={onClose} title={title} z={z}
      footer={<>
        {entry ? <Btn variant="danger" aria-label="Borrar" onClick={() => { setFood((fd) => removeEntry(fd, entry.id)); toast('Borrado'); onClose(); }}><Trash2 size={18} aria-hidden="true" /></Btn> : null}
        <Btn full variant="primary" onClick={save}>{entry ? 'Guardar' : `Añadir a ${slotLabel(slot).toLowerCase()}`}</Btn>
      </>}>
      {quick ? <QuickFields value={q} onChange={setQ} /> : (
        <>
          {f ? (
            <div>
              <Label>Medida</Label>
              <Chips label="Medida" value={unit} onChange={(u) => {
                if (u === unit) return;
                const g = grams;
                setUnit(u);
                setQty(u >= 0 ? round(g / f.portions[u].g, 2) || 1 : round(g, 1) || 100);
              }}
                options={[{ value: -1, label: f.unit === 'ml' ? 'Mililitros' : 'Gramos' }, ...(f.portions || []).map((p, i) => ({ value: i, label: `${p.label} (${fmtNum(p.g)} ${f.unit})` }))]} />
            </div>
          ) : null}
          <Stepper id="amount" label={f ? (unit >= 0 ? `Cantidad (${f.portions[unit].label})` : f.unit === 'ml' ? 'Mililitros' : 'Gramos') : 'Porciones'}
            value={qty} decimal step={f && unit < 0 ? 10 : 0.5} onChange={setQty} />
          {f && unit >= 0 ? <Muted>= {fmtNum(grams, 1)} {f.unit}</Muted> : null}
          {r ? <Muted>La receta completa son {r.servings} {r.servings === 1 ? 'porción' : 'porciones'}.</Muted> : null}
        </>
      )}
      <div style={{ background: t.surfaceAlt, borderRadius: 12, padding: '10px 12px', display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6, textAlign: 'center' }}>
        {[['kcal', 'kcal', values.kcal, 0], ['Proteína', 'g', values.protein, 1], ['Carbos', 'g', values.carbs, 1], ['Grasa', 'g', values.fat, 1]].map(([l, u, v, d]) => (
          <div key={l}>
            <div style={{ fontSize: 11, color: t.muted }}>{l}</div>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{fmtNum(v, d)}<span style={{ fontSize: 11, fontWeight: 500, color: t.muted }}> {u === 'g' ? 'g' : ''}</span></div>
          </div>
        ))}
      </div>
    </Sheet>
  );
}

function QuickFields({ value, onChange }) {
  const set = (k) => (v) => onChange({ ...value, [k]: v });
  return (
    <>
      <div>
        <Label htmlFor="q-name">Qué fue</Label>
        <TextInput id="q-name" value={value.name || ''} onChange={set('name')} placeholder="Ej.: almuerzo en el corrientazo" />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
        <div><Label htmlFor="q-kcal">Calorías</Label><NumInput id="q-kcal" decimal={false} value={value.kcal ?? null} onChange={set('kcal')} /></div>
        <div><Label htmlFor="q-p">Proteína (g)</Label><NumInput id="q-p" value={value.protein ?? null} onChange={set('protein')} /></div>
        <div><Label htmlFor="q-c">Carbohidratos (g)</Label><NumInput id="q-c" value={value.carbs ?? null} onChange={set('carbs')} placeholder="opcional" /></div>
        <div><Label htmlFor="q-f">Grasa (g)</Label><NumInput id="q-f" value={value.fat ?? null} onChange={set('fat')} placeholder="opcional" /></div>
      </div>
      <Muted style={{ lineHeight: 1.45 }}>Cuando comes fuera, un cálculo aproximado basta. Lo importante es no dejar el día en blanco.</Muted>
    </>
  );
}

export function QuickAddSheet({ open, date, slot, onClose, onAdded }) {
  const { setFood, toast } = useApp();
  const [q, setQ] = useState({});
  useEffect(() => { if (open) setQ({}); }, [open]);
  const save = () => {
    if (q.kcal == null) { toast('Escribe las calorías'); return; }
    setFood((fd) => addItems(fd, date, slot, [{ name: (q.name || '').trim() || 'Añadido rápido', kcal: q.kcal, protein: q.protein || 0, carbs: q.carbs || 0, fat: q.fat || 0 }]));
    toast('Añadido');
    onClose();
    if (onAdded) onAdded();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Añadido rápido" z={70}
      footer={<Btn full variant="primary" onClick={save}>Añadir a {slotLabel(slot).toLowerCase()}</Btn>}>
      <QuickFields value={q} onChange={setQ} />
    </Sheet>
  );
}

// ---------- añadir a un bloque ----------
export function AddFoodSheet({ open, date, slot, onClose }) {
  const t = useTheme();
  const { food, setFood, toast } = useApp();
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const [amount, setAmount] = useState(null);   // { foodId, g } | { recipeId, servings }
  const [quick, setQuick] = useState(false);
  const [newFood, setNewFood] = useState(false);
  const [newRecipe, setNewRecipe] = useState(false);
  useEffect(() => { if (open) { setQ(''); setAll(false); } }, [open]);

  const term = norm(q.trim());
  const results = useMemo(() => {
    if (!term && !all) return [];
    const words = term.split(/\s+/).filter(Boolean);
    const match = (x) => words.every((w) => norm(`${x.name} ${x.brand || ''}`).includes(w));
    const fs = food.foods.filter((x) => !x.archived && match(x)).map((x) => ({ key: 'f:' + x.id, foodId: x.id, name: x.name, note: x.brand || null, kcal: x.kcal, unit: x.unit }));
    const rs = food.recipes.filter((x) => !x.archived && match(x)).map((x) => ({ key: 'r:' + x.id, recipeId: x.id, name: x.name, note: 'Receta', kcal: recipeValues(food, x, 1).kcal }));
    return [...rs, ...fs].sort((a, b) => a.name.localeCompare(b.name, 'es')).slice(0, all && !term ? 400 : 60);
  }, [term, all, food.foods, food.recipes]);
  const meals = [...food.meals].sort((a, b) => (a.slot === slot ? 0 : 1) - (b.slot === slot ? 0 : 1));
  const recents = recentItems(food, 8);
  const frequent = frequentItems(food, 6).filter((k) => !recents.some((r) => r.key === k));
  const after = () => onClose();

  const rowFor = (it, i) => {
    const f = it.foodId ? foodById(food, it.foodId) : null;
    const r = it.recipeId ? recipeById(food, it.recipeId) : null;
    if (!f && !r) return null;
    const note = r ? 'Receta · por porción' : `por 100 ${f.unit}${f.brand ? ` · ${f.brand}` : ''}`;
    return (
      <ListRow key={it.key || i} title={(f || r).name} note={note}
        right={kcalText(r ? recipeValues(food, r, 1).kcal : f.kcal)}
        onClick={() => setAmount(r ? { recipeId: r.id, servings: it.servings ?? 1 } : { foodId: f.id, g: it.g ?? null })} />
    );
  };
  const section = (title, children) => (
    <div>
      <Muted style={{ padding: '0 2px 4px' }}>{title}</Muted>
      {children}
    </div>
  );

  return (
    <>
      <Sheet open={open} onClose={onClose} title={`Añadir a ${slotLabel(slot).toLowerCase()}`} z={60}>
        <div style={{ position: 'relative' }}>
          <Search size={18} aria-hidden="true" style={{ position: 'absolute', left: 12, top: 13, color: t.muted }} />
          <TextInput value={q} onChange={setQ} placeholder="Buscar: arroz, huevo, arepa…" ariaLabel="Buscar alimento" style={{ paddingLeft: 38 }} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
          <Btn size="sm" icon={Zap} onClick={() => setQuick(true)} style={{ padding: '0 6px' }}>Rápido</Btn>
          <Btn size="sm" icon={Plus} onClick={() => setNewFood(true)} style={{ padding: '0 6px' }}>Alimento</Btn>
          <Btn size="sm" icon={Plus} onClick={() => setNewRecipe(true)} style={{ padding: '0 6px' }}>Receta</Btn>
        </div>
        {term || all ? (
          results.length
            ? section(term ? 'Resultados' : 'Todos', results.map(rowFor))
            : <Muted>No hay nada con ese nombre. Créalo con "+ Alimento" (copia la tabla nutricional de la etiqueta).</Muted>
        ) : (
          <>
            {meals.length ? section('Tus comidas guardadas', meals.map((m) => (
              <ListRow key={m.id} title={m.name} note={`${slotLabel(m.slot)} · ${m.items.length} ${m.items.length === 1 ? 'cosa' : 'cosas'}`}
                right={kcalText(mealValues(food, m).kcal)}
                onClick={() => { setFood((fd) => applyMeal(fd, m, date, slot)); toast(`${m.name}: añadida`); onClose(); }} />
            ))) : null}
            {recents.length ? section('Recientes', recents.map(rowFor)) : null}
            {frequent.length ? section('Los que más usas', frequent.map((k) => rowFor(k.startsWith('r:') ? { key: k, recipeId: k.slice(2) } : { key: k, foodId: k.slice(2) }))) : null}
            {!recents.length && !meals.length ? <Muted style={{ lineHeight: 1.45 }}>Busca un alimento por su nombre. Hay unos 100 comunes de Colombia ya cargados, y puedes crear los tuyos.</Muted> : null}
            <Btn variant="ghost" full onClick={() => setAll(true)}>Ver todos los alimentos</Btn>
          </>
        )}
      </Sheet>
      <AmountSheet open={!!amount} item={amount} slot={slot} onDone={{ date, after }} onClose={() => setAmount(null)} />
      <QuickAddSheet open={quick} date={date} slot={slot} onClose={() => setQuick(false)} onAdded={after} />
      <FoodEditorSheet open={newFood} foodItem={null} onClose={() => setNewFood(false)}
        onSaved={(id) => setAmount({ foodId: id, g: null })} initialName={q.trim()} />
      <RecipeEditorSheet open={newRecipe} recipe={null} onClose={() => setNewRecipe(false)}
        onSaved={(id) => setAmount({ recipeId: id, servings: 1 })} />
    </>
  );
}

// ---------- crear / editar alimento ----------
export function FoodEditorSheet({ open, foodItem, onClose, onSaved, initialName = '' }) {
  const t = useTheme();
  const { food, setFood, toast } = useApp();
  const [v, setV] = useState({});
  useEffect(() => {
    if (!open) return;
    setV(foodItem ? { ...foodItem, portions: (foodItem.portions || []).map((p) => ({ ...p })) }
      : { name: initialName, brand: '', unit: 'g', kcal: null, protein: null, carbs: null, fat: null, portions: [] });
  }, [open, foodItem]);
  if (!open) return null;
  const set = (k) => (x) => setV((o) => ({ ...o, [k]: x }));
  const fromMacros = Math.round((v.protein || 0) * 4 + (v.carbs || 0) * 4 + (v.fat || 0) * 9);
  const mismatch = v.kcal != null && fromMacros > 0 && Math.abs(fromMacros - v.kcal) > Math.max(25, v.kcal * 0.2);
  const save = () => {
    const name = (v.name || '').trim();
    if (!name) { toast('Escribe el nombre'); return; }
    if (v.kcal == null) { toast('Escribe las calorías por 100 ' + v.unit); return; }
    const portions = (v.portions || []).filter((p) => (p.label || '').trim() && p.g > 0).map((p) => ({ label: p.label.trim(), g: p.g }));
    const id = foodItem ? foodItem.id : 'fd_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    setFood((fd) => saveFood(fd, { ...v, id, name, brand: (v.brand || '').trim(), protein: v.protein || 0, carbs: v.carbs || 0, fat: v.fat || 0, portions }));
    toast(foodItem ? 'Alimento guardado' : 'Alimento creado');
    onClose();
    if (onSaved) onSaved(id);
  };
  return (
    <Sheet open onClose={onClose} title={foodItem ? 'Editar alimento' : 'Nuevo alimento'} z={80}
      footer={<Btn full variant="primary" onClick={save}>Guardar</Btn>}>
      <div><Label htmlFor="fd-name">Nombre</Label><TextInput id="fd-name" value={v.name || ''} onChange={set('name')} placeholder="Ej.: Arepa de maíz con queso" /></div>
      <div><Label htmlFor="fd-brand">Marca (opcional)</Label><TextInput id="fd-brand" value={v.brand || ''} onChange={set('brand')} placeholder="Ej.: la del supermercado" /></div>
      <div>
        <Label>Se mide en</Label>
        <Segmented label="Unidad" value={v.unit} onChange={set('unit')} options={[{ value: 'g', label: 'Gramos' }, { value: 'ml', label: 'Mililitros' }]} />
      </div>
      <div>
        <Label>Por cada 100 {v.unit} (copia la tabla nutricional)</Label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
          <div><Label htmlFor="fd-kcal">Calorías</Label><NumInput id="fd-kcal" value={v.kcal ?? null} onChange={set('kcal')} /></div>
          <div><Label htmlFor="fd-p">Proteína (g)</Label><NumInput id="fd-p" value={v.protein ?? null} onChange={set('protein')} /></div>
          <div><Label htmlFor="fd-c">Carbohidratos (g)</Label><NumInput id="fd-c" value={v.carbs ?? null} onChange={set('carbs')} /></div>
          <div><Label htmlFor="fd-f">Grasa (g)</Label><NumInput id="fd-f" value={v.fat ?? null} onChange={set('fat')} /></div>
        </div>
        {mismatch ? <Muted style={{ marginTop: 6, color: t.danger }}>Ojo: con esos macros saldrían unas {fromMacros} kcal. Revisa que sean por 100 {v.unit}.</Muted> : null}
      </div>
      <div>
        <Label>Porciones caseras (opcional)</Label>
        {(v.portions || []).map((p, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 84px 44px', gap: 8, marginBottom: 8, alignItems: 'center' }}>
            <TextInput value={p.label} ariaLabel={`Porción ${i + 1}`} placeholder="1 unidad"
              onChange={(x) => setV((o) => ({ ...o, portions: o.portions.map((q, j) => (j === i ? { ...q, label: x } : q)) }))} />
            <NumInput value={p.g ?? null} ariaLabel={`${v.unit} de la porción ${i + 1}`} placeholder={v.unit}
              onChange={(x) => setV((o) => ({ ...o, portions: o.portions.map((q, j) => (j === i ? { ...q, g: x } : q)) }))} />
            <IconBtn icon={Trash2} label="Quitar porción" onClick={() => setV((o) => ({ ...o, portions: o.portions.filter((_, j) => j !== i) }))} />
          </div>
        ))}
        <Btn variant="dashed" full size="sm" icon={Plus} onClick={() => setV((o) => ({ ...o, portions: [...(o.portions || []), { label: '1 unidad', g: null }] }))}>Añadir porción</Btn>
      </div>
      {foodItem ? (
        <div>
          <Label>Visible al buscar</Label>
          <Segmented label="Visible al buscar" value={v.archived ? 'no' : 'si'} onChange={(x) => setV((o) => ({ ...o, archived: x === 'no' }))}
            options={[{ value: 'si', label: 'Visible' }, { value: 'no', label: 'Archivado' }]} />
          <Muted style={{ marginTop: 6 }}>Lo que ya anotaste con este alimento no cambia al editarlo.</Muted>
        </div>
      ) : null}
    </Sheet>
  );
}

// ---------- elegir un alimento (ingredientes de una receta) ----------
function FoodPickerSheet({ open, onClose, onPick }) {
  const t = useTheme();
  const { food } = useApp();
  const [q, setQ] = useState('');
  useEffect(() => { if (open) setQ(''); }, [open]);
  const words = norm(q.trim()).split(/\s+/).filter(Boolean);
  const list = food.foods.filter((x) => !x.archived && words.every((w) => norm(`${x.name} ${x.brand || ''}`).includes(w)))
    .sort((a, b) => a.name.localeCompare(b.name, 'es')).slice(0, words.length ? 60 : 400);
  return (
    <Sheet open={open} onClose={onClose} title="Añadir ingrediente" z={90}>
      <div style={{ position: 'relative' }}>
        <Search size={18} aria-hidden="true" style={{ position: 'absolute', left: 12, top: 13, color: t.muted }} />
        <TextInput value={q} onChange={setQ} placeholder="Buscar alimento" ariaLabel="Buscar alimento" style={{ paddingLeft: 38 }} />
      </div>
      {list.map((x) => (
        <ListRow key={x.id} title={x.name} note={x.brand || null} right={`${fmtNum(x.kcal, 0)} kcal`} onClick={() => { onPick(x); onClose(); }} />
      ))}
    </Sheet>
  );
}

// ---------- crear / editar receta ----------
export function RecipeEditorSheet({ open, recipe, onClose, onSaved }) {
  const t = useTheme();
  const { food, setFood, toast } = useApp();
  const [name, setName] = useState('');
  const [servings, setServings] = useState(1);
  const [items, setItems] = useState([]);
  const [archived, setArchived] = useState(false);
  const [picking, setPicking] = useState(false);
  useEffect(() => {
    if (!open) return;
    setName(recipe ? recipe.name : '');
    setServings(recipe ? recipe.servings : 1);
    setItems(recipe ? recipe.items.map((it) => ({ ...it })) : []);
    setArchived(recipe ? !!recipe.archived : false);
  }, [open, recipe]);
  if (!open) return null;
  const draft = { servings: servings || 1, items };
  const per = recipeValues(food, draft, 1);
  const total = recipeTotals(food, draft);
  const save = () => {
    if (!name.trim()) { toast('Ponle un nombre a la receta'); return; }
    if (!items.length) { toast('Añade al menos un ingrediente'); return; }
    const id = recipe ? recipe.id : 'rc_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    setFood((fd) => saveRecipe(fd, { ...(recipe || {}), id, name: name.trim(), servings: servings || 1, items: items.filter((it) => it.g > 0), archived }));
    toast(recipe ? 'Receta guardada' : 'Receta creada');
    onClose();
    if (onSaved) onSaved(id);
  };
  return (
    <>
      <Sheet open onClose={onClose} title={recipe ? 'Editar receta' : 'Nueva receta'} z={80}
        footer={<Btn full variant="primary" onClick={save}>Guardar receta</Btn>}>
        <div><Label htmlFor="rc-name">Nombre</Label><TextInput id="rc-name" value={name} onChange={setName} placeholder="Ej.: Mi batido de proteína" /></div>
        <div style={{ maxWidth: 220 }}>
          <Stepper id="rc-serv" label="Porciones que salen" value={servings} step={1} onChange={(x) => setServings(Math.max(1, x || 1))} />
        </div>
        <div>
          <Label>Ingredientes (en crudo, como los pesas)</Label>
          {items.map((it, i) => {
            const f = foodById(food, it.foodId);
            return (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 84px 44px', gap: 8, marginBottom: 8, alignItems: 'center' }}>
                <span style={{ fontSize: 14, minWidth: 0 }}>{f ? f.name : 'Alimento borrado'}<span style={{ color: t.muted }}> · {f ? f.unit : 'g'}</span></span>
                <NumInput value={it.g ?? null} ariaLabel={`Cantidad de ${f ? f.name : 'ingrediente'}`}
                  onChange={(x) => setItems((xs) => xs.map((y, j) => (j === i ? { ...y, g: x } : y)))} />
                <IconBtn icon={Trash2} label="Quitar ingrediente" onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))} />
              </div>
            );
          })}
          <Btn variant="dashed" full size="sm" icon={Plus} onClick={() => setPicking(true)}>Añadir ingrediente</Btn>
        </div>
        <div style={{ background: t.surfaceAlt, borderRadius: 12, padding: '10px 12px', fontSize: 14, lineHeight: 1.5 }}>
          <div><b>Por porción:</b> {macroLine(per)}</div>
          <Muted>Receta completa: {fmtNum(total.kcal, 0)} kcal · {fmtNum(total.protein, 0)} g de proteína</Muted>
        </div>
        {recipe ? (
          <Segmented label="Visible al buscar" value={archived ? 'no' : 'si'} onChange={(x) => setArchived(x === 'no')}
            options={[{ value: 'si', label: 'Visible' }, { value: 'no', label: 'Archivada' }]} />
        ) : null}
      </Sheet>
      <FoodPickerSheet open={picking} onClose={() => setPicking(false)}
        onPick={(f) => setItems((xs) => [...xs, { foodId: f.id, g: f.portions && f.portions[0] ? f.portions[0].g : 100 }])} />
    </>
  );
}

// ---------- alimentos, recetas, comidas y días tipo (Ajustes) ----------
export function FoodsSheet({ open, onClose }) {
  const { food, setFood, toast } = useApp();
  const [view, setView] = useState('foods');
  const [q, setQ] = useState('');
  const [editFood, setEditFood] = useState(undefined);     // undefined = cerrado, null = nuevo
  const [editRecipe, setEditRecipe] = useState(undefined);
  const [confirm, setConfirm] = useState(null);           // { kind, item }
  const words = norm(q.trim()).split(/\s+/).filter(Boolean);
  const match = (x) => words.every((w) => norm(`${x.name} ${x.brand || ''}`).includes(w));
  const byName = (a, b) => a.name.localeCompare(b.name, 'es');
  return (
    <>
      <Sheet open={open} onClose={onClose} title="Alimentos">
        <Segmented label="Qué ver" value={view} onChange={setView}
          options={[{ value: 'foods', label: 'Alimentos' }, { value: 'recipes', label: 'Recetas' }, { value: 'meals', label: 'Comidas' }, { value: 'days', label: 'Días tipo' }]} />
        {view === 'foods' || view === 'recipes' ? (
          <TextInput value={q} onChange={setQ} placeholder="Buscar" ariaLabel="Buscar" />
        ) : null}
        {view === 'foods' ? (
          <>
            <Btn variant="dashed" full icon={Plus} onClick={() => setEditFood(null)}>Nuevo alimento</Btn>
            {food.foods.filter(match).sort(byName).map((x) => (
              <ListRow key={x.id} muted={x.archived} title={`${x.name}${x.archived ? ' · archivado' : ''}`}
                note={`${x.custom ? 'Tuyo' : 'Precargado'}${x.brand ? ` · ${x.brand}` : ''} · por 100 ${x.unit}`}
                right={`${fmtNum(x.kcal, 0)} kcal`} onClick={() => setEditFood(x)} />
            ))}
          </>
        ) : null}
        {view === 'recipes' ? (
          <>
            <Btn variant="dashed" full icon={Plus} onClick={() => setEditRecipe(null)}>Nueva receta</Btn>
            {food.recipes.filter(match).sort(byName).map((x) => (
              <ListRow key={x.id} muted={x.archived} title={`${x.name}${x.archived ? ' · archivada' : ''}`}
                note={`${x.items.length} ingredientes · ${x.servings} ${x.servings === 1 ? 'porción' : 'porciones'}`}
                right={`${fmtNum(recipeValues(food, x, 1).kcal, 0)} kcal`} onClick={() => setEditRecipe(x)} />
            ))}
          </>
        ) : null}
        {view === 'meals' ? (
          food.meals.length ? food.meals.map((m) => (
            <Row key={m.id}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15 }}>{m.name}</div>
                <Muted>{slotLabel(m.slot)} · {fmtNum(mealValues(food, m).kcal, 0)} kcal</Muted>
              </div>
              <IconBtn icon={Trash2} label={`Borrar ${m.name}`} onClick={() => setConfirm({ kind: 'meal', item: m })} />
            </Row>
          )) : <Muted style={{ lineHeight: 1.45 }}>Aún no hay comidas guardadas. En Comida, toca "Guardar como comida" debajo de un bloque.</Muted>
        ) : null}
        {view === 'days' ? (
          food.dayTemplates.length ? food.dayTemplates.map((d) => (
            <Row key={d.id}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15 }}>{d.name}</div>
                <Muted>{d.items.length} cosas · {fmtNum(templateValues(food, d).kcal, 0)} kcal</Muted>
              </div>
              <IconBtn icon={Trash2} label={`Borrar ${d.name}`} onClick={() => setConfirm({ kind: 'day', item: d })} />
            </Row>
          )) : <Muted style={{ lineHeight: 1.45 }}>Aún no hay días tipo. En Comida, anota un día normal y toca "Guardar como día tipo".</Muted>
        ) : null}
      </Sheet>
      <FoodEditorSheet open={editFood !== undefined} foodItem={editFood || null} onClose={() => setEditFood(undefined)} />
      <RecipeEditorSheet open={editRecipe !== undefined} recipe={editRecipe || null} onClose={() => setEditRecipe(undefined)} />
      <ConfirmSheet open={!!confirm} onClose={() => setConfirm(null)} danger title="Borrar"
        message={confirm ? `Se borra "${confirm.item.name}". Lo que ya anotaste no cambia.` : ''} confirmLabel="Borrar"
        onConfirm={() => {
          setFood((fd) => (confirm.kind === 'meal' ? deleteMeal(fd, confirm.item.id) : deleteTemplate(fd, confirm.item.id)));
          toast('Borrado');
        }} />
    </>
  );
}

export { SLOTS };
