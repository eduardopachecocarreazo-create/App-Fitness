// Pestaña "Hoy": peso del día, aviso de copia, qué toca hoy, empezar o continuar un
// entreno y medidas. Plan, sección 4.1.

import React, { useState } from 'react';
import { Play, Repeat, AlertTriangle, ChevronRight, Plus, UserRound, Utensils } from 'lucide-react';
import { useTheme } from '../ui/theme';
import { useApp, H1, H2, Btn, Card, Row, Muted } from '../ui/kit';
import { BodyweightSheet, MeasurementsSheet, RoutineEditorSheet } from './sheets';
import { ProfileSheet, PlanPreview, usePlanCreator } from './perfil';
import { fmtDateLong, fmtDateRelative, fmtNum, fmtClock, todayISO, daysBetween, uid, plural } from '../lib/data';
import { activeSession, finishedSessions, sessionTitle, exerciseById, startSession, todaySuggestion, MEASURES } from '../lib/workout';
import { exportFullBackup } from '../lib/backup';
import { dayTotals, dayTargets, dayEntries } from '../lib/food';
import { backupDaysPending as backupPending, guidelines } from '../lib/progress';
import { GuidelinesCard } from './Progreso';

export const backupDaysPending = (data) => backupPending(data, todayISO());

export default function Hoy({ openWorkout, openFood, onStartTest, now }) {
  const t = useTheme();
  const { data, setData, food, toast } = useApp();
  const [bwOpen, setBwOpen] = useState(false);
  const [msOpen, setMsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [newRoutine, setNewRoutine] = useState(false);
  const createPlan = usePlanCreator();
  const today = todayISO();
  const active = activeSession(data);
  const lastSession = finishedSessions(data).find((s) => !s.test);
  const todayBw = data.bodyweight.find((b) => b.date === today);
  const lastBw = data.bodyweight[data.bodyweight.length - 1];
  const lastMs = data.measurements[data.measurements.length - 1];
  const pendingBackup = backupDaysPending(data);
  const sug = todaySuggestion(data, today);
  const p = data.profile;
  const profileIncomplete = !p || !p.sex || !p.birthDate || !p.heightCm;
  const suggested = sug.extra || sug.next;
  // La pauta del día: la primera que aplique (la copia ya tiene su propio aviso arriba).
  const pauta = guidelines(data, food, today).filter((g) => g.id !== 'backup').slice(0, 1);

  const start = (opts) => {
    const id = uid();
    setData((d) => startSession(d, { ...opts, id }));
    openWorkout(id);
  };

  const doBackup = () => {
    exportFullBackup(data, food);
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

      {profileIncomplete ? (
        <Card onClick={() => setProfileOpen(true)} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <UserRound size={20} color={t.accent} aria-hidden="true" style={{ flex: 'none' }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 600 }}>Completa tu perfil</div>
            <div style={{ fontSize: 13, color: t.muted, marginTop: 2 }}>Sexo, edad y estatura: con eso la app calcula tus calorías y tu % de grasa.</div>
          </div>
          <ChevronRight size={18} color={t.muted} aria-hidden="true" />
        </Card>
      ) : null}

      <GuidelinesCard items={pauta} title="Pauta de hoy" openWorkout={openWorkout} openFood={openFood} onStartTest={onStartTest} />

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

      {food ? <FoodToday food={food} data={data} today={today} onOpen={openFood ? () => openFood(null) : undefined} /> : null}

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
          <Row align="baseline">
            <H2>{suggested ? 'Hoy toca' : 'Empezar entreno'}</H2>
            <Muted>Esta semana: {sug.done} de {sug.goal}</Muted>
          </Row>
          {suggested ? (
            <Card style={{ display: 'flex', flexDirection: 'column', gap: 12, borderColor: `${t.accent}99` }}>
              <div>
                {sug.extra ? <Muted>Ya cumpliste tus {sug.goal} entrenos de la semana. Si te apetece, el extra:</Muted> : null}
                <div style={{ fontFamily: t.fontDisplay, fontSize: 24, fontWeight: 600, marginTop: 2 }}>{suggested.name}</div>
                <div style={{ fontSize: 13, color: t.muted, marginTop: 4, lineHeight: 1.4 }}>
                  {suggested.items.map((it) => exerciseById(data, it.exerciseId)?.name).filter(Boolean).join(' · ')}
                </div>
              </div>
              <Btn variant="primary" size="lg" full icon={Play} onClick={() => start({ routineId: suggested.id })}>Empezar {suggested.name}</Btn>
              {sug.extra && sug.next ? <Btn full onClick={() => start({ routineId: sug.next.id })}>O sigue el turno: {sug.next.name}</Btn> : null}
            </Card>
          ) : null}
          {!data.settings.cycle.length && !data.routines.length ? (
            <Card style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 15, fontWeight: 600 }}>Crea tu plan Torso / Pierna</div>
              <Muted style={{ lineHeight: 1.45 }}>Cinco rutinas con tu máquina y mancuernas. La app te dirá cada día cuál toca.</Muted>
              <PlanPreview />
              <Btn variant="primary" full onClick={createPlan}>Crear plan</Btn>
            </Card>
          ) : null}
          <Btn variant={suggested ? 'secondary' : 'primary'} size={suggested ? 'md' : 'lg'} full icon={Play} onClick={() => start({})}>Entreno libre</Btn>
          {lastSession ? (
            <Card onClick={() => start({ fromSessionId: lastSession.id })} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Repeat size={20} color={t.accent} aria-hidden="true" style={{ flex: 'none' }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 600 }}>Repetir el último</div>
                <div style={{ fontSize: 13, color: t.muted, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {fmtDateRelative(lastSession.date)} · {sessionTitle(data, lastSession)}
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
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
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
      <ProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} />
      <RoutineEditorSheet open={newRoutine} routine={null} onClose={() => setNewRoutine(false)} />
    </main>
  );
}

// Resumen de la comida de hoy: calorías y proteína contra el objetivo.
function FoodToday({ food, data, today, onOpen }) {
  const t = useTheme();
  const totals = dayTotals(food, today);
  const tg = dayTargets(data, food);
  const empty = !dayEntries(food, today).length;
  const pct = (v, target) => (target ? Math.min(100, (v / target) * 100) : 0);
  const bar = (v, target) => (
    <div aria-hidden="true" style={{ height: 6, borderRadius: 3, background: t.surfaceAlt, overflow: 'hidden', marginTop: 4 }}>
      <div style={{ width: `${pct(v, target)}%`, height: '100%', background: t.accent }} />
    </div>
  );
  return (
    <Card onClick={onOpen} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <Row>
        <Row gap={10} justify="flex-start">
          <Utensils size={20} color={t.accent} aria-hidden="true" />
          <span style={{ fontFamily: t.fontDisplay, fontSize: 20, fontWeight: 600 }}>Comida de hoy</span>
        </Row>
        <ChevronRight size={18} color={t.muted} aria-hidden="true" />
      </Row>
      {empty ? (
        <Muted>{tg.kcal ? `Tu objetivo: ${fmtNum(tg.kcal, 0)} kcal y ${fmtNum(tg.protein, 0)} g de proteína. Aún no has anotado nada.` : 'Aún no has anotado nada hoy.'}</Muted>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
          <div>
            <Muted size={12}>Calorías</Muted>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{fmtNum(totals.kcal, 0)}<span style={{ fontSize: 13, fontWeight: 500, color: t.muted }}>{tg.kcal ? ` / ${fmtNum(tg.kcal, 0)}` : ' kcal'}</span></div>
            {tg.kcal ? bar(totals.kcal, tg.kcal) : null}
          </div>
          <div>
            <Muted size={12}>Proteína</Muted>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{fmtNum(totals.protein, 0)}<span style={{ fontSize: 13, fontWeight: 500, color: t.muted }}>{tg.protein ? ` / ${fmtNum(tg.protein, 0)} g` : ' g'}</span></div>
            {tg.protein ? bar(totals.protein, tg.protein) : null}
          </div>
        </div>
      )}
    </Card>
  );
}
