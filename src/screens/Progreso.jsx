// Pestaña "Progreso" (plan 4.3): tu recomposición, pautas, entrenos del periodo, peso,
// cuerpo, series por músculo, por ejercicio, medidas y comida.

import React, { useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, CircleDashed, Plus, Trophy, Lightbulb } from 'lucide-react';
import { useTheme, fieldTheme } from '../ui/theme';
import { useApp, H1, H2, Btn, Card, Row, Muted, Segmented } from '../ui/kit';
import { LineChart, ColumnChart, BandBars, DataTable } from '../ui/charts';
import { BodyweightSheet, MeasurementsSheet } from './sheets';
import { TargetProposalCard } from './Comida';
import { fmtNum, fmtSec, fmtDateShort, fmtDateLong, todayISO, addDays, daysBetween, plural } from '../lib/data';
import { exerciseById, setLabel, unitFor, mainMetric, MEASURES, activeSession } from '../lib/workout';
import { bodyStats } from '../lib/body';
import {
  PERIODS, comparePeriods, weightSummary, recompReading, sinceStart, setsPerMuscle, exercisesWithHistory, exerciseWeekly,
  exerciseRecords, measureChange, bodyAt, foodWeek, realMaintenance, guidelines, MAINT_DAYS, MAINT_WEIGHINS,
} from '../lib/progress';
import { exportFullBackup } from '../lib/backup';

// "+0,4", "−1,2", "±0"
export const signed = (n, dec = 1, unit = '') =>
  `${n > 0 ? '+' : n < 0 ? '−' : '±'}${fmtNum(Math.abs(n), dec)}${unit}`;

const WEIGHT_WORD = { fast_down: 'Baja rápido', down: 'Baja poco', stable: 'Estable', up_small: 'Sube poco', up: 'Sube' };
const WAIST_WORD = { down: 'Baja', stable: 'Estable', up: 'Sube' };
const STRENGTH_WORD = { up: 'Sube', flat: 'Se mantiene', down: 'Baja' };

function Tile({ label, value, note, strong }) {
  const t = useTheme();
  return (
    <div style={{ background: t.surfaceAlt, borderRadius: 12, padding: '10px 10px', minWidth: 0 }}>
      <div style={{ fontSize: 12, color: t.muted }}>{label}</div>
      <div style={{ fontSize: strong ? 20 : 17, fontWeight: 700, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</div>
      {note ? <div style={{ fontSize: 12, color: t.muted, marginTop: 2 }}>{note}</div> : null}
    </div>
  );
}

const grid = (cols) => ({ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 8 });

// ---------- pautas (también en Hoy) ----------
const ACTION_LABEL = {
  workout: 'Abrir el entreno', backup: 'Hacer copia', measure: 'Registrar medidas', food: 'Ir a Comida', weigh: 'Apuntar peso', test: 'Hacer la prueba',
};

export function GuidelinesCard({ items, title = 'Pautas', openWorkout, openFood, onStartTest }) {
  const t = useTheme();
  const { data, setData, food, toast } = useApp();
  const [bw, setBw] = useState(false);
  const [ms, setMs] = useState(false);
  if (!items.length) return null;
  const run = (action) => {
    if (action === 'workout') { const a = activeSession(data); if (a && openWorkout) openWorkout(a.id); }
    if (action === 'backup') {
      exportFullBackup(data, food);
      setData((d) => ({ ...d, settings: { ...d.settings, lastBackupDate: todayISO() } }));
      toast('Copia descargada. Guárdala en Archivos o iCloud Drive.');
    }
    if (action === 'measure') setMs(true);
    if (action === 'weigh') setBw(true);
    if (action === 'food' && openFood) openFood(null);
    if (action === 'test' && onStartTest) onStartTest();
  };
  const can = (a) => a && (a !== 'workout' || openWorkout) && (a !== 'food' || openFood) && (a !== 'test' || (onStartTest && !activeSession(data)));
  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <Row justify="flex-start" gap={10} style={{ marginBottom: 4 }}>
        <Lightbulb size={20} color={t.accentInk} aria-hidden="true" />
        <H2 style={{ fontSize: 18 }}>{title}</H2>
      </Row>
      {items.map((g, i) => (
        <div key={g.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 0', borderTop: i ? `1px solid ${t.line}` : 'none' }}>
          {g.level === 'warn'
            ? <AlertTriangle size={18} color={t.danger} aria-label="Aviso" style={{ flex: 'none', marginTop: 1 }} />
            : <Info size={18} color={t.muted} aria-hidden="true" style={{ flex: 'none', marginTop: 1 }} />}
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 14, lineHeight: 1.45 }}>{g.text}</div>
            {can(g.action) ? (
              <Btn variant="outline" size="sm" onClick={() => run(g.action)} style={{ alignSelf: 'flex-start' }}>{ACTION_LABEL[g.action]}</Btn>
            ) : null}
          </div>
        </div>
      ))}
      <BodyweightSheet open={bw} onClose={() => setBw(false)} />
      <MeasurementsSheet open={ms} onClose={() => setMs(false)} />
    </Card>
  );
}

// ---------- tu recomposición ----------
function RecompCard({ data, today }) {
  const t = useTheme();
  const r = recompReading(data, today);
  const s0 = sinceStart(data, today);
  const icon = { ok: CheckCircle2, warn: AlertTriangle, stuck: AlertTriangle, missing: Info, unclear: CircleDashed }[r.level];
  const Icon = icon;
  // Dentro del bloque de color (B y C) los colores son los de fieldTheme.
  const h = fieldTheme(t);
  const color = r.level === 'warn' || r.level === 'stuck' ? h.danger : r.level === 'ok' ? h.accentInk : h.muted;
  const { weight, waist, strength } = r.signals;
  return (
    <Card hero style={{ display: 'flex', flexDirection: 'column', gap: 12, borderColor: r.level === 'ok' ? `${t.accentInk}99` : undefined }}>
      <Muted>Tu recomposición · últimas 4 semanas</Muted>
      <Row justify="flex-start" align="flex-start" gap={10}>
        <Icon size={24} color={color} aria-hidden="true" style={{ flex: 'none', marginTop: 2 }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ ...t.display, fontSize: 22 * t.displayScale, lineHeight: 1.2 }}>{r.title}</div>
          {r.missing && r.missing.length > 1 ? (
            <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 14, lineHeight: 1.45, color: h.text }}>
              {r.missing.map((m) => <li key={m}>{m}</li>)}
            </ul>
          ) : <div style={{ fontSize: 14, lineHeight: 1.45, marginTop: 4 }}>{r.text}</div>}
        </div>
      </Row>
      <div style={grid(3)}>
        <Tile label="Peso" value={weight.value != null ? `${signed(weight.value, 2)} kg` : '—'}
          note={weight.sig ? `${WEIGHT_WORD[weight.sig]} · por semana` : 'Faltan pesajes'} />
        <Tile label="Cintura" value={waist.value != null ? `${signed(waist.value)} cm` : '—'}
          note={waist.sig ? `${WAIST_WORD[waist.sig]} · desde ${fmtDateShort(waist.prevDate)}` : 'Falta medida'} />
        <Tile label="Fuerza" value={strength.value != null ? `${signed(strength.value)} %` : '—'}
          note={strength.sig ? `${STRENGTH_WORD[strength.sig]} · ${plural(strength.n, 'ejercicio', 'ejercicios')}` : 'Faltan datos'} />
      </div>
      {s0 ? <SinceStart s0={s0} data={data} /> : null}
    </Card>
  );
}

function SinceStart({ s0, data }) {
  const t = useTheme();
  const rows = [];
  if (s0.weight) rows.push(['Peso', `${fmtNum(s0.weight.from)} → ${fmtNum(s0.weight.to)} kg`, signed(s0.weight.delta, 1, ' kg')]);
  if (s0.waist) rows.push(['Cintura', `${fmtNum(s0.waist.from)} → ${fmtNum(s0.waist.to)} cm`, signed(s0.waist.delta, 1, ' cm')]);
  if (s0.bf) rows.push(['% de grasa', `≈ ${fmtNum(s0.bf.from, 0)} → ${fmtNum(s0.bf.to, 0)} %`, signed(s0.bf.delta, 1, ' pts')]);
  if (s0.strength && s0.strength.pct != null) rows.push(['Fuerza', `${plural(s0.strength.n, 'ejercicio', 'ejercicios')}`, signed(s0.strength.pct, 1, ' %')]);
  if (s0.test) {
    s0.test.items.forEach((i) => {
      const ex = exerciseById(data, i.exerciseId);
      const isTime = ex && ex.kind === 'time';
      const f = (v) => (isTime ? fmtSec(v) : `${fmtNum(v, 0)}`);
      rows.push([`Prueba · ${ex ? ex.name : 'ejercicio'}`, `${f(i.before)} → ${f(i.now)}`, isTime ? signed(i.now - i.before, 0, ' s') : signed(i.now - i.before, 0)]);
    });
  }
  return (
    <div style={{ borderTop: `1px solid ${t.line}`, paddingTop: 10 }}>
      <Muted>Desde el día 0 · {fmtDateLong(s0.start)} ({plural(s0.days, 'día', 'días')})</Muted>
      {rows.length ? (
        <div style={{ marginTop: 6 }}>
          {rows.map(([a, b, c]) => (
            <Row key={a} style={{ fontSize: 14, padding: '5px 0' }}>
              <span style={{ color: t.muted, minWidth: 0 }}>{a}</span>
              <span style={{ textAlign: 'right' }}>{b} <b>{c}</b></span>
            </Row>
          ))}
        </div>
      ) : <Muted style={{ marginTop: 6, lineHeight: 1.45 }}>Aún no hay datos para comparar con tu punto de partida. Sigue pesándote, midiéndote y entrenando.</Muted>}
      {!s0.test ? <Muted style={{ marginTop: 6 }}>La prueba de fuerza se compara cuando la hayas hecho dos veces.</Muted> : null}
    </div>
  );
}

// ---------- entrenos del periodo ----------
function PeriodCard({ data, today }) {
  const t = useTheme();
  const [period, setPeriod] = useState('week');
  const { cur, prev } = comparePeriods(data, period, today);
  const pLabel = PERIODS.find((p) => p.value === period).prev;
  const delta = (a, b) => (a - b === 0 ? 'igual' : signed(a - b, 0));
  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <H2 style={{ fontSize: 18 }}>Entrenos</H2>
      <Segmented label="Periodo" value={period} onChange={setPeriod} options={PERIODS.map((p) => ({ value: p.value, label: p.label }))} />
      <div style={grid(3)}>
        <Tile strong label="Entrenos" value={cur.sessions} note={delta(cur.sessions, prev.sessions)} />
        <Tile strong label="Series" value={cur.sets} note={delta(cur.sets, prev.sets)} />
        <Tile strong label="Récords" value={cur.records} note={delta(cur.records, prev.records)} />
      </div>
      <Muted style={{ lineHeight: 1.45 }}>
        Repeticiones {fmtNum(cur.reps, 0)} ({delta(cur.reps, prev.reps)}) · Volumen {fmtNum(cur.volume, 0)} kg ({delta(cur.volume, prev.volume)}).
        Las diferencias son contra {pLabel}.
      </Muted>
    </Card>
  );
}

// ---------- peso ----------
function WeightCard({ data, today }) {
  const [bw, setBw] = useState(false);
  const w = weightSummary(data, today);
  const pts = w.weeks.map((x) => ({ key: x.week, label: fmtDateShort(x.week), value: x.value, note: x.n ? plural(x.n, 'pesaje', 'pesajes') : null }));
  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Row>
        <H2 style={{ fontSize: 18 }}>Peso corporal</H2>
        <Btn variant="outline" size="sm" icon={Plus} onClick={() => setBw(true)}>Peso de hoy</Btn>
      </Row>
      <div style={grid(2)}>
        <Tile strong label={w.thisWeek != null ? 'Media de esta semana' : 'Media de la semana pasada'}
          value={w.thisWeek != null ? `${fmtNum(w.thisWeek)} kg` : w.lastWeek != null ? `${fmtNum(w.lastWeek)} kg` : '—'} />
        <Tile strong label="En 4 semanas" value={w.delta != null ? `${signed(w.delta, 1)} kg` : '—'}
          note={w.delta == null ? 'Hace falta un pesaje esta semana y hace 4' : null} />
      </div>
      <LineChart points={pts} format={(v) => `${fmtNum(v)} kg`} ariaLabel="Media de peso por semana, últimas 8 semanas"
        emptyText="Apunta tu peso para ver la línea" />
      <Muted>Media de cada semana (lunes a domingo). Una semana sin pesajes deja un hueco.</Muted>
      <DataTable head={['Semana del', 'Media', 'Pesajes']} rows={[...w.weeks].reverse().map((x) => [fmtDateShort(x.week), x.value != null ? `${fmtNum(x.value)} kg` : '—', x.n])} />
      <BodyweightSheet open={bw} onClose={() => setBw(false)} />
    </Card>
  );
}

// ---------- cuerpo (5.6) ----------
function BodyCard({ data, today }) {
  const st = bodyStats(data, today);
  const wc = measureChange(data, 'waist', today);
  const now = bodyAt(data, today);
  const prev = wc && wc.prev ? bodyAt(data, wc.prev.date) : null;
  const d = (k, dec, unit) => (prev && prev[k] != null && now[k] != null ? `${signed(now[k] - prev[k], dec, unit)} desde ${fmtDateShort(wc.prev.date)}` : null);
  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <H2 style={{ fontSize: 18 }}>Cuerpo</H2>
      <div style={grid(2)}>
        <Tile label="Cintura / estatura" value={now.whtr != null ? fmtNum(now.whtr, 2) : '—'}
          note={d('whtr', 2, '') || (now.whtr != null ? (now.whtr < 0.5 ? 'Por debajo de 0,5: saludable' : 'Lo saludable: menos de 0,5') : 'Falta cintura o estatura')} />
        <Tile label="% de grasa (estimado)" value={now.bf != null ? `≈ ${fmtNum(now.bf, 0)} %` : '—'}
          note={d('bf', 1, ' pts') || (now.bf == null ? `Falta: ${st.missingForFat.join(', ') || 'perfil'}` : null)} />
        <Tile label="Grasa" value={now.fatKg != null ? `${fmtNum(now.fatKg)} kg` : '—'} note={d('fatKg', 1, ' kg')} />
        <Tile label="Magro (músculo, huesos, agua)" value={now.leanKg != null ? `${fmtNum(now.leanKg)} kg` : '—'} note={d('leanKg', 1, ' kg')} />
      </div>
      <Muted style={{ lineHeight: 1.45 }}>
        El % de grasa sale de cintura, cuello{st.profile.sex === 'f' ? ', cadera' : ''} y estatura, con un error de unos ±3 puntos: mira la
        tendencia. En una recomposición la grasa baja y lo magro se mantiene o sube.
      </Muted>
    </Card>
  );
}

// ---------- series por músculo (5.12) ----------
function MusclesCard({ data, today }) {
  const rows = setsPerMuscle(data, today);
  const total = rows.reduce((a, r) => a + r.sets, 0);
  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <Row align="baseline">
        <H2 style={{ fontSize: 18 }}>Series por músculo</H2>
        <Muted>esta semana</Muted>
      </Row>
      {total ? (
        <BandBars rows={rows.map((r) => ({ label: r.group, value: r.sets }))} low={10} high={20}
          ariaLabel={`Series por músculo esta semana: ${rows.map((r) => `${r.group} ${r.sets}`).join(', ')}`} />
      ) : <Muted>Aún no has entrenado esta semana.</Muted>}
      <Muted style={{ lineHeight: 1.45 }}>Cada serie hecha cuenta para el músculo de su ejercicio. Entre las líneas de 10 y 20 está lo recomendado por semana.</Muted>
    </Card>
  );
}

// ---------- por ejercicio (5.2) ----------
function ExerciseCard({ data, today }) {
  const t = useTheme();
  const list = exercisesWithHistory(data);
  const [exId, setExId] = useState(null);
  const id = exId && list.some((e) => e.id === exId) ? exId : list[0] ? list[0].id : null;
  if (!id) {
    return (
      <Card style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <H2 style={{ fontSize: 18 }}>Por ejercicio</H2>
        <Muted>Cuando termines tu primer entreno verás aquí cómo progresa cada ejercicio.</Muted>
      </Card>
    );
  }
  const ex = exerciseById(data, id);
  const pk = unitFor(data, ex);
  const finished = new Map(data.sessions.filter((s) => s.endedAt != null).map((s) => [s.id, s]));
  const sets = data.sets.filter((x) => x.done && x.exerciseId === id && finished.has(x.sessionId));
  const best = sets.reduce((b, x) => (!b || mainMetric(ex.kind, x) > mainMetric(ex.kind, b) ? x : b), null);
  const bestDate = best ? finished.get(best.sessionId).date : null;
  const fmtMetric = (v) => (ex.kind === 'time' ? fmtSec(Math.round(v)) : ex.kind === 'weight_reps' ? `${fmtNum(v, 1)} kg` : `${fmtNum(v, 0)} reps`);
  const weekly = exerciseWeekly(data, id, today);
  const noteFor = (w) => {
    if (w.value == null) return null;
    if (ex.kind === 'weight_reps') return `volumen ${fmtNum(w.volume, 0)} kg · ${w.reps} reps`;
    if (ex.kind === 'time') return `${fmtSec(w.sec)} en total`;
    return `${w.reps} reps en total`;
  };
  const records = exerciseRecords(data, id);
  const metricName = ex.kind === 'weight_reps' ? 'Fuerza estimada (1RM)' : ex.kind === 'time' ? 'Mejor tiempo' : 'Mejor serie';
  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <H2 style={{ fontSize: 18 }}>Por ejercicio</H2>
      <select value={id} onChange={(e) => setExId(e.target.value)} aria-label="Ejercicio"
        style={{ height: 44, borderRadius: 12, border: `1px solid ${t.border}`, background: t.surfaceAlt, color: t.text, padding: '0 12px', fontSize: 15, colorScheme: t.mode }}>
        {list.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
      </select>
      {best ? (
        <div style={grid(2)}>
          <Tile strong label={metricName} value={fmtMetric(mainMetric(ex.kind, best))} note={ex.kind === 'weight_reps' ? 'Epley: kg × (1 + reps / 30)' : fmtDateShort(bestDate)} />
          {ex.kind === 'weight_reps'
            ? <Tile strong label="Mejor serie" value={setLabel(ex.kind, best, pk)} note={fmtDateShort(bestDate)} />
            : <Tile strong label="Sesiones" value={new Set(sets.map((x) => x.sessionId)).size} note="en total" />}
        </div>
      ) : null}
      <ColumnChart points={weekly.map((w) => ({ key: w.week, label: fmtDateShort(w.week), value: w.value, note: noteFor(w) }))}
        format={fmtMetric} ariaLabel={`${metricName} de ${ex.name} por semana, últimas 8 semanas`} emptyText="Sin series en las últimas 8 semanas" />
      <Muted>{metricName}: la mejor de cada semana.</Muted>
      <DataTable head={['Semana del', metricName]} rows={[...weekly].reverse().map((w) => [fmtDateShort(w.week), w.value != null ? fmtMetric(w.value) : '—'])} />
      {records.length ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Muted>Récords recientes</Muted>
          {records.map((r) => (
            <Row key={r.set.id} justify="flex-start" gap={8} style={{ fontSize: 14 }}>
              <Trophy size={16} color={t.accentInk} aria-hidden="true" style={{ flex: 'none' }} />
              <span style={{ flex: 1 }}>{setLabel(ex.kind, r.set, pk)}</span>
              <span style={{ color: t.muted }}>{r.date ? fmtDateShort(r.date) : ''}</span>
            </Row>
          ))}
        </div>
      ) : null}
    </Card>
  );
}

// ---------- medidas ----------
function MeasuresCard({ data, today }) {
  const [ms, setMs] = useState(false);
  const last = data.measurements.length ? data.measurements[data.measurements.length - 1] : null;
  const next = last ? addDays(last.date, 28) : null;
  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Row>
        <H2 style={{ fontSize: 18 }}>Medidas</H2>
        <Btn variant="outline" size="sm" icon={Plus} onClick={() => setMs(true)}>Medidas</Btn>
      </Row>
      {last ? (
        <>
          <div style={grid(3)}>
            {MEASURES.map(({ key, label }) => {
              const c = measureChange(data, key, today);
              return (
                <Tile key={key} label={label} value={c ? `${fmtNum(c.last[key])}` : '—'}
                  note={c && c.delta != null ? `${signed(c.delta, 1)} cm` : c ? 'cm' : null} />
              );
            })}
          </div>
          <Muted style={{ lineHeight: 1.45 }}>
            Diferencia contra la medida de hace unas 4 semanas.{' '}
            {daysBetween(next, today) >= 0 ? 'Toca medir.' : `Próxima medición: ${fmtDateLong(next).toLowerCase()}.`}
          </Muted>
        </>
      ) : <Muted>Aún no hay medidas. Apúntalas hoy: son tu punto de partida.</Muted>}
      <MeasurementsSheet open={ms} onClose={() => setMs(false)} />
    </Card>
  );
}

// ---------- comida ----------
function FoodCard({ data, food, today, openFood }) {
  const fw = foodWeek(data, food, today);
  const rm = realMaintenance(data, food, today);
  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Row align="baseline">
        <H2 style={{ fontSize: 18 }}>Comida</H2>
        <Muted>últimos 7 días</Muted>
      </Row>
      {fw.logged ? (
        <div style={grid(3)}>
          <Tile label="Calorías" value={fw.kcal != null ? fmtNum(fw.kcal, 0) : '—'} note="media al día" />
          <Tile label="Proteína" value={fw.protein != null ? `${fmtNum(fw.protein, 0)} g` : '—'} note={fw.proteinTarget ? `objetivo ${fmtNum(fw.proteinTarget, 0)} g` : 'media al día'} />
          <Tile label="Proteína cumplida" value={fw.proteinMet != null ? `${fw.proteinMet} de ${fw.logged}` : '—'} note="días anotados" />
        </div>
      ) : <Muted>Aún no has anotado comida estos días.</Muted>}
      {fw.logged && fw.full < fw.logged ? <Muted>Las medias usan los {fw.full} días completos (más de 1.000 kcal y sin marcar como incompletos).</Muted> : null}
      <div style={{ fontSize: 14, lineHeight: 1.5 }}>
        {rm.ready ? (
          <>Tu <b>mantenimiento real</b> está en unas <b>{fmtNum(rm.kcal, 0)} kcal</b>: comes {fmtNum(rm.avgKcal, 0)} de media y tu peso
            {' '}{rm.perWeek < 0 ? 'baja' : 'sube'} {fmtNum(Math.abs(rm.perWeek), 2)} kg por semana.</>
        ) : (
          <Muted style={{ lineHeight: 1.45 }}>
            Mantenimiento real: hacen falta {MAINT_DAYS} días completos y {MAINT_WEIGHINS} pesajes en los últimos 21 días.
            Llevas {rm.days} y {rm.weighIns}.
          </Muted>
        )}
      </div>
      {openFood ? <Btn full onClick={() => openFood(null)}>Ir a Comida</Btn> : null}
    </Card>
  );
}

export default function Progreso({ openWorkout, openFood, onStartTest }) {
  const { data, food } = useApp();
  const today = todayISO();
  const pautas = guidelines(data, food, today);
  return (
    <main style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 14, paddingBottom: 8 }}>
      <H1>Progreso</H1>
      <RecompCard data={data} today={today} />
      <GuidelinesCard items={pautas} openWorkout={openWorkout} openFood={openFood} onStartTest={onStartTest} />
      {food ? <TargetProposalCard /> : null}
      <PeriodCard data={data} today={today} />
      <WeightCard data={data} today={today} />
      <BodyCard data={data} today={today} />
      <MusclesCard data={data} today={today} />
      <ExerciseCard data={data} today={today} />
      <MeasuresCard data={data} today={today} />
      {food ? <FoodCard data={data} food={food} today={today} openFood={openFood} /> : null}
    </main>
  );
}
