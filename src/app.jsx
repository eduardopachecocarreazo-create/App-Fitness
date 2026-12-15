// App Fitness — punto de entrada. Estado global, guardado en localStorage, pestañas
// y pantalla de entreno. Plan completo en "plan app fitness.txt".

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Dumbbell, LineChart, CalendarDays, Settings, ChevronUp } from 'lucide-react';
import { ThemeContext, makeTheme } from './ui/theme';
import { AppContext, Toast, Sheet, Btn, Muted, Row } from './ui/kit';
import { STORAGE_KEY, DEFAULT_DATA, normalizeData, fmtClock, fmtDuration, plural } from './lib/data';
import { activeSession, sessionById, sessionTitle, exerciseById, setsOf, describeSets } from './lib/workout';
import Hoy from './screens/Hoy';
import Progreso from './screens/Progreso';
import Historial from './screens/Historial';
import Ajustes from './screens/Ajustes';
import Workout from './screens/Workout';

const TABS = [
  { id: 'hoy', label: 'Hoy', icon: Dumbbell },
  { id: 'progreso', label: 'Progreso', icon: LineChart },
  { id: 'historial', label: 'Historial', icon: CalendarDays },
  { id: 'ajustes', label: 'Ajustes', icon: Settings },
];

function useTicker(active, ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [active, ms]);
  return now;
}

export function App() {
  const [data, setData] = useState(DEFAULT_DATA);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState('hoy');
  const [workoutId, setWorkoutId] = useState(null);
  const [summaryId, setSummaryId] = useState(null);
  const [toastMsg, setToastMsg] = useState('');
  const toastTimer = useRef(null);
  const toast = useCallback((msg) => {
    setToastMsg(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(''), 2800);
  }, []);

  // Guardar sin que un fallo (p. ej. almacenamiento lleno) tumbe la app: se avisa.
  const persist = useCallback((d) => {
    Promise.resolve()
      .then(() => window.storage.set(STORAGE_KEY, JSON.stringify(d), false))
      .catch(() => toast('No se pudo guardar. Haz una copia desde Ajustes.'));
  }, [toast]);

  // Cargar al abrir. Si había un entreno a medias, se abre directamente.
  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get(STORAGE_KEY, false);
        if (res && res.value) {
          const parsed = normalizeData(JSON.parse(res.value));
          setData(parsed);
          const act = activeSession(parsed);
          if (act) setWorkoutId(act.id);
        }
      } catch (e) {
        // sin datos previos o almacenamiento no disponible: se usa el estado por defecto
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  useEffect(() => { if (loaded) persist(data); }, [data, loaded]);

  // En iOS/Android la app puede cerrarse justo después de un cambio: guardamos al salir.
  const dataRef = useRef(data);
  useEffect(() => { dataRef.current = data; }, [data]);
  useEffect(() => {
    const flush = () => { if (loaded) persist(dataRef.current); };
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
    };
  }, [loaded]);

  const theme = useMemo(() => makeTheme(data.settings), [data.settings.accent]);
  const active = activeSession(data);
  const now = useTicker(!!active, 1000);
  const ctx = useMemo(() => ({ data, setData, toast }), [data, toast]);
  const inWorkout = !!(workoutId && sessionById(data, workoutId));

  useEffect(() => { window.scrollTo(0, 0); }, [tab, inWorkout]);

  if (!loaded) return <div style={{ minHeight: '100vh', background: theme.bg }} />;

  const openWorkout = (id) => setWorkoutId(id);
  const t = theme;

  return (
    <ThemeContext.Provider value={theme}>
      <AppContext.Provider value={ctx}>
        <div style={{ minHeight: '100vh', background: t.bg, color: t.text, fontFamily: t.fontBody }}>
          {inWorkout ? (
            <div style={{ maxWidth: 640, margin: '0 auto' }}>
              <Workout sessionId={workoutId} onClose={() => setWorkoutId(null)} onFinished={(id) => setSummaryId(id)} />
            </div>
          ) : (
            <div style={{ maxWidth: 640, margin: '0 auto', paddingTop: 'calc(env(safe-area-inset-top) + 16px)',
              paddingBottom: `calc(${active ? 148 : 92}px + env(safe-area-inset-bottom))` }}>
              {tab === 'hoy' ? <Hoy openWorkout={openWorkout} now={now} /> : null}
              {tab === 'progreso' ? <Progreso /> : null}
              {tab === 'historial' ? <Historial openWorkout={openWorkout} /> : null}
              {tab === 'ajustes' ? <Ajustes /> : null}
            </div>
          )}

          {!inWorkout && active ? (
            <button type="button" onClick={() => openWorkout(active.id)}
              style={{ position: 'fixed', left: 12, right: 12, bottom: 'calc(72px + env(safe-area-inset-bottom))', zIndex: 30,
                maxWidth: 616, margin: '0 auto', minHeight: 52, padding: '8px 14px', borderRadius: 14, border: `1px solid ${t.accent}`,
                background: t.surface, color: t.text, display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left',
                boxShadow: '0 8px 24px rgba(0,0,0,0.45)' }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 12, color: t.muted }}>Entreno en curso · {fmtClock(now - active.startedAt)}</span>
                <span style={{ display: 'block', fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sessionTitle(data, active)}</span>
              </span>
              <span style={{ fontSize: 13, fontWeight: 700, color: t.accent, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                Volver <ChevronUp size={16} aria-hidden="true" />
              </span>
            </button>
          ) : null}

          {!inWorkout ? (
            <nav aria-label="Secciones"
              style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 25, background: t.bg, borderTop: `1px solid ${t.surfaceAlt}`,
                paddingBottom: 'env(safe-area-inset-bottom)' }}>
              <div style={{ maxWidth: 640, margin: '0 auto', height: 64, display: 'grid', gridTemplateColumns: `repeat(${TABS.length}, minmax(0, 1fr))` }}>
                {TABS.map(({ id, label, icon: Icon }) => {
                  const on = tab === id;
                  return (
                    <button key={id} type="button" onClick={() => setTab(id)} aria-current={on ? 'page' : undefined}
                      style={{ border: 'none', background: 'transparent', color: on ? t.accent : t.muted, fontSize: 12, fontWeight: on ? 700 : 500,
                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
                      <Icon size={22} aria-hidden="true" />{label}
                    </button>
                  );
                })}
              </div>
            </nav>
          ) : null}

          <SummarySheet sessionId={summaryId} onClose={() => setSummaryId(null)} />
          <Toast message={toastMsg} />
        </div>
      </AppContext.Provider>
    </ThemeContext.Provider>
  );
}

function SummarySheet({ sessionId, onClose }) {
  const ctx = React.useContext(AppContext);
  const t = React.useContext(ThemeContext);
  const s = sessionId ? sessionById(ctx.data, sessionId) : null;
  if (!s || s.endedAt == null) return null;
  const sets = ctx.data.sets.filter((x) => x.sessionId === s.id && x.done).length;
  return (
    <Sheet open onClose={onClose} title="Entreno guardado" footer={<Btn full variant="primary" onClick={onClose}>Cerrar</Btn>}>
      <div style={{ fontFamily: t.fontDisplay, fontSize: 32, fontWeight: 600, textShadow: t.glow }}>{fmtDuration(s.endedAt - s.startedAt)}</div>
      <Muted>{sessionTitle(ctx.data, s)} · {plural(s.exerciseIds.length, 'ejercicio', 'ejercicios')} · {plural(sets, 'serie', 'series')}</Muted>
      {s.exerciseIds.map((exId) => {
        const ex = exerciseById(ctx.data, exId);
        return (
          <Row key={exId} align="flex-start" style={{ borderTop: `1px solid ${t.surfaceAlt}`, paddingTop: 10 }}>
            <span style={{ fontSize: 15 }}>{ex ? ex.name : 'Ejercicio'}</span>
            <span style={{ fontSize: 13, color: t.muted, textAlign: 'right' }}>{describeSets(ex ? ex.kind : 'reps', setsOf(ctx.data, s.id, exId).filter((x) => x.done))}</span>
          </Row>
        );
      })}
    </Sheet>
  );
}

if (typeof document !== 'undefined' && document.getElementById('root')) {
  createRoot(document.getElementById('root')).render(<App />);
}
