// Pestaña "Hoy": peso del día, aviso de copia, empezar o continuar un entreno y medidas.
// Plan, sección 4.1.

import React, { useState } from 'react';
import { Play, Repeat, AlertTriangle, ChevronRight, Plus } from 'lucide-react';
import { useTheme } from '../ui/theme';
import { useApp, H1, H2, Btn, Card, Row, Muted } from '../ui/kit';
import { BodyweightSheet, MeasurementsSheet, RoutineEditorSheet } from './sheets';
import { fmtDateLong, fmtDateRelative, fmtNum, fmtClock, todayISO, daysBetween, uid, plural } from '../lib/data';
import { activeSession, finishedSessions, sessionTitle, exerciseById, startSession, MEASURES } from '../lib/workout';
import { exportFullBackup } from '../lib/backup';

export function backupDaysPending(data) {
  const hasData = data.sessions.some((s) => s.endedAt != null) || data.bodyweight.length || data.measurements.length;
  if (!hasData) return null;
  if (!data.settings.lastBackupDate) return Infinity;
  const days = daysBetween(data.settings.lastBackupDate, todayISO());
  return days > 7 ? days : null;
}

export default function Hoy({ openWorkout, now }) {
  const t = useTheme();
  const { data, setData, toast } = useApp();
  const [bwOpen, setBwOpen] = useState(false);
  const [msOpen, setMsOpen] = useState(false);
  const [newRoutine, setNewRoutine] = useState(false);
  const today = todayISO();
  const active = activeSession(data);
  const lastSession = finishedSessions(data)[0];
  const todayBw = data.bodyweight.find((b) => b.date === today);
  const lastBw = data.bodyweight[data.bodyweight.length - 1];
  const lastMs = data.measurements[data.measurements.length - 1];
  const pendingBackup = backupDaysPending(data);

  const start = (opts) => {
    const id = uid();
    setData((d) => startSession(d, { ...opts, id }));
    openWorkout(id);
  };

  const doBackup = () => {
    exportFullBackup(data);
    setData((d) => ({ ...d, settings: { ...d.settings, lastBackupDate: todayISO() } }));
    toast('Copia descargada. Guárdala en Archivos o iCloud Drive.');
  };

  return (
    <main style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <Muted>{fmtDateLong(today)}</Muted>
        <H1>Hoy</H1>
      </header>

      {pendingBackup ? (
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 10, borderColor: `${t.accent}66` }}>
          <Row justify="flex-start" gap={10}>
            <AlertTriangle size={20} color={t.accent} aria-hidden="true" />
            <div style={{ fontSize: 15, fontWeight: 600 }}>
              {pendingBackup === Infinity ? 'Aún no has hecho ninguna copia de tus datos' : `Hace ${pendingBackup} días que no haces copia`}
            </div>
          </Row>
          <Muted>Tus datos solo están en este iPhone. Una copia te protege si lo pierdes o se borra la app.</Muted>
          <Btn variant="outline" onClick={doBackup}>Hacer copia ahora</Btn>
        </Card>
      ) : null}

      <Card style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <Row>
          <H2>Peso de hoy</H2>
          {todayBw ? <Btn variant="ghost" size="sm" onClick={() => setBwOpen(true)}>Cambiar</Btn> : null}
        </Row>
        {todayBw ? (
          <div style={{ fontFamily: t.fontDisplay, fontSize: 36, fontWeight: 600, lineHeight: 1, textShadow: t.glow }}>{fmtNum(todayBw.kg)} kg</div>
        ) : (
          <Row>
            <Muted>{lastBw ? `Último: ${fmtNum(lastBw.kg)} kg · ${fmtDateRelative(lastBw.date)}` : 'Aún no has registrado tu peso.'}</Muted>
            <Btn variant="primary" icon={Plus} onClick={() => setBwOpen(true)}>Apuntar</Btn>
          </Row>
        )}
      </Card>

      {active ? (
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 12, borderColor: t.accent }}>
          <div>
            <Muted>Entreno en curso · {fmtClock(now - active.startedAt)}</Muted>
            <div style={{ fontFamily: t.fontDisplay, fontSize: 22, fontWeight: 600, marginTop: 2 }}>{sessionTitle(data, active)}</div>
          </div>
          <Btn variant="primary" size="lg" full icon={Play} onClick={() => openWorkout(active.id)}>Continuar entreno</Btn>
        </Card>
      ) : (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <H2>Empezar entreno</H2>
          <Btn variant="primary" size="lg" full icon={Play} onClick={() => start({})}>Entreno libre</Btn>
          {lastSession ? (
            <Card onClick={() => start({ fromSessionId: lastSession.id })} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Repeat size={20} color={t.accent} aria-hidden="true" style={{ flex: 'none' }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 600 }}>Repetir el último</div>
                <div style={{ fontSize: 13, color: t.muted, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {fmtDateRelative(lastSession.date)} · {lastSession.exerciseIds.map((id) => exerciseById(data, id)?.name).filter(Boolean).join(', ')}
                </div>
              </div>
              <ChevronRight size={18} color={t.muted} aria-hidden="true" />
            </Card>
          ) : null}
          <Muted style={{ marginTop: 6 }}>Tus rutinas</Muted>
          {data.routines.length ? data.routines.map((r) => (
            <Card key={r.id} onClick={() => start({ routineId: r.id })} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 600 }}>{r.name}</div>
                <div style={{ fontSize: 13, color: t.muted, marginTop: 2 }}>{plural(r.items.length, 'ejercicio', 'ejercicios')} · {plural(r.items.reduce((a, it) => a + (it.sets || 0), 0), 'serie', 'series')}</div>
              </div>
              <span style={{ fontSize: 13, fontWeight: 600, color: t.accent }}>Empezar</span>
            </Card>
          )) : (
            <Muted>Aún no tienes rutinas. Al terminar un entreno libre puedes guardarlo como rutina, o crear una ahora.</Muted>
          )}
          <Btn variant="dashed" full icon={Plus} onClick={() => setNewRoutine(true)}>Crear rutina</Btn>
        </section>
      )}

      <Card style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <Row>
          <H2>Medidas</H2>
          <Btn variant="outline" size="sm" onClick={() => setMsOpen(true)}>Registrar</Btn>
        </Row>
        {lastMs ? (
          <>
            <Muted>Última vez: {fmtDateRelative(lastMs.date)}</Muted>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
              {MEASURES.map(({ key, label }) => (
                <div key={key} style={{ background: t.surfaceAlt, borderRadius: 10, padding: '8px 6px', textAlign: 'center' }}>
                  <div style={{ fontSize: 11, color: t.muted }}>{label}</div>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>{lastMs[key] != null ? fmtNum(lastMs[key]) : '—'}</div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <Muted>Apunta tus medidas hoy para tener un punto de partida. Luego, cada 2 a 4 semanas.</Muted>
        )}
      </Card>

      <BodyweightSheet open={bwOpen} onClose={() => setBwOpen(false)} />
      <MeasurementsSheet open={msOpen} onClose={() => setMsOpen(false)} />
      <RoutineEditorSheet open={newRoutine} routine={null} onClose={() => setNewRoutine(false)} />
    </main>
  );
}
