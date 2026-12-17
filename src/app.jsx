// App Fitness — punto de entrada. Estado global, guardado en localStorage, pestañas
// y pantalla de entreno. Plan completo en "plan app fitness.txt".

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Dumbbell, LineChart, CalendarDays, Settings, ChevronUp, Utensils } from 'lucide-react';
import { ThemeContext, makeTheme, STYLES } from './ui/theme';
import { AppContext, Toast, Sheet, Btn, Muted, Row } from './ui/kit';
import { Trophy } from 'lucide-react';
import { STORAGE_KEY, DEFAULT_DATA, DEFAULT_PROFILE, normalizeData, fmtClock, fmtDuration, plural, todayISO, uid } from './lib/data';
import {
  activeSession, sessionById, sessionTitle, exerciseById, setsOf, describeSets, unitFor, sessionRecords, setLabel, startStrengthTest,
} from './lib/workout';
import Hoy from './screens/Hoy';
import Progreso from './screens/Progreso';
import Historial from './screens/Historial';
import Ajustes from './screens/Ajustes';
import Workout from './screens/Workout';
import Onboarding from './screens/Onboarding';
import Comida from './screens/Comida';
import { FOOD_KEY, DEFAULT_FOOD, normalizeFood } from './lib/food';

const TABS = [
  { id: 'hoy', label: 'Hoy', icon: Dumbbell },
  { id: 'comida', label: 'Comida', icon: Utensils },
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

// Modo claro u oscuro del iPhone, para el ajuste "Sistema". Se actualiza en vivo.
function useSystemMode() {
  const query = '(prefers-color-scheme: dark)';
  const read = () => (typeof window !== 'undefined' && window.matchMedia && !window.matchMedia(query).matches ? 'light' : 'dark');
  const [mode, setMode] = useState(read);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia(query);
    const update = () => setMode(mq.matches ? 'dark' : 'light');
    if (mq.addEventListener) mq.addEventListener('change', update); else mq.addListener(update);
    return () => { if (mq.removeEventListener) mq.removeEventListener('change', update); else mq.removeListener(update); };
  }, []);
  return mode;
}

// Lleva el modo a lo que está fuera de React: fondo de la página (se ve al estirar),
// controles nativos, color de la barra de Safari y el borde de foco. El ajuste se copia
// en 'fit_ui_mode' para que index.html pinte la pantalla de carga del color correcto.
function useDocumentTheme(t, setting, enabled) {
  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return;
    const root = document.documentElement;
    root.dataset.mode = t.mode;
    root.style.colorScheme = t.mode;
    root.style.background = t.bg;
    document.body.style.background = t.bg;
    root.style.setProperty('--focus', t.mode === 'dark' ? t.accentSoft : t.accentInk);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t.bg);
    try {
      localStorage.setItem('fit_ui_mode', setting || 'dark');
      localStorage.setItem('fit_ui_bg', t.bg);
    } catch (e) { /* sin almacenamiento */ }
  }, [t, setting, enabled]);
}

export function App() {
  const [data, setData] = useState(DEFAULT_DATA);
  const [food, setFood] = useState(DEFAULT_FOOD);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState('hoy');
  const [foodDate, setFoodDate] = useState(null); // null = hoy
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
  // Entrenos y comida van en claves separadas (plan 3.2).
  const save = useCallback((key, v) => {
    Promise.resolve()
      .then(() => window.storage.set(key, JSON.stringify(v), false))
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
      }
      try {
        const res = await window.storage.get(FOOD_KEY, false);
        if (res && res.value) setFood(normalizeFood(JSON.parse(res.value)));
      } catch (e) {
        // sin comida guardada todavía
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  useEffect(() => { if (loaded) save(STORAGE_KEY, data); }, [data, loaded]);
  useEffect(() => { if (loaded) save(FOOD_KEY, food); }, [food, loaded]);

  // En iOS/Android la app puede cerrarse justo después de un cambio: guardamos al salir.
  const dataRef = useRef(data);
  const foodRef = useRef(food);
  useEffect(() => { dataRef.current = data; }, [data]);
  useEffect(() => { foodRef.current = food; }, [food]);
  useEffect(() => {
    const flush = () => { if (loaded) { save(STORAGE_KEY, dataRef.current); save(FOOD_KEY, foodRef.current); } };
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
    };
  }, [loaded]);

  const systemMode = useSystemMode();
  const st = data.settings;
  // El tema se rehace si cambia el estilo, el modo o el color de cualquier estilo
  // (la lista sale de STYLES, para que un estilo nuevo no se quede fuera).
  const themeKey = [st.style, st.mode, systemMode, ...Object.values(STYLES).map((x) => st[x.accentKey])].join('|');
  const theme = useMemo(() => makeTheme(st, systemMode), [themeKey]);
  useDocumentTheme(theme, data.settings.mode, loaded);
  const active = activeSession(data);
  const now = useTicker(!!active && !active.logged, 1000);
  const ctx = useMemo(() => ({ data, setData, food, setFood, toast }), [data, food, toast]);
  const inWorkout = !!(workoutId && sessionById(data, workoutId));

  useEffect(() => { window.scrollTo(0, 0); }, [tab, inWorkout]);

  // Mientras carga se deja ver el fondo que ya puso index.html (oscuro o claro).
  if (!loaded) return <div style={{ minHeight: '100vh' }} />;

  const openWorkout = (id) => setWorkoutId(id);
  const openFood = (date = null) => { setFoodDate(date); setTab('comida'); };
  const t = theme;
  // Prueba de fuerza: la empiezan la bienvenida y Ajustes.
  const startTest = () => {
    const id = uid();
    setData((d) => startStrengthTest(d, id));
    setWorkoutId(id);
  };
  const finishOnboarding = (withTest) => {
    setData((d) => ({
      ...d,
      profile: d.profile || { ...DEFAULT_PROFILE, startDate: todayISO() },
      settings: { ...d.settings, onboardingCompleted: true },
    }));
    setTab('hoy');
    if (withTest && !active) startTest();
  };
  const onboarding = !data.settings.onboardingCompleted && !inWorkout;

  return (
    <ThemeContext.Provider value={theme}>
      <AppContext.Provider value={ctx}>
        <div style={{ minHeight: '100vh', background: t.bg, color: t.text, fontFamily: t.fontBody }}>
          {onboarding ? <Onboarding onDone={finishOnboarding} /> : inWorkout ? (
            <div style={{ maxWidth: 640, margin: '0 auto' }}>
              <Workout sessionId={workoutId} onClose={() => setWorkoutId(null)} onFinished={(id) => setSummaryId(id)} />
            </div>
          ) : (
            <div style={{ maxWidth: 640, margin: '0 auto', paddingTop: 'calc(env(safe-area-inset-top) + 16px)',
              paddingBottom: `calc(${active ? 148 : 92}px + env(safe-area-inset-bottom))` }}>
              {tab === 'hoy' ? <Hoy openWorkout={openWorkout} openFood={openFood} onStartTest={startTest} now={now} /> : null}
              {tab === 'comida' ? <Comida date={foodDate} setDate={setFoodDate} /> : null}
              {tab === 'progreso' ? <Progreso openWorkout={openWorkout} openFood={openFood} onStartTest={startTest} /> : null}
              {tab === 'historial' ? <Historial openWorkout={openWorkout} openFood={openFood} /> : null}
              {tab === 'ajustes' ? <Ajustes onStartTest={startTest} onRepeatOnboarding={() => setData((d) => ({ ...d, settings: { ...d.settings, onboardingCompleted: false } }))} /> : null}
            </div>
          )}

          {!inWorkout && !onboarding && active ? (
            <button type="button" onClick={() => openWorkout(active.id)}
              style={{ position: 'fixed', left: 12, right: 12, bottom: 'calc(72px + env(safe-area-inset-bottom))', zIndex: 30,
                maxWidth: 616, margin: '0 auto', minHeight: 52, padding: '8px 14px', borderRadius: 14, border: `${t.borderWidth}px solid ${t.accentInk}`,
                background: t.surface, color: t.text, display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left',
                boxShadow: t.shadow }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 12, color: t.muted }}>
                  {active.logged ? 'Anotando un entreno ya hecho' : `Entreno en curso · ${fmtClock(now - active.startedAt)}`}
                </span>
                <span style={{ display: 'block', fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sessionTitle(data, active)}</span>
              </span>
              <span style={{ fontSize: 13, fontWeight: 700, color: t.accentInk, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                Volver <ChevronUp size={16} aria-hidden="true" />
              </span>
            </button>
          ) : null}

          {!inWorkout && !onboarding ? (
            <nav aria-label="Secciones"
              style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 25, background: t.navBg, borderTop: `1px solid ${t.navBg === t.bg ? t.line : t.navBg}`,
                paddingBottom: 'env(safe-area-inset-bottom)' }}>
              <div style={{ maxWidth: 640, margin: '0 auto', height: 64, display: 'grid', gridTemplateColumns: `repeat(${TABS.length}, minmax(0, 1fr))` }}>
                {TABS.map(({ id, label, icon: Icon }) => {
                  const on = tab === id;
                  return (
                    <button key={id} type="button" onClick={() => { if (id === 'comida') setFoodDate(null); setTab(id); }} aria-current={on ? 'page' : undefined}
                      style={{ border: 'none', background: 'transparent', color: on ? t.navActive : t.navInk, fontSize: 12, fontWeight: on ? 700 : 500,
                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
                      <span style={{ width: 52, height: 28, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        background: on && t.navPill ? t.navPill : 'transparent', color: on && t.navPill ? t.navPillInk : 'inherit' }}>
                        <Icon size={22} aria-hidden="true" />
                      </span>{label}
                    </button>
                  );
                })}
              </div>
            </nav>
          ) : null}

          <SummarySheet sessionId={summaryId} onClose={() => setSummaryId(null)} />
          <Toast message={toastMsg} />

          {t.statusBar ? (
            <div aria-hidden="true" style={{ position: 'fixed', top: 0, left: 0, right: 0, height: 'env(safe-area-inset-top)',
              background: t.statusBar, zIndex: 1000, pointerEvents: 'none' }} />
          ) : null}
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
  const records = sessionRecords(ctx.data, s.id);
  return (
    <Sheet open onClose={onClose} title={s.test ? 'Prueba de fuerza guardada' : 'Entreno guardado'} footer={<Btn full variant="primary" onClick={onClose}>Cerrar</Btn>}>
      <div style={{ ...t.display, fontSize: 32 * t.displayScale, textShadow: t.glow }}>{fmtDuration(s.endedAt - s.startedAt)}</div>
      <Muted>{sessionTitle(ctx.data, s)} · {plural(s.exerciseIds.length, 'ejercicio', 'ejercicios')} · {plural(sets, 'serie', 'series')}{records.length ? ` · ${plural(records.length, 'récord', 'récords')}` : ''}</Muted>
      {records.length ? (
        <div style={{ background: t.surfaceAlt, borderRadius: 12, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {records.map((r) => {
            const ex = exerciseById(ctx.data, r.exerciseId);
            return (
              <Row key={r.id} gap={8} justify="flex-start" style={{ fontSize: 14 }}>
                <Trophy size={16} color={t.accentInk} aria-hidden="true" style={{ flex: 'none' }} />
                <span style={{ flex: 1 }}>Récord en {ex ? ex.name : 'ejercicio'}: {setLabel(ex ? ex.kind : 'reps', r, unitFor(ctx.data, ex))}</span>
              </Row>
            );
          })}
        </div>
      ) : null}
      {s.exerciseIds.map((exId) => {
        const ex = exerciseById(ctx.data, exId);
        return (
          <Row key={exId} align="flex-start" style={{ borderTop: `1px solid ${t.line}`, paddingTop: 10 }}>
            <span style={{ fontSize: 15 }}>{ex ? ex.name : 'Ejercicio'}</span>
            <span style={{ fontSize: 13, color: t.muted, textAlign: 'right' }}>{describeSets(ex ? ex.kind : 'reps', setsOf(ctx.data, s.id, exId).filter((x) => x.done), unitFor(ctx.data, ex))}</span>
          </Row>
        );
      })}
    </Sheet>
  );
}

if (typeof document !== 'undefined' && document.getElementById('root')) {
  createRoot(document.getElementById('root')).render(<App />);
}
