// Entreno en curso (y edición de un entreno pasado). Dos modos de registro:
// "Lista de series" y "Una serie cada vez". Plan, sección 4.2.

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check, Plus, Minus, Trash2, ArrowUp, ArrowDown, Trophy, TrendingUp } from 'lucide-react';
import { useTheme, ThemeContext, fieldTheme } from '../ui/theme';
import {
  useApp, Btn, IconBtn, Card, Row, Muted, Label, NumInput, Stepper, Sheet, ConfirmSheet, Chips, TextArea, TextInput, Segmented,
} from '../ui/kit';
import { ExercisePickerSheet } from './sheets';
import { DemoButton, ExerciseDemoSheet } from './demo';
import { fmtClock, fmtDateLong, fmtDateRelative, fmtDuration, fmtNum, fmtSec, KINDS, plural, round } from '../lib/data';
import {
  sessionById, sessionTitle, exerciseById, setsOf, lastPerformance, describeSets, setLabel, placeholderFor, missingFor,
  updateSession, updateSet, addSet, removeSet, addExerciseToSession, removeExerciseFromSession, moveExercise,
  finishSession, deleteSession, cleanEditedSession, doneSetsCount, unitFor, loadValue, progressionFor, recordIds, STRENGTH_TEST,
  valuesFor, isLogging, loggedProblems,
} from '../lib/workout';

// ---------- reloj y sonido ----------
function useNow(active, ms = 500) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [active, ms]);
  return now;
}

// iOS solo deja sonar audio si se "desbloquea" durante un toque: se hace al marcar una serie.
let audioCtx = null;
function unlockAudio() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  } catch (e) { /* sin sonido */ }
}
function beep() {
  try {
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    if (!audioCtx) return;
    const t0 = audioCtx.currentTime;
    [0, 0.25].forEach((off) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, t0 + off);
      g.gain.exponentialRampToValueAtTime(0.3, t0 + off + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.18);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(t0 + off); o.stop(t0 + off + 0.2);
    });
  } catch (e) { /* sin sonido */ }
}

// Cambiar el peso de una serie: con placas se guardan las placas y los kg que salen.
const loadPatch = (v, pk) => (pk ? { plates: v, kg: v == null ? null : round(v * pk, 2) } : { kg: v });
const shortLabel = (kind, s, pk = null) => {
  if (!s) return '—';
  if (kind === 'weight_reps') return `${fmtNum(loadValue(s, pk), 2)} × ${s.reps}`;
  if (kind === 'time') return fmtSec(s.sec);
  return String(s.reps);
};

// ¿Esta serie, marcada como hecha con estos valores, sería un récord?
function wouldBeRecord(data, set, values) {
  const next = updateSet(data, set.id, { ...values, done: true });
  return recordIds(next).has(set.id);
}

export default function Workout({ sessionId, onClose, onFinished }) {
  const t = useTheme();
  const { data, setData, toast } = useApp();
  const session = sessionById(data, sessionId);
  const editMode = !!session && session.endedAt != null;
  // Anotando un entreno ya hecho: lista de series, sin reloj ni descansos.
  const logging = isLogging(session);
  const mode = editMode || logging ? 'list' : data.settings.logMode;
  const [picking, setPicking] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [removeEx, setRemoveEx] = useState(null);
  const now = useNow(!!session && !editMode && !logging, 500);
  const firedRef = useRef(null);

  useEffect(() => { if (!session) onClose(); }, [!!session]);

  // Fin del descanso: suena y avisa (si la app estuvo cerrada mucho rato, se limpia sin sonar).
  const restEndsAt = session ? session.restEndsAt : null;
  useEffect(() => {
    if (!restEndsAt || now < restEndsAt || firedRef.current === restEndsAt) return;
    firedRef.current = restEndsAt;
    if (now - restEndsAt < 5000) {
      beep();
      toast('Descanso terminado. ¡A por la siguiente serie!');
    }
    setData((d) => updateSession(d, sessionId, { restEndsAt: null }));
  }, [now, restEndsAt]);

  if (!session) return null;

  const exIds = session.exerciseIds;
  const allSets = setsOf(data, session.id);
  const doneCount = allSets.filter((s) => s.done).length;
  const current = Math.min(session.current || 0, Math.max(0, exIds.length - 1));
  const setCurrent = (i) => setData((d) => updateSession(d, session.id, { current: i }));
  const startRest = () => {
    if (editMode || logging) return;
    setData((d) => updateSession(d, session.id, { restEndsAt: Date.now() + (d.settings.restSec || 90) * 1000 }));
  };
  const resting = !editMode && restEndsAt && restEndsAt > now;

  // En B y C la cabecera va sobre el bloque de color; la franja de la hora, no.
  const headTheme = t.field ? fieldTheme(t) : t;
  const header = (
    <header style={{ position: 'sticky', top: 0, zIndex: 5, background: t.bg, paddingTop: 'env(safe-area-inset-top)' }}>
    <ThemeContext.Provider value={headTheme}>
    <div style={{ background: t.fieldBg || t.bg, color: headTheme.text, padding: '8px 12px 12px 4px', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <Row gap={6}>
        <IconBtn icon={ChevronDown} label={editMode ? 'Volver' : 'Minimizar el entreno'} onClick={onClose} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <Muted>{editMode ? `Editando · ${fmtDateLong(session.date)}` : logging ? `Anotando · ${fmtDateLong(session.date)}`
            : `${fmtDateLong(session.date)} · ${fmtClock(now - session.startedAt)}`}</Muted>
          <div style={{ ...t.display, fontSize: 22 * t.displayScale, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {sessionTitle(data, session)}
          </div>
        </div>
        {editMode
          ? <Btn variant="primary" onClick={() => { setData((d) => cleanEditedSession(d, session.id)); toast('Cambios guardados'); onClose(); }}>Listo</Btn>
          : logging ? <Btn variant="primary" onClick={() => setFinishing(true)}>Guardar</Btn>
          : <Btn variant="outline" onClick={() => setFinishing(true)}>Terminar</Btn>}
      </Row>
      {exIds.length ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingLeft: 12 }}>
          <Row style={{ fontSize: 13, color: headTheme.muted }}>
            <span>Ejercicio {current + 1} de {exIds.length}</span>
            <span>{doneCount} de {plural(allSets.length, 'serie', 'series')}</span>
          </Row>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${exIds.length}, minmax(0, 1fr))`, gap: 4 }}>
            {exIds.map((id) => {
              const ss = allSets.filter((s) => s.exerciseId === id);
              const d = ss.filter((s) => s.done).length;
              const bg = ss.length && d === ss.length ? headTheme.mark : d ? `${headTheme.mark}8C` : t.field ? 'rgba(0,0,0,0.15)' : t.line;
              return <div key={id} style={{ height: 4, borderRadius: 2, background: bg }} />;
            })}
          </div>
        </div>
      ) : null}
    </div>
    </ThemeContext.Provider>
    </header>
  );

  return (
    <div style={{ minHeight: '100vh', paddingBottom: resting ? 'calc(120px + env(safe-area-inset-bottom))' : 'calc(40px + env(safe-area-inset-bottom))' }}>
      {header}
      <main style={{ padding: '4px 16px 0', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {exIds.length === 0 ? (
          <Card style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
            <div style={{ ...t.display, fontSize: 20 * t.displayScale }}>Añade tu primer ejercicio</div>
            <Muted>Elige de la lista o crea uno nuevo. Puedes ir añadiendo más sobre la marcha.</Muted>
            <Btn variant="primary" icon={Plus} onClick={() => setPicking(true)}>Añadir ejercicio</Btn>
          </Card>
        ) : null}

        {session.test && !editMode ? (
          <Card style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 16, fontWeight: 600 }}>Cómo se hace la prueba</div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.5 }}>
              {STRENGTH_TEST.map((x) => <li key={x.exerciseId}>{x.how}</li>)}
            </ul>
            <Muted style={{ lineHeight: 1.45 }}>Calienta 5 minutos antes y descansa lo que necesites entre un ejercicio y otro.</Muted>
          </Card>
        ) : null}

        {exIds.map((exId, i) => (i === current
          ? <ExerciseBlock key={exId} index={i} exerciseId={exId} session={session} mode={mode} editMode={editMode} logging={logging}
              onRemove={() => setRemoveEx(exId)} onStartRest={startRest} onNext={() => setCurrent(i + 1)}
              hasNext={i < exIds.length - 1} onFinish={() => setFinishing(true)} />
          : <CollapsedExercise key={exId} index={i} exerciseId={exId} session={session} onOpen={() => setCurrent(i)} />))}

        {exIds.length ? <Btn variant="dashed" full icon={Plus} onClick={() => setPicking(true)}>Añadir ejercicio</Btn> : null}
        {!editMode ? (
          <Btn variant="ghost" full style={{ color: t.danger }} onClick={() => setConfirmDiscard(true)}>Descartar entreno</Btn>
        ) : null}
      </main>

      {resting ? <RestBar session={session} now={now} /> : null}

      <ExercisePickerSheet open={picking} onClose={() => setPicking(false)} exclude={exIds}
        onPick={(id) => setData((d) => addExerciseToSession(d, session.id, id, editMode ? 1 : 3))} />
      <FinishSheet open={finishing} onClose={() => setFinishing(false)} session={session} now={now}
        onDone={(sid) => { onClose(); if (onFinished) onFinished(sid); }} onDiscard={() => setConfirmDiscard(true)} />
      <ConfirmSheet open={confirmDiscard} onClose={() => setConfirmDiscard(false)} danger title="Descartar entreno"
        message="Se borra este entreno y todas sus series. No se puede deshacer."
        confirmLabel="Descartar" onConfirm={() => { setFinishing(false); setData((d) => deleteSession(d, session.id)); toast('Entreno descartado'); onClose(); }} />
      <ConfirmSheet open={!!removeEx} onClose={() => setRemoveEx(null)} danger title="Quitar ejercicio"
        message={`Se quita ${removeEx ? exerciseById(data, removeEx)?.name : ''} de este entreno, con sus series.`}
        confirmLabel="Quitar" onConfirm={() => setData((d) => removeExerciseFromSession(d, session.id, removeEx))} />
    </div>
  );
}

// ---------- ejercicio plegado ----------
function CollapsedExercise({ index, exerciseId, session, onOpen }) {
  const t = useTheme();
  const { data } = useApp();
  const ex = exerciseById(data, exerciseId);
  const pk = unitFor(data, ex);
  const ss = setsOf(data, session.id, exerciseId);
  const done = ss.filter((s) => s.done);
  const complete = ss.length > 0 && done.length === ss.length;
  return (
    <button type="button" onClick={onOpen}
      style={{ width: '100%', minHeight: 52, display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px',
        background: 'transparent', border: `1px solid ${t.line}`, borderRadius: 14, color: t.text, textAlign: 'left' }}>
      <span style={{ width: 26, height: 26, flex: 'none', borderRadius: 13, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        background: complete ? t.accent : t.surfaceAlt, color: complete ? t.accentText : t.muted, fontSize: 13, fontWeight: 700 }}>
        {complete ? <Check size={16} aria-hidden="true" /> : index + 1}
      </span>
      <span style={{ flex: 1, minWidth: 0, fontSize: 15 }}>{ex ? ex.name : 'Ejercicio'}</span>
      <span style={{ fontSize: 13, color: t.muted, flex: 'none' }}>
        {done.length ? describeSets(ex ? ex.kind : 'reps', done, pk) : plural(ss.length, 'serie', 'series')}
      </span>
    </button>
  );
}

// ---------- ejercicio abierto ----------
function ExerciseBlock({ index, exerciseId, session, mode, editMode, logging, onRemove, onStartRest, onNext, hasNext, onFinish }) {
  const t = useTheme();
  const { data, setData } = useApp();
  const ex = exerciseById(data, exerciseId);
  const kind = ex ? ex.kind : 'reps';
  const pk = unitFor(data, ex);
  const last = lastPerformance(data, exerciseId, session);
  const prog = editMode || logging ? null : progressionFor(data, exerciseId, session);
  const [demoOpen, setDemoOpen] = useState(false);
  const kindText = pk ? `Máquina · placas de ${fmtNum(pk, 1)} kg` : kind === 'weight_reps' ? `Con peso · ${ex.repMin}–${ex.repMax} reps` : KINDS[kind];
  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Row align="flex-start" gap={4}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ margin: 0, ...t.display, fontSize: 21 * t.displayScale, lineHeight: 1.15 }}>{ex ? ex.name : 'Ejercicio'}</h2>
          <Muted style={{ marginTop: 3 }}>{ex ? `${ex.group} · ${kindText}${pk ? ` · ${ex.repMin}–${ex.repMax} reps` : ''}` : ''}</Muted>
          <DemoButton exercise={ex} onOpen={() => setDemoOpen(true)} style={{ marginTop: 8 }} />
        </div>
        <IconBtn icon={ArrowUp} label="Mover arriba" size={36} disabled={index === 0}
          onClick={() => setData((d) => moveExercise(d, session.id, index, -1))} />
        <IconBtn icon={ArrowDown} label="Mover abajo" size={36} disabled={index === session.exerciseIds.length - 1}
          onClick={() => setData((d) => moveExercise(d, session.id, index, 1))} />
        <IconBtn icon={Trash2} label="Quitar ejercicio" size={36} onClick={onRemove} />
      </Row>
      <div style={{ fontSize: 13, background: t.surfaceAlt, borderRadius: 10, padding: '8px 12px', lineHeight: 1.4, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span>{last ? `Última vez (${fmtDateRelative(last.session.date).toLowerCase()}): ${describeSets(kind, last.sets, pk)}` : 'Primera vez con este ejercicio.'}</span>
        {prog ? (
          <span style={{ display: 'flex', gap: 6, alignItems: 'flex-start', color: t.text, fontWeight: 600 }}>
            <TrendingUp size={15} color={t.accentInk} aria-hidden="true" style={{ flex: 'none', marginTop: 1 }} />{prog.text}
          </span>
        ) : null}
        {!last && kind === 'weight_reps' && !editMode && !logging ? (
          <span>Elige un peso con el que llegues a {ex.repMin}–{ex.repMax} repeticiones con buena técnica.</span>
        ) : null}
      </div>
      {mode === 'single'
        ? <SingleSetMode exerciseId={exerciseId} kind={kind} pk={pk} session={session} last={last} onStartRest={onStartRest} onNext={onNext} hasNext={hasNext} onFinish={onFinish} />
        : <SetListMode exerciseId={exerciseId} kind={kind} pk={pk} session={session} last={last} editMode={editMode} logging={logging} onStartRest={onStartRest} />}
      <ExerciseDemoSheet open={demoOpen} exercise={ex} onClose={() => setDemoOpen(false)} />
    </Card>
  );
}

// ---------- modo "Lista de series" ----------
function SetListMode({ exerciseId, kind, pk, session, last, editMode, logging, onStartRest }) {
  const t = useTheme();
  const { data, setData, toast } = useApp();
  const sets = setsOf(data, session.id, exerciseId);
  const records = recordIds(data);
  const cols = kind === 'weight_reps' ? '26px minmax(0, 1fr) 64px 64px 44px' : '26px minmax(0, 1fr) 84px 44px';
  const firstPending = sets.find((s) => !s.done);
  const toggle = (s, ph) => {
    if (s.done) { setData((d) => updateSet(d, s.id, { done: false })); return; }
    const v = valuesFor(s, ph, pk);
    const miss = missingFor(kind, v, !!pk);
    if (miss) { toast(miss); return; }
    unlockAudio();
    const record = wouldBeRecord(data, s, v);
    setData((d) => updateSet(d, s.id, { ...v, done: true }));
    onStartRest();
    if (record) toast(`¡Récord! ${setLabel(kind, v, pk)}`);
  };
  const copyLast = () => {
    const l = sets[sets.length - 1];
    const v = l ? valuesFor(l, placeholderFor(data, session, l), pk) : null;
    setData((d) => addSet(d, session.id, exerciseId, v));
  };
  const removeLast = () => {
    const l = sets[sets.length - 1];
    if (l) setData((d) => removeSet(d, l.id));
  };
  const cell = { fontSize: 14, color: t.muted, textAlign: 'center' };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'grid', gridTemplateColumns: cols, gap: 8, fontSize: 12, color: t.muted, textAlign: 'center' }}>
        <span>Serie</span><span>Anterior</span>
        {kind === 'weight_reps' ? <span>{pk ? 'Placas' : 'Kg'}</span> : null}
        <span>{kind === 'time' ? 'Segundos' : 'Reps'}</span><span />
      </div>
      {sets.map((s) => {
        const ph = placeholderFor(data, session, s);
        const prev = last ? last.sets.find((x) => x.n === s.n) : null;
        const isNext = firstPending && firstPending.id === s.id && !editMode;
        const inputStyle = s.done && !editMode && !logging ? { background: t.surfaceAlt, border: 'none' } : null;
        return (
          <div key={s.id} style={{ display: 'grid', gridTemplateColumns: cols, gap: 8, alignItems: 'center' }}>
            <span style={{ ...cell, color: isNext ? t.text : t.muted, fontWeight: isNext ? 700 : 400 }}>
              {s.done && records.has(s.id)
                ? <Trophy size={16} color={t.accentInk} aria-label={`Serie ${s.n}: récord`} style={{ verticalAlign: 'middle' }} />
                : s.n}
            </span>
            <span style={cell}>{shortLabel(kind, prev, pk)}</span>
            {kind === 'weight_reps' ? (
              <NumInput value={pk ? (s.plates ?? (s.kg != null ? round(s.kg / pk, 2) : null)) : s.kg}
                placeholder={pk ? ph.plates : ph.kg} ariaLabel={`${pk ? 'Placas' : 'Kg'} de la serie ${s.n}`}
                style={{ ...(isNext ? { borderColor: t.accentInk } : null), ...inputStyle }}
                onChange={(v) => setData((d) => updateSet(d, s.id, loadPatch(v, pk)))} />
            ) : null}
            {kind === 'time' ? (
              <NumInput decimal={false} value={s.sec} placeholder={ph.sec} ariaLabel={`Segundos de la serie ${s.n}`}
                style={{ ...(isNext ? { borderColor: t.accentInk } : null), ...inputStyle }}
                onChange={(v) => setData((d) => updateSet(d, s.id, { sec: v }))} />
            ) : (
              <NumInput decimal={false} value={s.reps} placeholder={ph.reps} ariaLabel={`Repeticiones de la serie ${s.n}`}
                style={{ ...(isNext && kind !== 'weight_reps' ? { borderColor: t.accentInk } : null), ...inputStyle }}
                onChange={(v) => setData((d) => updateSet(d, s.id, { reps: v }))} />
            )}
            {editMode ? (
              <IconBtn icon={Trash2} label={`Borrar la serie ${s.n}`} onClick={() => setData((d) => removeSet(d, s.id))} />
            ) : (
              <button type="button" aria-label={s.done ? `Serie ${s.n} hecha. Tocar para desmarcar` : `Marcar la serie ${s.n} como hecha`}
                aria-pressed={s.done} onClick={() => toggle(s, ph)}
                style={{ width: 44, height: 44, borderRadius: 10, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  border: s.done ? 'none' : `1.5px solid ${t.border}`, background: s.done ? t.accent : 'transparent',
                  color: s.done ? t.accentText : t.muted }}>
                <Check size={20} strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}
          </div>
        );
      })}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) 44px', gap: 8, marginTop: 2 }}>
        <Btn style={{ padding: '0 8px' }} onClick={() => setData((d) => addSet(d, session.id, exerciseId))}>+ Añadir serie</Btn>
        <Btn style={{ padding: '0 8px' }} onClick={copyLast}>Copiar anterior</Btn>
        <IconBtn icon={Minus} label="Quitar la última serie" onClick={removeLast} disabled={!sets.length}
          style={{ background: t.surfaceAlt }} color={t.text} />
      </div>
    </div>
  );
}

// ---------- modo "Una serie cada vez" ----------
// Control de peso del modo "una serie cada vez": kg o placas según el ejercicio.
function LoadStepper({ id, pk, v, step, onChange }) {
  return pk
    ? <Stepper id={id} label="Placas" value={v.plates} step={1} decimal onChange={(x) => onChange(loadPatch(x, pk))} />
    : <Stepper id={id} label="Kg" value={v.kg} step={step} decimal onChange={(x) => onChange({ kg: x })} />;
}

function SingleSetMode({ exerciseId, kind, pk, session, last, onStartRest, onNext, hasNext, onFinish }) {
  const t = useTheme();
  const { data, setData, toast } = useApp();
  const [editing, setEditing] = useState(null);
  const sets = setsOf(data, session.id, exerciseId);
  const pending = sets.find((s) => !s.done);
  const done = sets.filter((s) => s.done);
  const records = recordIds(data);
  const ex = exerciseById(data, exerciseId);
  const step = (ex && ex.stepKg) || data.settings.weightStepKg || 2;

  let body;
  if (pending) {
    const ph = placeholderFor(data, session, pending);
    const v = valuesFor(pending, ph, pk);
    const prev = last ? last.sets.find((x) => x.n === pending.n) : null;
    const set = (patch) => setData((d) => updateSet(d, pending.id, patch));
    const markDone = () => {
      const miss = missingFor(kind, v, !!pk);
      if (miss) { toast(miss); return; }
      unlockAudio();
      const record = wouldBeRecord(data, pending, v);
      setData((d) => updateSet(d, pending.id, { ...v, done: true }));
      onStartRest();
      if (record) toast(`¡Récord! ${setLabel(kind, v, pk)}`);
    };
    body = (
      <>
        <Row align="baseline">
          <div style={{ ...t.display, fontSize: 26 * t.displayScale }}>Serie {pending.n} <span style={{ color: t.muted, fontSize: 18 }}>de {sets.length}</span></div>
          <Muted>{prev ? `Anterior: ${setLabel(kind, prev, pk)}` : ''}</Muted>
        </Row>
        <div style={{ display: 'grid', gridTemplateColumns: kind === 'weight_reps' ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)', gap: 10 }}>
          {kind === 'weight_reps' ? <LoadStepper id={`kg-${pending.id}`} pk={pk} v={v} step={step} onChange={set} /> : null}
          {kind === 'time'
            ? <Stepper id={`sec-${pending.id}`} label="Segundos" value={v.sec} step={5} onChange={(x) => set({ sec: x })} />
            : <Stepper id={`reps-${pending.id}`} label="Reps" value={v.reps} step={1} onChange={(x) => set({ reps: x })} />}
        </div>
        <Btn variant="primary" size="lg" full icon={Check} onClick={markDone} style={{ fontSize: 16 }}>Serie hecha</Btn>
        {hasNext ? <Btn variant="ghost" full onClick={onNext}>Saltar al siguiente ejercicio</Btn> : null}
      </>
    );
  } else {
    body = (
      <>
        <div style={{ fontSize: 15 }}>{sets.length ? 'Todas las series hechas.' : 'Este ejercicio no tiene series.'}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
          <Btn icon={Plus} onClick={() => {
            const l = done[done.length - 1];
            setData((d) => addSet(d, session.id, exerciseId, l ? { kg: l.kg, plates: l.plates, reps: l.reps, sec: l.sec } : null));
          }}>Otra serie</Btn>
          {hasNext
            ? <Btn variant="primary" onClick={onNext}>Siguiente ejercicio</Btn>
            : <Btn variant="primary" onClick={onFinish}>Terminar entreno</Btn>}
        </div>
      </>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {body}
      {done.length || pending ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {done.map((s) => (
            <button key={s.id} type="button" onClick={() => setEditing(s)}
              aria-label={`Editar la serie ${s.n}: ${setLabel(kind, s, pk)}${records.has(s.id) ? ' (récord)' : ''}`}
              style={{ minHeight: 36, padding: '0 10px', borderRadius: 10, border: 'none', background: t.surfaceAlt, color: t.text,
                fontSize: 13, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {records.has(s.id)
                ? <Trophy size={14} color={t.accentInk} aria-hidden="true" />
                : <Check size={14} color={t.accentInk} aria-hidden="true" />}
              {s.n} · {setLabel(kind, s, pk)}
            </button>
          ))}
          {pending ? (
            <button type="button" onClick={() => setData((d) => addSet(d, session.id, exerciseId))}
              style={{ minHeight: 36, padding: '0 10px', borderRadius: 10, border: `1.5px dashed ${t.border}`, background: 'transparent',
                color: t.text, fontSize: 13, fontWeight: 600 }}>+ Serie</button>
          ) : null}
        </div>
      ) : null}
      <SetEditSheet set={editing} kind={kind} pk={pk} step={step} onClose={() => setEditing(null)} />
    </div>
  );
}

function SetEditSheet({ set, kind, pk, step, onClose }) {
  const { setData, toast } = useApp();
  const [v, setV] = useState({});
  useEffect(() => {
    if (set) setV({ kg: set.kg, plates: pk ? (set.plates ?? (set.kg != null ? round(set.kg / pk, 2) : null)) : null, reps: set.reps, sec: set.sec });
  }, [set]);
  if (!set) return null;
  const save = () => {
    const miss = missingFor(kind, v, !!pk);
    if (miss) { toast(miss); return; }
    setData((d) => updateSet(d, set.id, v));
    onClose();
  };
  return (
    <Sheet open={!!set} onClose={onClose} title={`Serie ${set.n}`}
      footer={<Btn full variant="primary" onClick={save}>Guardar</Btn>}>
      <div style={{ display: 'grid', gridTemplateColumns: kind === 'weight_reps' ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)', gap: 10 }}>
        {kind === 'weight_reps' ? <LoadStepper id="edit-kg" pk={pk} v={v} step={step} onChange={(p) => setV((o) => ({ ...o, ...p }))} /> : null}
        {kind === 'time'
          ? <Stepper id="edit-sec" label="Segundos" value={v.sec} step={5} onChange={(x) => setV((o) => ({ ...o, sec: x }))} />
          : <Stepper id="edit-reps" label="Reps" value={v.reps} step={1} onChange={(x) => setV((o) => ({ ...o, reps: x }))} />}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        <Btn onClick={() => { setData((d) => updateSet(d, set.id, { done: false })); onClose(); }}>Marcar pendiente</Btn>
        <Btn variant="danger" onClick={() => { setData((d) => removeSet(d, set.id)); onClose(); }}>Borrar serie</Btn>
      </div>
    </Sheet>
  );
}

// ---------- barra de descanso ----------
function RestBar({ session, now }) {
  const t0 = useTheme();
  const t = t0.field ? fieldTheme(t0) : t0;
  const { setData } = useApp();
  const remaining = session.restEndsAt - now;
  const shift = (ms) => setData((d) => updateSession(d, session.id, {
    restEndsAt: session.restEndsAt + ms > Date.now() + 1000 ? session.restEndsAt + ms : null,
  }));
  const small = { height: 44, padding: '0 12px', borderRadius: t.btnRadius, border: 'none', background: t.surfaceAlt, color: t.text, fontSize: 13, fontWeight: 600 };
  return (
    <div role="timer" aria-label="Descanso"
      style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 20, background: t0.fieldBg || t.surface, color: t.text,
        borderTop: t0.field ? 'none' : `1px solid ${t.border}`,
        padding: '12px 16px calc(12px + env(safe-area-inset-bottom))' }}>
      <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div style={{ fontSize: 12, color: t.muted }}>Descanso</div>
          <div style={{ ...t.display, fontSize: 32 * t.displayScale, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums', textShadow: t.glow }}>
            {fmtClock(remaining + 999)}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" style={small} onClick={() => shift(-15000)}>−15 s</button>
          <button type="button" style={small} onClick={() => shift(15000)}>+15 s</button>
          <button type="button" style={{ ...small, background: t.accent, color: t.accentText, fontWeight: 700, padding: '0 14px' }}
            onClick={() => setData((d) => updateSession(d, session.id, { restEndsAt: null }))}>Saltar</button>
        </div>
      </div>
    </div>
  );
}

// ---------- terminar ----------
// Al anotar después: cuánto duró, más o menos.
const DURATIONS = [
  { value: 30, label: '30 min' }, { value: 45, label: '45 min' }, { value: 60, label: '1 h' },
  { value: 75, label: '1 h 15' }, { value: 90, label: '1 h 30' }, { value: 120, label: '2 h' },
];

const FEELINGS = [
  { value: 1, label: '1 · Fatal' }, { value: 2, label: '2 · Mal' }, { value: 3, label: '3 · Normal' },
  { value: 4, label: '4 · Bien' }, { value: 5, label: '5 · Genial' },
];

export function FinishSheet({ open, onClose, session, now, onDone, onDiscard }) {
  const t = useTheme();
  const { data, setData, toast } = useApp();
  const logging = isLogging(session);
  const [minutes, setMinutes] = useState(60);
  const [feeling, setFeeling] = useState(null);
  const [notes, setNotes] = useState('');
  const [saveRoutine, setSaveRoutine] = useState('no');
  const [routineName, setRoutineName] = useState('');
  useEffect(() => {
    if (!open) return;
    setFeeling(session.feeling ?? null);
    setNotes(session.notes || '');
    setMinutes(session.loggedMin || 60);
    setSaveRoutine('no');
    setRoutineName(`Rutina ${String.fromCharCode(65 + data.routines.length)}`);
  }, [open]);
  if (!open) return null;
  const done = doneSetsCount(data, session.id);
  const total = setsOf(data, session.id).length;
  const exercisesDone = session.exerciseIds.filter((id) => data.sets.some((s) => s.sessionId === session.id && s.exerciseId === id && s.done)).length;

  if (!done) {
    return (
      <Sheet open onClose={onClose} title={logging ? 'Guardar entreno' : 'Terminar entreno'}
        footer={<>
          <Btn full onClick={onClose}>{logging ? 'Seguir anotando' : 'Seguir entrenando'}</Btn>
          <Btn full variant="danger" onClick={() => { onClose(); onDiscard(); }}>Descartar</Btn>
        </>}>
        <div style={{ fontSize: 15, lineHeight: 1.5 }}>
          {logging ? 'Aún no has anotado ninguna serie, así que no hay nada que guardar.' : 'Aún no has marcado ninguna serie como hecha, así que no hay nada que guardar.'}
        </div>
      </Sheet>
    );
  }
  const problems = logging ? loggedProblems(data, session.id) : [];
  const save = () => {
    if (problems.length) { toast('Falta un dato: ' + problems[0]); return; }
    setData((d) => finishSession(d, session.id, {
      feeling, notes: notes.trim(), saveAsRoutine: saveRoutine === 'si', routineName, minutes: logging ? minutes : null,
    }));
    onClose();
    onDone(session.id);
  };
  return (
    <Sheet open onClose={onClose} title={logging ? 'Guardar entreno' : 'Terminar entreno'} footer={<Btn full variant="primary" size="lg" onClick={save}>Guardar entreno</Btn>}>
      <div style={{ fontSize: 15 }}>
        {logging ? fmtDateLong(session.date) : fmtDuration(now - session.startedAt)} · {plural(exercisesDone, 'ejercicio', 'ejercicios')} · {plural(done, 'serie', 'series')}
      </div>
      {logging && total - done > 0 ? <Muted>Las series vacías no se guardan.</Muted> : null}
      {!logging && total - done === 1 ? <Muted>La serie sin marcar no se guardará.</Muted> : null}
      {!logging && total - done > 1 ? <Muted>Las {total - done} series sin marcar no se guardarán.</Muted> : null}
      {problems.length ? (
        <div role="alert" style={{ fontSize: 14, lineHeight: 1.45, color: t.danger }}>
          Te falta un dato: {problems.join(' · ')}. Escríbelo en el entreno o quita esa serie.
        </div>
      ) : null}
      {logging ? (
        <div>
          <Label>¿Cuánto duró, más o menos?</Label>
          <Chips label="Duración" options={DURATIONS} value={minutes} onChange={setMinutes} />
        </div>
      ) : null}
      <div>
        <Label>¿Cómo te sentiste?</Label>
        <Chips label="Cómo te sentiste" options={FEELINGS} value={feeling} onChange={(v) => setFeeling(v === feeling ? null : v)} />
      </div>
      <div>
        <Label htmlFor="fin-notes">Notas (opcional)</Label>
        <TextArea id="fin-notes" value={notes} onChange={setNotes} placeholder="Ej.: me costó la última serie de búlgara" rows={2} />
      </div>
      {!session.routineId && !session.test ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Label>¿Guardar este entreno como rutina?</Label>
          <Segmented label="Guardar como rutina" value={saveRoutine} onChange={setSaveRoutine}
            options={[{ value: 'no', label: 'No' }, { value: 'si', label: 'Sí, guardarla' }]} />
          {saveRoutine === 'si' ? (
            <TextInput value={routineName} onChange={setRoutineName} ariaLabel="Nombre de la rutina" placeholder="Nombre de la rutina" />
          ) : null}
          {saveRoutine === 'si' ? <div style={{ fontSize: 13, color: t.muted }}>Se guardan los ejercicios, el número de series y lo que hiciste en la primera serie como objetivo.</div> : null}
        </div>
      ) : null}
    </Sheet>
  );
}
