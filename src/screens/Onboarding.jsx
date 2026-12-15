// Bienvenida (plan 4.0): tú, objetivo, punto de partida (día 0), plan de entreno y
// resumen con la prueba de fuerza. Se abre la primera vez y desde Ajustes.

import React, { useState } from 'react';
import { ChevronLeft, Camera, Check } from 'lucide-react';
import { useTheme } from '../ui/theme';
import { useApp, H1, Btn, Card, Muted, Label, NumInput, IconBtn, Row } from '../ui/kit';
import { DEFAULT_PROFILE, todayISO } from '../lib/data';
import { MEASURES, setBodyweight, setMeasurement, cycleRoutines, STRENGTH_TEST } from '../lib/workout';
import { bodyStats } from '../lib/body';
import { ProfileFields, BodyNumbers, PlanPreview, usePlanCreator } from './perfil';

const STEPS = ['Tú', 'Tu objetivo', 'Día 0', 'Tu plan', 'Listo'];

export default function Onboarding({ onDone }) {
  const t = useTheme();
  const { data, setData, toast } = useApp();
  const today = todayISO();
  const [step, setStep] = useState(0);
  const [p, setP] = useState(() => ({ ...DEFAULT_PROFILE, ...(data.profile || {}), startDate: today }));
  const [kg, setKg] = useState(() => {
    const b = data.bodyweight.find((x) => x.date === today);
    return b ? b.kg : null;
  });
  const [ms, setMs] = useState(() => {
    const m = data.measurements.find((x) => x.date === today);
    return m ? { ...m } : {};
  });
  const createPlan = usePlanCreator();
  const cycle = cycleRoutines(data);

  const go = (to) => { setStep(to); if (typeof window !== 'undefined') window.scrollTo(0, 0); };
  const next = () => {
    if (step === 0 && p.heightCm != null && (p.heightCm < 100 || p.heightCm > 250)) { toast('Escribe la estatura en cm, por ejemplo 175'); return; }
    if (step === 2) {
      if (kg != null && (kg < 30 || kg > 300)) { toast('Escribe tu peso en kg, por ejemplo 78,5'); return; }
      setData((d) => {
        let x = { ...d, profile: { ...p, startDate: today } };
        if (kg != null) x = setBodyweight(x, today, kg);
        if (MEASURES.some(({ key }) => ms[key] != null)) {
          x = setMeasurement(x, { date: today, ...Object.fromEntries(MEASURES.map(({ key }) => [key, ms[key] ?? null])) });
        }
        return x;
      });
    } else if (step < 2) {
      setData((d) => ({ ...d, profile: { ...p } }));
    }
    go(Math.min(STEPS.length - 1, step + 1));
  };
  const skip = () => {
    setData((d) => ({ ...d, profile: d.profile || { ...p } }));
    onDone(false);
  };

  let title; let intro; let body;
  if (step === 0) {
    title = 'Empecemos por ti';
    intro = 'Con estos datos la app calcula tus calorías, tu proteína y tu % de grasa. Solo se guardan en este iPhone.';
    body = <ProfileFields part="you" value={p} onChange={setP} />;
  } else if (step === 1) {
    title = '¿Qué buscas?';
    intro = 'La app leerá tu progreso según tu objetivo.';
    body = <ProfileFields part="goal" value={p} onChange={setP} />;
  } else if (step === 2) {
    title = 'Tu día 0';
    intro = 'Lo de hoy es tu punto de partida: con esto la app compara tu progreso. Mejor en ayunas y después de ir al baño.';
    body = (
      <>
        <div>
          <Label htmlFor="ob-kg">Peso de hoy (kg)</Label>
          <NumInput id="ob-kg" value={kg} onChange={setKg} placeholder="78,5" style={{ fontSize: 22, height: 52 }} />
        </div>
        <div>
          <Label>Medidas (cm), con una cinta métrica</Label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {MEASURES.map(({ key, label, help }) => (
              <div key={key} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 96px', gap: 10, alignItems: 'center' }}>
                <label htmlFor={`ob-${key}`} style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>{label}</div>
                  <div style={{ fontSize: 12, color: t.muted, lineHeight: 1.35 }}>{help}</div>
                </label>
                <NumInput id={`ob-${key}`} value={ms[key] ?? null} onChange={(v) => setMs((x) => ({ ...x, [key]: v }))} />
              </div>
            ))}
          </div>
          <Muted style={{ marginTop: 10, lineHeight: 1.45 }}>Cuello y cintura (y cadera si eres mujer) sirven para estimar tu % de grasa.</Muted>
        </div>
        <Row gap={10} align="flex-start" style={{ background: t.surfaceAlt, borderRadius: 12, padding: 12 }}>
          <Camera size={20} color={t.accent} aria-hidden="true" style={{ flex: 'none', marginTop: 1 }} />
          <div style={{ fontSize: 14, lineHeight: 1.45, flex: 1 }}>
            Hazte hoy fotos de frente, de lado y de espaldas, con la misma luz y la misma ropa. Se guardan en tu galería, no en la app.
          </div>
        </Row>
      </>
    );
  } else if (step === 3) {
    title = 'Tu plan de entreno';
    intro = 'Torso / Pierna por turno: con 4 o 5 días a la semana, cada músculo se trabaja dos veces. Usa tu máquina y las mancuernas.';
    body = cycle.length ? (
      <Row gap={10} justify="flex-start">
        <Check size={20} color={t.accent} aria-hidden="true" />
        <div style={{ fontSize: 15 }}>Tu turno: {cycle.map((r) => r.name).join(', ')}.</div>
      </Row>
    ) : (
      <>
        <PlanPreview />
        <Btn variant="primary" full onClick={createPlan}>Crear este plan</Btn>
        <Muted style={{ lineHeight: 1.45 }}>Puedes cambiar cualquier rutina en Ajustes, o entrenar libre sin plan.</Muted>
      </>
    );
  } else {
    title = 'Tu punto de partida';
    intro = 'Esto es lo que la app sabe de ti hoy. Lo puedes cambiar cuando quieras en Ajustes › Tu perfil.';
    body = (
      <>
        <BodyNumbers stats={bodyStats(data, today)} />
        <div style={{ borderTop: `1px solid ${t.surfaceAlt}`, paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 16, fontWeight: 600 }}>Prueba de fuerza</div>
          <Muted style={{ lineHeight: 1.45 }}>Tres ejercicios al máximo, una vez cada uno. Se repite cada 4 a 8 semanas para ver cuánto has mejorado.</Muted>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.5 }}>
            {STRENGTH_TEST.map((x) => <li key={x.exerciseId}>{x.how}</li>)}
          </ul>
        </div>
      </>
    );
  }

  const last = step === STEPS.length - 1;
  return (
    <div style={{ minHeight: '100vh', maxWidth: 640, margin: '0 auto', padding: 'calc(env(safe-area-inset-top) + 8px) 16px calc(24px + env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Row gap={4}>
        {step > 0 ? <IconBtn icon={ChevronLeft} label="Paso anterior" onClick={() => go(step - 1)} /> : <span style={{ width: 44 }} />}
        <Muted style={{ flex: 1, textAlign: 'center' }}>Paso {step + 1} de {STEPS.length} · {STEPS[step]}</Muted>
        {!last ? <Btn variant="ghost" size="sm" onClick={skip}>Ahora no</Btn> : <span style={{ width: 44 }} />}
      </Row>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${STEPS.length}, minmax(0, 1fr))`, gap: 4 }}>
        {STEPS.map((s, i) => <div key={s} style={{ height: 4, borderRadius: 2, background: i <= step ? t.accent : t.border }} />)}
      </div>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
        <H1>{title}</H1>
        <Muted size={14} style={{ lineHeight: 1.45 }}>{intro}</Muted>
      </header>
      <Card style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>{body}</Card>
      {last ? (
        <>
          <Btn variant="primary" size="lg" full onClick={() => onDone(true)}>Hacer la prueba de fuerza ahora</Btn>
          <Btn full onClick={() => onDone(false)}>Empezar (la prueba, otro día)</Btn>
        </>
      ) : (
        <Btn variant="primary" size="lg" full onClick={next}>Siguiente</Btn>
      )}
    </div>
  );
}
