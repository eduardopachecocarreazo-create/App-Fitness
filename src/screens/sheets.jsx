// Hojas inferiores compartidas: elegir/crear ejercicio, rutinas, peso corporal y medidas.

import React, { useEffect, useMemo, useState } from 'react';
import { Search, Plus, ArrowUp, ArrowDown, Trash2, ChevronRight } from 'lucide-react';
import { useTheme } from '../ui/theme';
import {
  useApp, Sheet, Btn, IconBtn, TextInput, NumInput, DateInput, Segmented, Chips, Label, Muted, Row, ConfirmSheet,
} from '../ui/kit';
import { GROUPS, KINDS, todayISO, uid, fmtNum } from '../lib/data';
import { DemoButton, ExerciseDemoSheet } from './demo';
import {
  saveExercise, exerciseHasHistory, saveRoutine, deleteRoutine, exerciseById, isStack,
  setBodyweight, deleteBodyweight, setMeasurement, deleteMeasurement, MEASURES,
} from '../lib/workout';

const KIND_OPTIONS = [
  { value: 'reps', label: 'Reps' },
  { value: 'weight_reps', label: 'Peso + reps' },
  { value: 'time', label: 'Tiempo' },
];
const kindLabel = (e) => (isStack(e) ? 'Placas + reps' : e.kind === 'weight_reps' ? 'Kg + reps' : KIND_OPTIONS.find((k) => k.value === e.kind)?.label);

// ---------- crear / editar ejercicio ----------
export function ExerciseEditorSheet({ open, exercise, onClose, onSaved, z = 60 }) {
  const { data, setData, toast } = useApp();
  const [name, setName] = useState('');
  const [kind, setKind] = useState('reps');
  const [group, setGroup] = useState(GROUPS[0]);
  const [archived, setArchived] = useState(false);
  const [load, setLoad] = useState('kg');
  const [repMin, setRepMin] = useState(8);
  const [repMax, setRepMax] = useState(12);
  const [stepKg, setStepKg] = useState(null);
  const [demo, setDemo] = useState(false);
  useEffect(() => {
    if (!open) return;
    setDemo(false);
    setName(exercise ? exercise.name : '');
    setKind(exercise ? exercise.kind : 'reps');
    setGroup(exercise ? exercise.group : GROUPS[0]);
    setArchived(exercise ? !!exercise.archived : false);
    setLoad(exercise && exercise.load === 'stack' ? 'stack' : 'kg');
    setRepMin(exercise ? exercise.repMin ?? 8 : 8);
    setRepMax(exercise ? exercise.repMax ?? 12 : 12);
    setStepKg(exercise ? exercise.stepKg ?? null : null);
  }, [open, exercise]);
  const locked = exercise && exerciseHasHistory(data, exercise.id);
  const save = () => {
    const clean = name.trim();
    if (!clean) { toast('Escribe un nombre'); return; }
    const dup = data.exercises.find((e) => e.name.toLowerCase() === clean.toLowerCase() && (!exercise || e.id !== exercise.id));
    if (dup) { toast('Ya existe un ejercicio con ese nombre'); return; }
    if (kind === 'weight_reps' && (!repMin || !repMax || repMin > repMax || repMax > 50)) { toast('Revisa el rango de repeticiones, por ejemplo 8 a 12'); return; }
    const id = exercise ? exercise.id : 'ex_' + uid();
    setData((d) => saveExercise(d, { ...(exercise || {}), id, name: clean, kind, group, archived, load, repMin, repMax, stepKg }));
    onClose();
    if (onSaved) onSaved(id);
  };
  return (
    <>
    <Sheet open={open} onClose={onClose} title={exercise ? 'Editar ejercicio' : 'Nuevo ejercicio'} z={z}
      footer={<Btn full variant="primary" onClick={save}>Guardar</Btn>}>
      {exercise ? <DemoButton exercise={exercise} onOpen={() => setDemo(true)} style={{ alignSelf: 'flex-start' }} /> : null}
      <div>
        <Label htmlFor="ex-name">Nombre</Label>
        <TextInput id="ex-name" value={name} onChange={setName} placeholder="Ej.: Flexiones diamante" />
      </div>
      <div>
        <Label>Cómo se mide</Label>
        {locked
          ? <Muted>{KINDS[kind]}. No se puede cambiar porque ya tiene series registradas.</Muted>
          : <Segmented label="Cómo se mide" options={KIND_OPTIONS} value={kind} onChange={setKind} />}
      </div>
      {kind === 'weight_reps' ? (
        <>
          <div>
            <Label>Con qué se hace</Label>
            <Segmented label="Con qué se hace" value={load} onChange={setLoad}
              options={[{ value: 'kg', label: 'Peso libre (kg)' }, { value: 'stack', label: 'Máquina (placas)' }]} />
          </div>
          <div>
            <Label>Rango de repeticiones</Label>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)', gap: 8, alignItems: 'center' }}>
              <NumInput decimal={false} value={repMin} ariaLabel="Repeticiones mínimas" onChange={setRepMin} />
              <span>a</span>
              <NumInput decimal={false} value={repMax} ariaLabel="Repeticiones máximas" onChange={setRepMax} />
            </div>
            <Muted style={{ marginTop: 6, lineHeight: 1.45 }}>Cuando hagas el máximo en todas las series, la app te dirá que subas de peso.</Muted>
          </div>
          {load === 'kg' ? (
            <div>
              <Label>Cuánto subir de peso</Label>
              <Chips label="Cuánto subir de peso" value={stepKg} onChange={setStepKg}
                options={[{ value: null, label: `Como en Ajustes (${fmtNum(data.settings.weightStepKg)} kg)` }, ...[1, 2, 2.5, 5].map((x) => ({ value: x, label: `${fmtNum(x)} kg` }))]} />
            </div>
          ) : <Muted>En la máquina se sube de placa en placa.</Muted>}
        </>
      ) : null}
      <div>
        <Label>Grupo</Label>
        <Chips label="Grupo" options={GROUPS.map((g) => ({ value: g, label: g }))} value={group} onChange={setGroup} />
      </div>
      {exercise ? (
        <div>
          <Label>Visible en las listas</Label>
          <Segmented label="Visible en las listas" value={archived ? 'no' : 'si'} onChange={(v) => setArchived(v === 'no')}
            options={[{ value: 'si', label: 'Visible' }, { value: 'no', label: 'Archivado' }]} />
          <Muted style={{ marginTop: 6 }}>Un ejercicio archivado no aparece al elegir, pero conserva su historial.</Muted>
        </div>
      ) : null}
    </Sheet>
    <ExerciseDemoSheet open={open && demo} exercise={exercise} onClose={() => setDemo(false)} z={z + 10} />
    </>
  );
}

// ---------- elegir ejercicio ----------
export function ExercisePickerSheet({ open, onClose, onPick, exclude = [], title = 'Añadir ejercicio', z = 55 }) {
  const t = useTheme();
  const { data } = useApp();
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  useEffect(() => { if (open) setQ(''); }, [open]);
  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = data.exercises.filter((e) => !e.archived && !exclude.includes(e.id) && (!term || e.name.toLowerCase().includes(term)));
    const order = [...GROUPS, ...new Set(list.map((e) => e.group).filter((g) => !GROUPS.includes(g)))];
    return order.map((g) => ({ g, items: list.filter((e) => e.group === g).sort((a, b) => a.name.localeCompare(b.name, 'es')) }))
      .filter((x) => x.items.length);
  }, [data.exercises, q, exclude]);
  return (
    <>
      <Sheet open={open} onClose={onClose} title={title} z={z}>
        <div style={{ position: 'relative' }}>
          <Search size={18} aria-hidden="true" style={{ position: 'absolute', left: 12, top: 13, color: t.muted }} />
          <TextInput value={q} onChange={setQ} placeholder="Buscar ejercicio" ariaLabel="Buscar ejercicio" style={{ paddingLeft: 38 }} />
        </div>
        <Btn variant="dashed" full icon={Plus} onClick={() => setCreating(true)}>Crear ejercicio nuevo</Btn>
        {groups.length === 0 ? <Muted>No hay ejercicios con ese nombre. Puedes crearlo.</Muted> : null}
        {groups.map(({ g, items }) => (
          <div key={g}>
            <Muted style={{ padding: '0 2px 4px' }}>{g}</Muted>
            {items.map((e) => (
              <button key={e.id} type="button" onClick={() => { onPick(e.id); onClose(); }}
                style={{ width: '100%', minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
                  padding: '10px 4px', background: 'transparent', border: 'none', borderTop: `1px solid ${t.line}`,
                  color: t.text, fontSize: 15, textAlign: 'left' }}>
                <span>{e.name}</span>
                <span style={{ fontSize: 12, color: t.muted, flex: 'none' }}>{kindLabel(e)}</span>
              </button>
            ))}
          </div>
        ))}
      </Sheet>
      <ExerciseEditorSheet open={creating} exercise={null} onClose={() => setCreating(false)} z={z + 10}
        onSaved={(id) => { if (id) { onPick(id); onClose(); } }} />
    </>
  );
}

// ---------- lista de ejercicios (Ajustes) ----------
export function ExercisesSheet({ open, onClose }) {
  const t = useTheme();
  const { data } = useApp();
  const [editing, setEditing] = useState(undefined); // undefined = cerrado, null = nuevo
  const [showArchived, setShowArchived] = useState(false);
  const list = data.exercises.filter((e) => showArchived || !e.archived);
  return (
    <>
      <Sheet open={open} onClose={onClose} title="Ejercicios">
        <Btn variant="dashed" full icon={Plus} onClick={() => setEditing(null)}>Nuevo ejercicio</Btn>
        <Segmented label="Qué mostrar" value={showArchived ? 'all' : 'visible'} onChange={(v) => setShowArchived(v === 'all')}
          options={[{ value: 'visible', label: 'Visibles' }, { value: 'all', label: 'Todos' }]} />
        {GROUPS.map((g) => {
          const items = list.filter((e) => e.group === g).sort((a, b) => a.name.localeCompare(b.name, 'es'));
          if (!items.length) return null;
          return (
            <div key={g}>
              <Muted style={{ padding: '0 2px 4px' }}>{g}</Muted>
              {items.map((e) => (
                <button key={e.id} type="button" onClick={() => setEditing(e)}
                  style={{ width: '100%', minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
                    padding: '10px 4px', background: 'transparent', border: 'none', borderTop: `1px solid ${t.line}`,
                    color: e.archived ? t.muted : t.text, fontSize: 15, textAlign: 'left' }}>
                  <span>{e.name}{e.archived ? ' · archivado' : ''}</span>
                  <ChevronRight size={18} aria-hidden="true" color={t.muted} />
                </button>
              ))}
            </div>
          );
        })}
      </Sheet>
      <ExerciseEditorSheet open={editing !== undefined} exercise={editing || null} onClose={() => setEditing(undefined)} />
    </>
  );
}

// ---------- crear / editar rutina ----------
export function RoutineEditorSheet({ open, routine, onClose }) {
  const t = useTheme();
  const { data, setData, toast } = useApp();
  const [name, setName] = useState('');
  const [items, setItems] = useState([]);
  const [picking, setPicking] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => {
    if (!open) return;
    setName(routine ? routine.name : `Rutina ${String.fromCharCode(65 + data.routines.length)}`);
    setItems(routine ? routine.items.map((it) => ({ ...it, key: uid() })) : []);
  }, [open, routine]);
  const patch = (i, p) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const move = (i, dir) => setItems((xs) => {
    const to = i + dir;
    if (to < 0 || to >= xs.length) return xs;
    const c = [...xs]; [c[i], c[to]] = [c[to], c[i]]; return c;
  });
  const save = () => {
    if (!name.trim()) { toast('Ponle un nombre a la rutina'); return; }
    if (!items.length) { toast('Añade al menos un ejercicio'); return; }
    const clean = items.map(({ key, ...it }) => it);
    setData((d) => saveRoutine(d, { ...(routine || {}), name: name.trim(), items: clean }));
    toast('Rutina guardada');
    onClose();
  };
  return (
    <>
      <Sheet open={open} onClose={onClose} title={routine ? 'Editar rutina' : 'Nueva rutina'}
        footer={<>
          {routine ? <Btn variant="danger" onClick={() => setConfirmDelete(true)} aria-label="Borrar rutina"><Trash2 size={18} aria-hidden="true" /></Btn> : null}
          <Btn full variant="primary" onClick={save}>Guardar rutina</Btn>
        </>}>
        <div>
          <Label htmlFor="rt-name">Nombre</Label>
          <TextInput id="rt-name" value={name} onChange={setName} placeholder="Ej.: Rutina A · Tren inferior" />
        </div>
        {items.map((it, i) => {
          const ex = exerciseById(data, it.exerciseId);
          const kind = ex ? ex.kind : 'reps';
          // Con peso, el peso de cada día lo sugiere la progresión; en kg se puede fijar uno de partida.
          const showKg = kind === 'weight_reps' && !isStack(ex);
          return (
            <div key={it.key} style={{ background: t.surfaceAlt, borderRadius: 14, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <Row gap={4}>
                <div style={{ fontWeight: 600, fontSize: 15, flex: 1 }}>{ex ? ex.name : 'Ejercicio borrado'}</div>
                <IconBtn icon={ArrowUp} label="Subir" onClick={() => move(i, -1)} disabled={i === 0} />
                <IconBtn icon={ArrowDown} label="Bajar" onClick={() => move(i, 1)} disabled={i === items.length - 1} />
                <IconBtn icon={Trash2} label="Quitar de la rutina" color={t.danger} onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))} />
              </Row>
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${showKg ? 3 : 2}, minmax(0, 1fr))`, gap: 8 }}>
                <div><Label>Series</Label><NumInput decimal={false} value={it.sets} ariaLabel="Series" onChange={(v) => patch(i, { sets: v == null ? 1 : Math.max(1, Math.min(20, v)) })} /></div>
                {showKg ? <div><Label>Kg objetivo</Label><NumInput value={it.targetKg} ariaLabel="Kg objetivo" placeholder="—" onChange={(v) => patch(i, { targetKg: v })} /></div> : null}
                {kind === 'time'
                  ? <div><Label>Segundos</Label><NumInput decimal={false} value={it.targetSec} ariaLabel="Segundos objetivo" placeholder="—" onChange={(v) => patch(i, { targetSec: v })} /></div>
                  : <div><Label>Reps objetivo</Label><NumInput decimal={false} value={it.targetReps} ariaLabel="Repeticiones objetivo" placeholder="—" onChange={(v) => patch(i, { targetReps: v })} /></div>}
              </div>
            </div>
          );
        })}
        <Btn variant="dashed" full icon={Plus} onClick={() => setPicking(true)}>Añadir ejercicio</Btn>
      </Sheet>
      <ExercisePickerSheet open={picking} onClose={() => setPicking(false)} z={60}
        exclude={items.map((x) => x.exerciseId)}
        onPick={(id) => setItems((xs) => [...xs, { key: uid(), exerciseId: id, sets: 3, targetReps: null, targetKg: null, targetSec: null }])} />
      <ConfirmSheet open={confirmDelete} onClose={() => setConfirmDelete(false)} danger title="Borrar rutina"
        message="Se borra la rutina. Los entrenos que hiciste con ella se conservan en el historial."
        confirmLabel="Borrar" onConfirm={() => { setData((d) => deleteRoutine(d, routine.id)); onClose(); toast('Rutina borrada'); }} />
    </>
  );
}

// ---------- peso corporal ----------
export function BodyweightSheet({ open, onClose, initialDate }) {
  const { data, setData, toast } = useApp();
  const [date, setDate] = useState(todayISO());
  const [kg, setKg] = useState(null);
  useEffect(() => {
    if (!open) return;
    const d = initialDate || todayISO();
    setDate(d);
    const e = data.bodyweight.find((b) => b.date === d);
    setKg(e ? e.kg : null);
  }, [open, initialDate]);
  const existing = data.bodyweight.find((b) => b.date === date);
  const last = [...data.bodyweight].reverse().find((b) => b.date !== date);
  const save = () => {
    if (kg == null || kg < 20 || kg > 400) { toast('Escribe un peso válido en kg'); return; }
    setData((d) => setBodyweight(d, date, kg));
    toast('Peso guardado');
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Peso corporal"
      footer={<>
        {existing ? <Btn variant="danger" onClick={() => { setData((d) => deleteBodyweight(d, date)); onClose(); toast('Registro borrado'); }}>Borrar</Btn> : null}
        <Btn full variant="primary" onClick={save}>Guardar</Btn>
      </>}>
      <div>
        <Label htmlFor="bw-date">Fecha</Label>
        <DateInput id="bw-date" value={date} max={todayISO()} onChange={(d) => { setDate(d); const e = data.bodyweight.find((b) => b.date === d); setKg(e ? e.kg : null); }} />
      </div>
      <div>
        <Label htmlFor="bw-kg">Kg</Label>
        <NumInput id="bw-kg" value={kg} onChange={setKg} placeholder={last ? last.kg : '70,0'} style={{ fontSize: 22, height: 52 }} />
      </div>
      <Muted>Mejor en ayunas y a la misma hora. La app usará la media de cada semana, porque el dato diario sube y baja por agua y comida.</Muted>
    </Sheet>
  );
}

// ---------- medidas ----------
export function MeasurementsSheet({ open, onClose, initialDate }) {
  const t = useTheme();
  const { data, setData, toast } = useApp();
  const [date, setDate] = useState(todayISO());
  const [vals, setVals] = useState({});
  const load = (d) => {
    const e = data.measurements.find((m) => m.date === d);
    setVals(e ? Object.fromEntries(MEASURES.map(({ key }) => [key, e[key] ?? null])) : {});
  };
  useEffect(() => {
    if (!open) return;
    const d = initialDate || todayISO();
    setDate(d);
    load(d);
  }, [open, initialDate]);
  const existing = data.measurements.find((m) => m.date === date);
  const last = [...data.measurements].reverse().find((m) => m.date !== date);
  const save = () => {
    const entry = { date };
    let any = false;
    MEASURES.forEach(({ key }) => { entry[key] = vals[key] ?? null; if (entry[key] != null) any = true; });
    if (!any) { toast('Escribe al menos una medida'); return; }
    setData((d) => setMeasurement(d, entry));
    toast('Medidas guardadas');
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Medidas"
      footer={<>
        {existing ? <Btn variant="danger" onClick={() => { setData((d) => deleteMeasurement(d, date)); onClose(); toast('Medidas borradas'); }}>Borrar</Btn> : null}
        <Btn full variant="primary" onClick={save}>Guardar</Btn>
      </>}>
      <div>
        <Label htmlFor="ms-date">Fecha</Label>
        <DateInput id="ms-date" value={date} max={todayISO()} onChange={(d) => { setDate(d); load(d); }} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {MEASURES.map(({ key, label, help }) => (
          <div key={key} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 96px', gap: 10, alignItems: 'center' }}>
            <label htmlFor={`ms-${key}`} style={{ minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 600 }}>{label} <span style={{ fontWeight: 400, color: t.muted }}>(cm)</span></div>
              <div style={{ fontSize: 12, color: t.muted, lineHeight: 1.35 }}>{help}</div>
            </label>
            <NumInput id={`ms-${key}`} value={vals[key] ?? null} placeholder={last ? last[key] : null}
              onChange={(v) => setVals((x) => ({ ...x, [key]: v }))} />
          </div>
        ))}
      </div>
      <Muted style={{ lineHeight: 1.45 }}>Mide siempre en el mismo punto, en ayunas y relajado. Basta con cada 2 a 4 semanas. Ese día, hazte también las fotos.</Muted>
    </Sheet>
  );
}
