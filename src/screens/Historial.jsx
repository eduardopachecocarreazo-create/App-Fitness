// Pestaña "Historial": entrenos pasados (ver, editar, borrar), peso corporal y medidas.
// Plan, sección 4.4.

import React, { useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { useTheme } from '../ui/theme';
import { useApp, H1, Btn, Card, Row, Muted, Segmented, Sheet, ConfirmSheet } from '../ui/kit';
import { BodyweightSheet, MeasurementsSheet } from './sheets';
import { fmtDateLong, fmtDuration, fmtNum, plural } from '../lib/data';
import { finishedSessions, sessionTitle, exerciseById, setsOf, describeSets, deleteSession, unitFor, MEASURES } from '../lib/workout';
import { dailyTotals } from '../lib/food';

const FEELING_LABEL = { 1: 'Fatal', 2: 'Mal', 3: 'Normal', 4: 'Bien', 5: 'Genial' };

export default function Historial({ openWorkout, openFood }) {
  const t = useTheme();
  const { data, food } = useApp();
  const [view, setView] = useState('sessions');
  const [detail, setDetail] = useState(null);
  const [bwDate, setBwDate] = useState(undefined);  // undefined = cerrado
  const [msDate, setMsDate] = useState(undefined);
  const sessions = finishedSessions(data);
  const rowBtn = {
    width: '100%', minHeight: 52, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    padding: '12px 4px', background: 'transparent', border: 'none', borderTop: `1px solid ${t.surfaceAlt}`, color: t.text, fontSize: 15, textAlign: 'left',
  };

  return (
    <main style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <H1>Historial</H1>
      <Segmented label="Qué ver" value={view} onChange={setView}
        options={[{ value: 'sessions', label: 'Entrenos' }, { value: 'food', label: 'Comida' }, { value: 'bw', label: 'Peso' }, { value: 'ms', label: 'Medidas' }]} />

      {view === 'sessions' ? (
        sessions.length ? sessions.map((s) => {
          const sets = data.sets.filter((x) => x.sessionId === s.id && x.done).length;
          return (
            <Card key={s.id} onClick={() => setDetail(s.id)} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Muted>{fmtDateLong(s.date)}</Muted>
                <div style={{ fontFamily: t.fontDisplay, fontSize: 18, fontWeight: 600, marginTop: 2 }}>{sessionTitle(data, s)}</div>
                <div style={{ fontSize: 13, color: t.muted, marginTop: 4 }}>
                  {fmtDuration(s.endedAt - s.startedAt)} · {plural(s.exerciseIds.length, 'ejercicio', 'ejercicios')} · {plural(sets, 'serie', 'series')}{s.feeling ? ` · ${FEELING_LABEL[s.feeling]}` : ''}
                </div>
              </div>
              <ChevronRight size={18} color={t.muted} aria-hidden="true" />
            </Card>
          );
        }) : <Muted>Aquí aparecerán tus entrenos cuando termines el primero.</Muted>
      ) : null}

      {view === 'food' ? (
        <section>
          {food && food.log.length ? dailyTotals(food).map((v) => {
            return (
              <button key={v.date} type="button" style={rowBtn} onClick={() => openFood && openFood(v.date)}>
                <span>
                  {fmtDateLong(v.date)}
                  {v.incomplete ? <span style={{ display: 'block', fontSize: 12, color: t.muted }}>Incompleto</span> : null}
                </span>
                <span style={{ textAlign: 'right' }}>
                  <b>{fmtNum(v.kcal, 0)} kcal</b>
                  <span style={{ display: 'block', fontSize: 12, color: t.muted }}>P {fmtNum(v.protein, 0)} · C {fmtNum(v.carbs, 0)} · G {fmtNum(v.fat, 0)}</span>
                </span>
              </button>
            );
          }) : <Muted>Aquí aparecerán los días en que anotes lo que comes.</Muted>}
        </section>
      ) : null}

      {view === 'bw' ? (
        <section>
          <Btn variant="dashed" full icon={Plus} onClick={() => setBwDate(null)} style={{ marginBottom: 8 }}>Apuntar peso</Btn>
          {data.bodyweight.length ? [...data.bodyweight].reverse().map((b) => (
            <button key={b.date} type="button" style={rowBtn} onClick={() => setBwDate(b.date)}>
              <span>{fmtDateLong(b.date)}</span>
              <span style={{ fontWeight: 600 }}>{fmtNum(b.kg)} kg</span>
            </button>
          )) : <Muted>Aún no hay registros de peso.</Muted>}
        </section>
      ) : null}

      {view === 'ms' ? (
        <section>
          <Btn variant="dashed" full icon={Plus} onClick={() => setMsDate(null)} style={{ marginBottom: 8 }}>Registrar medidas</Btn>
          {data.measurements.length ? [...data.measurements].reverse().map((m) => (
            <button key={m.date} type="button" style={{ ...rowBtn, flexDirection: 'column', alignItems: 'stretch', gap: 6 }} onClick={() => setMsDate(m.date)}>
              <span>{fmtDateLong(m.date)}</span>
              <span style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, fontSize: 13, color: t.muted }}>
                {MEASURES.map(({ key, label }) => (
                  <span key={key}>{label}<br /><b style={{ color: t.text, fontSize: 15 }}>{m[key] != null ? fmtNum(m[key]) : '—'}</b></span>
                ))}
              </span>
            </button>
          )) : <Muted>Aún no hay medidas registradas.</Muted>}
        </section>
      ) : null}

      <SessionDetailSheet sessionId={detail} onClose={() => setDetail(null)} onEdit={(id) => { setDetail(null); openWorkout(id); }} />
      <BodyweightSheet open={bwDate !== undefined} initialDate={bwDate || undefined} onClose={() => setBwDate(undefined)} />
      <MeasurementsSheet open={msDate !== undefined} initialDate={msDate || undefined} onClose={() => setMsDate(undefined)} />
    </main>
  );
}

function SessionDetailSheet({ sessionId, onClose, onEdit }) {
  const t = useTheme();
  const { data, setData, toast } = useApp();
  const [confirm, setConfirm] = useState(false);
  const s = sessionId ? data.sessions.find((x) => x.id === sessionId) : null;
  return (
    <>
      <Sheet open={!!s} onClose={onClose} title={s ? sessionTitle(data, s) : ''}
        footer={s ? <>
          <Btn variant="danger" onClick={() => setConfirm(true)}>Borrar</Btn>
          <Btn full variant="primary" onClick={() => onEdit(s.id)}>Editar</Btn>
        </> : null}>
        {s ? (
          <>
            <Muted>{fmtDateLong(s.date)} · {fmtDuration(s.endedAt - s.startedAt)}{s.feeling ? ` · Te sentiste: ${FEELING_LABEL[s.feeling]}` : ''}</Muted>
            {s.exerciseIds.map((exId) => {
              const ex = exerciseById(data, exId);
              const sets = setsOf(data, s.id, exId).filter((x) => x.done);
              return (
                <Row key={exId} align="flex-start" style={{ borderTop: `1px solid ${t.surfaceAlt}`, paddingTop: 10 }}>
                  <span style={{ fontSize: 15 }}>{ex ? ex.name : 'Ejercicio'}</span>
                  <span style={{ fontSize: 13, color: t.muted, textAlign: 'right' }}>{describeSets(ex ? ex.kind : 'reps', sets, unitFor(data, ex))}</span>
                </Row>
              );
            })}
            {s.notes ? <div style={{ fontSize: 14, background: t.surfaceAlt, borderRadius: 10, padding: '10px 12px' }}>{s.notes}</div> : null}
          </>
        ) : null}
      </Sheet>
      <ConfirmSheet open={confirm} onClose={() => setConfirm(false)} danger title="Borrar entreno"
        message="Se borra este entreno con todas sus series. No se puede deshacer."
        confirmLabel="Borrar" onConfirm={() => { setData((d) => deleteSession(d, sessionId)); onClose(); toast('Entreno borrado'); }} />
    </>
  );
}
